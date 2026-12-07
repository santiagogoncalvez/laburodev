import { Search, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { JobCardSkeleton } from '@/components/JobCardSkeleton';
import { JobListings } from '@/components/JobListings';
import { Link } from '@/components/Link';
import { API_URL } from '@/config';
import { useRouter } from '@/hooks/useRouter';
import { useSession } from '@/lib/auth-client';
import { getUserRole, type Job, type PaginatedJobsResponse } from '@/types/api';
import styles from './Home.module.css';

export default function HomePage() {
  const { navigateTo } = useRouter();
  const { data: session, isPending } = useSession();
  const inputRef = useRef<HTMLInputElement>(null);
  const [hasText, setHasText] = useState(false);
  const [latestJobs, setLatestJobs] = useState<Job[] | null>(null);

  // CTA "Publicar empleo": sin sesión (funnel de recruiter) o recruiter.
  // Con la sesión pendiente no se muestra (mismo anti-flash que el Header).
  const canPublish =
    !isPending && (!session || getUserRole(session.user) === 'recruiter');

  // Últimos empleos: los 3 más recientes para que la Home muestre producto
  // real. Abort al desmontar; un fetch fallido se trata como lista vacía.
  useEffect(() => {
    const controller = new AbortController();

    async function fetchLatest() {
      try {
        const response = await fetch(`${API_URL}/jobs?limit=3&sort=recent`, {
          signal: controller.signal,
        });
        const body: PaginatedJobsResponse = await response.json();
        setLatestJobs(body.data);
      } catch {
        if (!controller.signal.aborted) setLatestJobs([]);
      }
    }

    fetchLatest();
    return () => controller.abort();
  }, []);

  const handleClear = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.focus();
    }
    setHasText(false);
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const searchTerm = formData.get('search');

    const url =
      typeof searchTerm === 'string' && searchTerm
        ? `/search?text=${encodeURIComponent(searchTerm)}`
        : '/search';

    navigateTo(url);
  };

  return (
    <main>
      <title>laburoDev · Empleos para desarrolladores</title>
      <section className="jobs-search">
        <h1>Encontrá el trabajo que buscás</h1>
        <p>
          Ofertas de empleos para desarrolladores con filtros por tecnología,
          ubicación y nivel.
        </p>

        {/* biome-ignore lint/a11y/useSemanticElements: role=search en <form> es el patron ARIA vigente; usar <search> romperia el submit del formulario */}
        <form role="search" onSubmit={handleSearch}>
          <div className="search-bar">
            <Search size={20} aria-hidden="true" />

            <input
              ref={inputRef}
              name="search"
              type="search"
              placeholder="Buscar empleos por título, habilidad o empresa"
              onChange={(event) => setHasText(event.target.value.length > 0)}
            />

            {hasText && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Limpiar búsqueda"
                onClick={handleClear}
              >
                <X size={18} />
              </button>
            )}

            <button className="btn btn-primary" type="submit">
              Buscar
            </button>
          </div>
        </form>
      </section>

      {/* Últimos empleos: producto real en la Home (planes/home-landing-plus) */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2>Últimos empleos</h2>
          <Link href="/search" className="btn btn-ghost btn-sm">
            Ver todos
          </Link>
        </div>

        {latestJobs === null && (
          <div className="jobs-listings">
            {[0, 1, 2].map((i) => (
              <JobCardSkeleton key={i} />
            ))}
          </div>
        )}

        {latestJobs?.length === 0 && (
          <div className="empty-state">
            <p>Todavía no hay empleos publicados.</p>
            {canPublish && (
              <Link href="/jobs/new" className="btn btn-primary btn-sm">
                Publicar empleo
              </Link>
            )}
          </div>
        )}

        {latestJobs && latestJobs.length > 0 && (
          <JobListings jobs={latestJobs} />
        )}
      </section>

      <section className={styles.section}>
        <header>
          <h2>¿Por qué laburoDev?</h2>
        </header>

        <div className={styles.rows}>
          <article className={styles.row}>
            <h3>Buscá por lo que importa</h3>
            <p>
              Filtrá por tecnología, ubicación y nivel hasta encontrar la oferta
              que va con vos.
            </p>
          </article>

          <article className={styles.row}>
            <h3>Resumen con IA en cada oferta</h3>
            <p>
              Generá un resumen con IA de cualquier empleo y enterate en
              segundos de qué se trata.
            </p>
          </article>

          <article className={styles.row}>
            <h3>Publicá y gestioná tus ofertas</h3>
            <p>
              Los reclutadores publican, editan y controlan sus empleos desde un
              solo lugar.
            </p>
          </article>
        </div>
      </section>

      {/* CTA de cierre: funnel real de recruiters (sin contacto inventado) */}
      <section className={styles.section}>
        <header>
          <h2>¿Contratás?</h2>
          <p>
            Publicá tu oferta y llegá a desarrolladores que están buscando
            trabajo.
          </p>
        </header>
        <Link href="/jobs/new" className={`btn btn-primary ${styles.cta}`}>
          Publicar empleo
        </Link>
      </section>
    </main>
  );
}
