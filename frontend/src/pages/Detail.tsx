import DOMPurify, { type Config } from 'dompurify';
import {
  ExternalLink,
  Heart,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import snarkdown from 'snarkdown';
import { AISummary } from '@/components/AISummary';
import { JobDetailSkeleton } from '@/components/JobDetailSkeleton';
import { JobMeta } from '@/components/JobMeta';
import { Link } from '@/components/Link';
import { API_URL } from '@/config';
import { formatTechnology } from '@/constants/technologies';
import { useCloseOnScroll } from '@/hooks/useCloseOnScroll';
import { postApplication } from '@/lib/applicationsApi';
import { useSession } from '@/lib/auth-client';
import { deleteJob } from '@/lib/jobsApi';
import { formatRelativeDate } from '@/lib/relativeDate';
import { useFavoritesStore } from '@/store/favoritesStore';
import { useToastStore } from '@/store/toastStore';
import { getUserRole, type Job } from '@/types/api';
import styles from './Detail.module.css';

interface JobSectionProps {
  title: string;
  content: string;
}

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

// Allowlist estricta para el contenido de las ofertas (seed, importadas o de
// usuarios): solo prosa. Sin imágenes (tracking), estilos, clases, iframes ni
// formularios; los links externos se fuerzan a pestaña nueva sin opener.
const PROSE_PURIFY_CONFIG: Config = {
  ALLOWED_TAGS: [
    'p',
    'br',
    'strong',
    'em',
    'b',
    'i',
    'u',
    's',
    'ul',
    'ol',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'blockquote',
    'code',
    'pre',
    'a',
  ],
  ALLOWED_ATTR: ['href', 'title'],
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: [
    'img',
    'iframe',
    'form',
    'input',
    'button',
    'svg',
    'math',
    'style',
    'video',
    'audio',
    'source',
  ],
  FORBID_ATTR: ['style', 'class', 'id', 'target'],
};

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

function sanitizeProse(content: string): string {
  return DOMPurify.sanitize(snarkdown(content), PROSE_PURIFY_CONFIG);
}

function JobSection({ title, content }: JobSectionProps) {
  // Sin contenido no se muestra el bloque: las ofertas importadas llegan
  // sin responsabilidades/requisitos/about y no queremos títulos vacíos.
  if (!content.trim()) return null;

  // XSS (auditoría 2026-11-11): snarkdown deja pasar HTML crudo → DOMPurify
  // sanea el markdown renderizado antes de inyectarlo al DOM.
  const html = sanitizeProse(content);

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

// Acciones del dueño: menú ⋯ solo si la sesión coincide con job.userId Y el
// rol es recruiter. Si el dueño bajó a candidate, sus empleos quedan
// guardados pero sin acciones hasta volver a recruiter (el server devolvería
// 403 igual). El menú deja la fila igual para todos: favorito + ⋯ + Postular.
function DetailOwnerActions({ job }: DetailPageHeaderProps) {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const isOwner = session?.user?.id != null && session.user.id === job.userId;
  const canManage = isOwner && getUserRole(session?.user) === 'recruiter';

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useCloseOnScroll(open, () => setOpen(false), panelRef);

  if (!canManage) return null;

  const handleDelete = async () => {
    // Eliminación directa (T-003): sin alertas de navegador.
    setDeleting(true);
    setError(null);
    try {
      await deleteJob(job.id);
      useToastStore.getState().showToast('Empleo eliminado');
      navigate('/search');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar');
      setDeleting(false);
    }
  };

  return (
    <div className={styles.ownerMenu}>
      <button
        type="button"
        className="icon-btn"
        aria-label="Opciones del empleo"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <>
          <div
            className={styles.ownerMenuBackdrop}
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className={styles.ownerMenuPanel} role="menu" ref={panelRef}>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(`/jobs/${job.id}/edit`);
              }}
            >
              <Pencil size={16} aria-hidden="true" />
              Editar
            </button>
            <button
              type="button"
              role="menuitem"
              className={styles.ownerMenuItemDanger}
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
        </>
      )}
    </div>
  );
}

interface ApplyLink {
  href: string;
  label: string;
  Icon: typeof ExternalLink;
  external: boolean;
}

// Un solo botón de postulación con prioridad link → WhatsApp → email (el
// form exige al menos una vía; los empleos del seed no tienen ninguna y
// la página queda informativa, sin botón).
function getApplyLink(job: Job): ApplyLink | null {
  const { url, whatsapp, email } = job.apply;

  if (url) {
    return { href: url, label: 'Postular', Icon: ExternalLink, external: true };
  }

  if (whatsapp) {
    const digits = whatsapp.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hola, vi la oferta de ${job.title} en laburoDev y me interesa postularme.`,
    );
    return {
      href: `https://wa.me/${digits}?text=${text}`,
      label: 'Postular por WhatsApp',
      Icon: MessageCircle,
      external: true,
    };
  }

  if (email) {
    const subject = encodeURIComponent(
      `Postulación: ${job.title} · ${job.company}`,
    );
    return {
      href: `mailto:${email}?subject=${subject}`,
      label: 'Postular por email',
      Icon: Mail,
      external: false,
    };
  }

  return null;
}

function DetailPageHeader({ job }: DetailPageHeaderProps) {
  const applyLink = getApplyLink(job);
  const { data: session } = useSession();

  // El clic en Postular se registra solo con sesión: el link abre siempre
  // (keepalive dentro de postApplication para que no se corte la navegación).
  const trackApplication = () => {
    if (!session?.user) return;
    void postApplication(job.id).catch(() => {});
  };

  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>{job.title}</h1>
        </div>
        {/* Patrón de toolbars de producto (Notion, Linear, GitHub, Slack):
            el menú de opciones ⋯ va siempre al extremo derecho; las acciones
            a su izquierda, de secundaria a principal (la principal pegada
            al ⋯). */}
        <div className={styles.titleActions}>
          <DetailFavoriteButton jobId={job.id} />
          {applyLink && (
            <a
              className="btn btn-primary"
              href={applyLink.href}
              target={applyLink.external ? '_blank' : undefined}
              rel={applyLink.external ? 'noopener noreferrer' : undefined}
              onClick={trackApplication}
            >
              <applyLink.Icon size={16} aria-hidden="true" />
              {applyLink.label}
            </a>
          )}
          <DetailOwnerActions job={job} />
        </div>
      </div>
      <JobMeta job={job} />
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
        <span
          className={styles.createdAt}
          title={new Date(job.createdAt).toLocaleString('es-AR')}
        >
          {formatRelativeDate(job.createdAt)}
        </span>
      )}
      {job.source && (
        <span className={styles.source}>
          Fuente:{' '}
          {job.sourceUrl ? (
            <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer">
              {job.source}
            </a>
          ) : (
            job.source
          )}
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
