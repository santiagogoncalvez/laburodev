import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { JobListings } from '@/components/JobListings';
import { Pagination } from '@/components/Pagination';
import {
  type JobFilters,
  SearchFormSection,
} from '@/components/SearchFormSection';
import { SearchResultsSkeleton } from '@/components/SearchResultsSkeleton';
import { API_URL } from '@/config';
import { caughtErrorMessage, parseApiError } from '@/lib/apiError';
import { deleteApplication, fetchApplicationIds } from '@/lib/applicationsApi';
import { useSession } from '@/lib/auth-client';
import { useFavoritesStore } from '@/store/favoritesStore';
import type { Job, PaginatedJobsResponse } from '@/types/api';
import styles from './Search.module.css';

const RESULTS_PER_PAGE = 10;

/** T-006: una sola vista, cuatro modos — la ruta define el modo. */
export type SearchMode = 'all' | 'mine' | 'favorites' | 'applications';

/** T-006: títulos de la sección por modo (en `all` mandan los defaults). */
const HEADINGS_BY_MODE = {
  mine: {
    title: 'Publicados',
    subtitle: 'Empleos que publicaste en laburoDev.',
  },
  favorites: {
    title: 'Favoritos',
    subtitle: 'Empleos que guardaste para revisar después.',
  },
  applications: {
    title: 'Mis postulaciones',
    subtitle: 'Empleos a los que te postulaste.',
  },
} as const;

/** T-006: estados vacíos por modo (solo sin criterios activos en la URL). */
const EMPTY_BY_MODE = {
  mine: {
    message: 'Todavía no publicaste empleos',
    to: '/jobs/new',
    cta: 'Publicar empleo',
  },
  favorites: {
    message: 'Todavía no guardaste favoritos',
    to: '/search',
    cta: 'Explorar empleos',
  },
  applications: {
    message: 'Todavía no te postulaste a ningún empleo',
    to: '/search',
    cta: 'Explorar empleos',
  },
} as const;

/** T-006: prefijo del <title> por modo. */
const TITLE_LABEL: Record<SearchMode, string> = {
  all: 'Resultados',
  mine: 'Publicados',
  favorites: 'Favoritos',
  applications: 'Mis postulaciones',
};

// Pura (solo usa su argumento): vive a nivel de módulo para que el efecto de
// lectura de la URL no dependa de identidades que cambian en cada render.
const readFromParams = (sp: URLSearchParams) => {
  const page = Number(sp.get('page'));
  return {
    filters: {
      technology: sp.get('technology') || '',
      location: sp.get('location') || '',
      experienceLevel: sp.get('level') || '',
      modality: sp.get('modality') || '',
      employmentType: sp.get('employmentType') || '',
      postedWithin: sp.get('postedWithin') || '',
      salary: sp.get('salary') || '',
    },
    text: sp.get('text') || '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
};

// Filtros vacíos: lo que comparten "Limpiar búsqueda" (todo) y
// "Restablecer" (solo selects, conservando el texto).
const EMPTY_FILTERS: JobFilters = {
  technology: '',
  location: '',
  experienceLevel: '',
  modality: '',
  employmentType: '',
  postedWithin: '',
  salary: '',
};

const useFilters = (mode: SearchMode) => {
  const [searchParams, setSearchParams] = useSearchParams();

  // T-006: la vista de favoritos se apoya en la sesión y en los ids del store.
  const { data, isPending } = useSession();
  const hasSession = Boolean(data);
  const sessionReady = useFavoritesStore((state) => state.sessionReady);
  const favorites = useFavoritesStore((state) => state.favorites);

  // Solo la lista de ids importa (string estable): togglear un favorito en
  // /search no re-dispara el fetch de empleos ni su skeleton. En /favorites
  // sí refresca la lista filtrada, pero sin volver a mostrar el skeleton.
  const favoritesKey = mode === 'favorites' ? favorites.join(',') : '';
  const lastCriteriaRef = useRef<string | null>(null);

  // Postulaciones: los ids viven en el server (no hay store local); se
  // cargan al entrar al modo y se refrescan al quitar una.
  const [applicationIds, setApplicationIds] = useState<string[] | null>(null);
  useEffect(() => {
    if (mode !== 'applications') return;
    let active = true;
    fetchApplicationIds()
      .then((ids) => {
        if (active) setApplicationIds(ids);
      })
      .catch(() => {
        if (active) setApplicationIds([]);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const applicationsReady = mode !== 'applications' || applicationIds !== null;
  const applicationsKey =
    mode === 'applications' ? (applicationIds ?? []).join(',') : '';

  const [filters, setFilters] = useState<JobFilters>(
    () => readFromParams(searchParams).filters,
  );

  const [textToFilter, setTextToFilter] = useState(
    () => readFromParams(searchParams).text,
  );

  const [currentPage, setCurrentPage] = useState(
    () => readFromParams(searchParams).page,
  );

  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Reintento del fetch: cambiar el token vuelve a disparar el efecto.
  const [retryToken, setRetryToken] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retryToken es el disparador intencional del reintento (P3)
  useEffect(() => {
    // T-006 favoritos: sin sesión no hay fetch (la vista muestra el CTA) y
    // con sesión se espera sessionReady para usar los ids ya sincronizados.
    if (mode === 'favorites' && (!hasSession || !sessionReady)) return;
    // Postulaciones: hasta tener los ids del server no se consulta.
    if (!applicationsReady) return;

    async function fetchJobs() {
      try {
        // Refetch solo por cambio de favoritos (mismos criterios): silencioso.
        const criteriaKey = JSON.stringify([
          filters,
          currentPage,
          textToFilter,
        ]);
        const isFavoritesRefresh =
          mode === 'favorites' && lastCriteriaRef.current === criteriaKey;
        lastCriteriaRef.current = criteriaKey;
        if (!isFavoritesRefresh) setLoading(true);

        const params = new URLSearchParams();
        if (textToFilter) params.append('text', textToFilter);
        if (filters.technology) params.append('technology', filters.technology);
        if (filters.location) params.append('location', filters.location);
        if (filters.experienceLevel)
          params.append('level', filters.experienceLevel);
        if (filters.modality) params.append('modality', filters.modality);
        if (filters.employmentType)
          params.append('employmentType', filters.employmentType);
        if (filters.postedWithin)
          params.append('postedWithin', filters.postedWithin);
        // "any" = con salario; "<MONEDA>-<mínimo>" se desdobla en dos params.
        if (filters.salary === 'any') {
          params.append('salaryMin', '0');
        } else if (filters.salary) {
          const [currency, min] = filters.salary.split('-');
          params.append('salaryCurrency', currency);
          params.append('salaryMin', min);
        }

        const offset = (currentPage - 1) * RESULTS_PER_PAGE;
        params.append('limit', String(RESULTS_PER_PAGE));
        params.append('offset', String(offset));

        if (mode === 'mine') params.append('mine', 'true');
        if (mode === 'favorites') params.append('ids', favoritesKey);
        if (mode === 'applications') params.append('ids', applicationsKey);

        const queryParams = params.toString();

        // `all` sigue con la URL absoluta (invariante de los consumidores
        // actuales); mine/favorites usan /api relativo para que viajen las
        // cookies de sesión (proxy de Vite / rewrite de Vercel).
        const base = mode === 'all' ? API_URL : '/api';
        const response = await fetch(`${base}/jobs?${queryParams}`);

        if (!response.ok) {
          throw new Error(await parseApiError(response));
        }

        // Defensivo: campos opcionales en el parseo, ver types/api.ts
        const json: Partial<PaginatedJobsResponse> = await response.json();

        setJobs(json.data ?? []);
        setTotal(json.total ?? 0);
        setError(null);
      } catch (err) {
        setError(caughtErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    fetchJobs();
    // favorites entra en las dependencias: tras el merge de
    // useFavoritesSync se repite el fetch con los ids definitivos.
  }, [
    filters,
    currentPage,
    textToFilter,
    mode,
    hasSession,
    sessionReady,
    favoritesKey,
    applicationsReady,
    applicationsKey,
    retryToken,
  ]);

  // Atrás/adelante del navegador: la URL manda, el estado la sigue.
  // Este efecto nunca escribe la URL, solo la lee: no hay ciclo posible.
  useEffect(() => {
    const next = readFromParams(searchParams);

    setFilters((f) =>
      f.technology === next.filters.technology &&
      f.location === next.filters.location &&
      f.experienceLevel === next.filters.experienceLevel &&
      f.modality === next.filters.modality &&
      f.employmentType === next.filters.employmentType &&
      f.postedWithin === next.filters.postedWithin &&
      f.salary === next.filters.salary
        ? f
        : next.filters,
    );
    setTextToFilter((t) => (t === next.text ? t : next.text));
    setCurrentPage((p) => (p === next.page ? p : next.page));
  }, [searchParams]);

  // La URL solo se escribe acá (acciones del usuario), nunca en efectos.
  const writeParams = ({
    text,
    filters,
    page,
  }: {
    text: string;
    filters: JobFilters;
    page: number;
  }) => {
    const params = new URLSearchParams();
    if (text) params.set('text', text);
    if (filters.technology) params.set('technology', filters.technology);
    if (filters.location) params.set('location', filters.location);
    if (filters.experienceLevel) params.set('level', filters.experienceLevel);
    if (filters.modality) params.set('modality', filters.modality);
    if (filters.employmentType)
      params.set('employmentType', filters.employmentType);
    if (filters.postedWithin) params.set('postedWithin', filters.postedWithin);
    if (filters.salary) params.set('salary', filters.salary);

    if (page > 1) params.set('page', String(page));

    return params;
  };

  const totalPages = Math.ceil(total / RESULTS_PER_PAGE);

  const handlePageChange = (page: number) => {
    setSearchParams(writeParams({ text: textToFilter, filters, page }));
    // Misma ruta (?page=): el reset general no dispara, el scroll va en la acción
    window.scrollTo(0, 0);
  };

  const handleSearch = (nextFilters: JobFilters) => {
    setSearchParams(
      writeParams({ text: textToFilter, filters: nextFilters, page: 1 }),
    );
  };

  const handleTextFilter = (newTextToFilter: string) => {
    // replace: tipear no llena el historial de entradas intermedias
    setSearchParams(writeParams({ text: newTextToFilter, filters, page: 1 }), {
      replace: true,
    });
  };

  // "Limpiar búsqueda" (estado sin resultados): salir de cero — borra texto
  // Y filtros, porque cualquiera de los dos pudo causar el vacío.
  const handleReset = () => {
    setSearchParams(writeParams({ text: '', filters: EMPTY_FILTERS, page: 1 }));
  };

  // "Restablecer" (barra de filtros): solo los selects. El texto conserva
  // lo suyo (tiene su propia cruz en el input). writeParams omite lo vacío:
  // la URL queda con el text actual y sin params de filtro.
  const handleResetFilters = () => {
    setSearchParams(
      writeParams({ text: textToFilter, filters: EMPTY_FILTERS, page: 1 }),
    );
  };

  // Quitar una postulación: borra en el server y refresca la lista.
  const removeApplication = async (jobId: string) => {
    await deleteApplication(jobId);
    setApplicationIds((ids) => (ids ?? []).filter((id) => id !== jobId));
  };

  return {
    filters,
    loading,
    error,
    jobs,
    total,
    totalPages,
    currentPage,
    textToFilter,
    sessionPending: isPending,
    hasSession,
    handlePageChange,
    handleSearch,
    handleTextFilter,
    handleReset,
    handleResetFilters,
    removeApplication,
    // Reintento del fetch tras un error de red.
    retry: () => setRetryToken((t) => t + 1),
  };
};

interface SearchPageProps {
  /** T-006: la ruta define el modo (all = /search, mine = /my-jobs,
   *  favorites = /favorites). */
  mode?: SearchMode;
}

export default function SearchPage({ mode = 'all' }: SearchPageProps) {
  const {
    filters,
    jobs,
    total,
    loading,
    error,
    totalPages,
    currentPage,
    textToFilter,
    sessionPending,
    hasSession,
    handlePageChange,
    handleSearch,
    handleTextFilter,
    handleReset,
    handleResetFilters,
    removeApplication,
    retry,
  } = useFilters(mode);

  // En `all` mandan los defaults de SearchFormSection (nada cambia en /search).
  const headings = mode === 'all' ? null : HEADINGS_BY_MODE[mode];
  const empty = mode === 'all' ? null : EMPTY_BY_MODE[mode];

  // Favoritos sin sesión: la tarjeta CTA reemplaza buscador y resultados
  // (sin fetch). Con la sesión pendiente se espera: nunca un CTA falso.
  const showLoginCta = mode === 'favorites' && !sessionPending && !hasSession;

  // Vacío propio del modo solo sin criterios en la URL: con texto o filtros
  // activos manda el estado genérico de JobListings ("Limpiar búsqueda").
  const hasCriteria =
    textToFilter !== '' ||
    filters.technology !== '' ||
    filters.location !== '' ||
    filters.experienceLevel !== '' ||
    filters.modality !== '' ||
    filters.employmentType !== '' ||
    filters.postedWithin !== '' ||
    filters.salary !== '';
  const showModeEmpty =
    empty !== null && !loading && !error && !hasCriteria && total === 0;

  const title =
    loading && !showLoginCta
      ? 'Cargando... - laburoDev'
      : `${TITLE_LABEL[mode]}: ${total}, Página ${currentPage} - laburoDev`;

  return (
    <main>
      <title>{title}</title>
      {mode === 'all' && (
        <meta
          name="description"
          content="Explora miles de oportunidades laborales en el sector tecnológico. Encontrá tu próximo empleo en laburoDev."
        />
      )}

      {showLoginCta ? (
        <div className="empty-state">
          <p>Guarda tus favoritos en tu cuenta</p>
          <Link to="/register" className="btn btn-primary">
            Crear cuenta gratis
          </Link>
          <p>
            ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
          </p>
        </div>
      ) : (
        <>
          <SearchFormSection
            initialText={textToFilter}
            initialFilters={filters}
            onSearch={handleSearch}
            onTextFilter={handleTextFilter}
            onReset={handleResetFilters}
            title={headings?.title}
            subtitle={headings?.subtitle}
          />

          <section className={styles.searchResults}>
            {loading ? (
              <SearchResultsSkeleton count={RESULTS_PER_PAGE} />
            ) : error ? (
              <div className="error-state">
                <p className="error-text" role="alert">
                  {error}
                </p>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={retry}
                >
                  Reintentar
                </button>
              </div>
            ) : showModeEmpty && empty ? (
              <div className="empty-state">
                <p>{empty.message}</p>
                <Link to={empty.to} className="btn btn-primary">
                  {empty.cta}
                </Link>
              </div>
            ) : (
              <>
                <p className={styles.resultCount}>
                  {total} resultado{total === 1 ? '' : 's'} encontrado
                  {total === 1 ? '' : 's'}
                </p>
                {/* Limpiar búsqueda = salir de cero: borra texto Y filtros
                    (el vacío puede haberlo causado cualquiera de los dos). */}
                <JobListings
                  jobs={jobs}
                  onClear={handleReset}
                  onRemove={
                    mode === 'applications' ? removeApplication : undefined
                  }
                />
              </>
            )}
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
          </section>
        </>
      )}
    </main>
  );
}
