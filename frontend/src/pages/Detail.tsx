import DOMPurify from 'dompurify';
import {
  Building2,
  Heart,
  Home,
  MapPin,
  Pencil,
  Signal,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import snarkdown from 'snarkdown';
import { AISummary } from '@/components/AISummary';
import { JobDetailSkeleton } from '@/components/JobDetailSkeleton';
import { Link } from '@/components/Link';
import { API_URL } from '@/config';
import { formatJobLevel } from '@/constants/levels';
import { formatTechnology } from '@/constants/technologies';
import { useSession } from '@/lib/auth-client';
import { deleteJob } from '@/lib/jobsApi';
import { useFavoritesStore } from '@/store/favoritesStore';
import { getUserRole, type Job } from '@/types/api';
import styles from './Detail.module.css';

interface JobSectionProps {
  title: string;
  content: string;
}

// Modalidad: el form y el seed guardan "hibrido"; antes solo se distinguía
// remoto y todo lo demás caía en "Presencial". Valor desconocido → tal cual.
const MODALITY_LABELS: Record<string, string> = {
  remoto: 'Remoto',
  presencial: 'Presencial',
  hibrido: 'Híbrido',
};

// Snarkdown solo arma <ul> si CADA línea arranca con viñeta: el seed
// guarda los ítems con "- " (un string multilínea) y el form sin prefijo,
// así que se normaliza a "- ítem" para que ambos rendericen igual.
function toBulletList(items: string[]): string {
  return items
    .flatMap((item) => item.split('\n'))
    .map((line) => line.replace(/^\s*[-*+]\s+/, '').trim())
    .filter((line) => line !== '')
    .map((line) => `- ${line}`)
    .join('\n');
}

function JobSection({ title, content }: JobSectionProps) {
  // XSS (auditoría 2026-11-11): snarkdown deja pasar HTML crudo → DOMPurify
  // sanea el markdown renderizado antes de inyectarlo al DOM.
  const html = DOMPurify.sanitize(snarkdown(content));

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>

      {/* biome-ignore-start lint/security/noDangerouslySetInnerHtml: html viene saneado con DOMPurify antes de renderizar */}
      <div
        className={`${styles.sectionContent} prose`}
        dangerouslySetInnerHTML={{
          __html: html,
        }}
      />
      {/* biome-ignore-end lint/security/noDangerouslySetInnerHtml: html viene saneado con DOMPurify antes de renderizar */}
    </section>
  );
}

interface DetailPageBreadCrumbProps {
  job: Job;
}

function DetailPageBreadCrumb({ job }: DetailPageBreadCrumbProps) {
  return (
    <nav className={styles.breadcrumb}>
      <Link href="/search" className={styles.breadcrumbButton}>
        Empleos
      </Link>
      <span className={styles.breadcrumbSeparator}>/</span>
      <span className={styles.breadcrumbCurrent}>{job.title}</span>
    </nav>
  );
}

interface DetailPageHeaderProps {
  job: Job;
}

// Acciones del dueño: solo si la sesión coincide con job.userId Y el rol
// es recruiter. Si el dueño bajó a candidate, sus empleos quedan guardados
// pero sin acciones hasta volver a recruiter (el server devolvería 403 igual).
function DetailOwnerActions({ job }: DetailPageHeaderProps) {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = session?.user?.id != null && session.user.id === job.userId;
  const canManage = isOwner && getUserRole(session?.user) === 'recruiter';

  if (!canManage) return null;

  const handleDelete = async () => {
    // Eliminación directa (T-003): sin alertas de navegador.
    setDeleting(true);
    setError(null);
    try {
      await deleteJob(job.id);
      navigate('/search');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar');
      setDeleting(false);
    }
  };

  return (
    <div className={styles.ownerActions}>
      <button
        type="button"
        className={styles.ownerButton}
        onClick={() => navigate(`/jobs/${job.id}/edit`)}
      >
        <Pencil size={16} aria-hidden="true" />
        Editar
      </button>
      <button
        type="button"
        className={`${styles.ownerButton} ${styles.ownerButtonDanger}`}
        onClick={handleDelete}
        disabled={deleting}
      >
        <Trash2 size={16} aria-hidden="true" />
        {deleting ? 'Eliminando…' : 'Eliminar'}
      </button>
      {error && (
        <p className={styles.ownerError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function DetailPageHeader({ job }: DetailPageHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{job.title}</h1>
        <div className={styles.titleActions}>
          <DetailOwnerActions job={job} />
          <DetailFavoriteButton jobId={job.id} />
        </div>
      </div>
      <div className="meta-row">
        <span className="meta-item">
          <Building2 size={14} aria-hidden="true" />
          {job.company}
        </span>
        <span className="meta-item">
          <MapPin size={14} aria-hidden="true" />
          {job.location}
        </span>
        <span className="meta-item">
          {job.data.modality === 'remoto' ? (
            <Wifi size={14} aria-hidden="true" />
          ) : (
            <Home size={14} aria-hidden="true" />
          )}
          {MODALITY_LABELS[job.data.modality] ?? job.data.modality}
        </span>
        <span className="meta-item">
          <Signal size={14} aria-hidden="true" />
          {formatJobLevel(job.data.level)}
        </span>
      </div>
      {job.data.technology.length > 0 && (
        <div className="badges">
          {job.data.technology.map((technology) => (
            <span key={technology} className="badge">
              {formatTechnology(technology)}
            </span>
          ))}
        </div>
      )}
      {job.createdAt && (
        <span className={styles.createdAt}>
          Publicado: {new Date(job.createdAt).toLocaleDateString('es-AR')}
        </span>
      )}
    </header>
  );
}

interface DetailFavoriteButtonProps {
  jobId: string;
}

function DetailFavoriteButton({ jobId }: DetailFavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavoritesStore();
  const fav = isFavorite(jobId);

  return (
    <button
      type="button"
      className={`icon-btn${fav ? ' is-active' : ''}`}
      onClick={() => toggleFavorite(jobId)}
      aria-label={fav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
      aria-pressed={fav}
    >
      <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
    </button>
  );
}

export default function JobDetail() {
  const { jobId } = useParams();
  const navigate = useNavigate();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    // PENDING_FIXES [Detail]: AbortController + flag de cancelación + !ok corta
    const controller = new AbortController();

    async function loadJob() {
      try {
        const response = await fetch(`${API_URL}/jobs/${jobId}`, {
          signal: controller.signal,
        });

        // 404 (T-003): empleo inexistente o eliminado → estado amigable.
        if (response.status === 404) {
          setNotFound(true);
          return;
        }

        if (!response.ok) {
          setError('No se pudo cargar el empleo');
          return;
        }

        const json: Job = await response.json();
        setJob(json);
      } catch (err) {
        // Cancelación esperada (cambio de jobId / desmontaje): no es error
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadJob();

    return () => controller.abort();
  }, [jobId]);

  if (loading) {
    return (
      <div
        className={styles.container}
        role="status"
        aria-label="Cargando empleo"
      >
        <JobDetailSkeleton />
      </div>
    );
  }

  // Empleo no encontrado (T-003): tarjeta amigable con acceso a la búsqueda.
  if (notFound) {
    return (
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 1rem' }}>
        <title>Empleo no encontrado · laburoDev</title>
        <div className={styles.error}>
          <h2 className={styles.errorTitle}>Empleo no encontrado</h2>
          <p
            style={{
              color: 'var(--text-2)',
              margin: 'var(--space-2) 0 var(--space-5)',
            }}
          >
            El empleo que buscás no existe o fue eliminado.
          </p>
          <button
            type="button"
            onClick={() => navigate('/search')}
            className={styles.errorButton}
          >
            Volver a la búsqueda
          </button>
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 1rem' }}>
        <title>Error al cargar · laburoDev</title>
        <div className={styles.error}>
          <h2 className={styles.errorTitle}>No se pudo cargar el empleo</h2>
          <button
            type="button"
            onClick={() => navigate('/')}
            className={styles.errorButton}
          >
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <title>{job.title} · laburoDev</title>
      <DetailPageBreadCrumb job={job} />
      <DetailPageHeader job={job} />
      <AISummary jobId={job.id} />

      <JobSection
        title="Descripción del puesto"
        content={job.content.description}
      />
      {/* toBulletList (T-007): normaliza los ítems para que seed (con "- ")
          y form (sin prefijo) rendericen siempre como lista con viñetas. */}
      <JobSection
        title="Responsabilidades"
        content={toBulletList(job.content.responsibilities)}
      />
      <JobSection
        title="Requisitos"
        content={toBulletList(job.content.requirements)}
      />
      <JobSection title="Acerca de la empresa" content={job.content.about} />
    </div>
  );
}
