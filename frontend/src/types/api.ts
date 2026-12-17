// Contratos de datos de la API — propiedad del frontend.
// Duplicación INTENCIONAL: los paquetes son independientes (sin workspaces)
// y el frontend NO debe compilar código del backend (rompió el CI en #26).
// Espejo de la respuesta real de backend/ — si el backend cambia una respuesta,
// se actualiza este archivo. Futuro: monorepo con packages/shared
// (ver PLAN-TYPESCRIPT.md / HANDOFF.md §4.8).

/** Rol del usuario (Etapa C): espejo del additionalField de Better Auth. */
export type UserRole = 'candidate' | 'recruiter';

/**
 * Lee el rol de un usuario de sesión sin casts: cualquier valor inesperado
 * se trata como candidate (un rol raro nunca habilita publicación).
 */
export function getUserRole(user: unknown): UserRole {
  return typeof user === 'object' &&
    user !== null &&
    'role' in user &&
    user.role === 'recruiter'
    ? 'recruiter'
    : 'candidate';
}

/** Sección `data` de un empleo en la respuesta de la API. */
export interface JobData {
  level: string;
  modality: string;
  technology: string[];
  /** Tipo de contrato (full-time, part-time, freelance, contract). null = sin especificar. */
  employmentType: string | null;
}

/** Vías de postulación: al menos una no vacía en escrituras vía API. */
export interface JobApply {
  url: string | null;
  whatsapp: string | null;
  email: string | null;
}

/** Salario opcional: null = no se muestra. */
export interface JobSalary {
  currency: string;
  from: number;
  to: number | null;
}

/** Sección `content` de un empleo en la respuesta de la API. */
export interface JobContent {
  description: string;
  responsibilities: string[];
  requirements: string[];
  about: string;
}

/** Empleo en la respuesta de la API. */
export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  createdAt: string | null;
  /** Dueño (Etapa B). null = empleo del seed, solo lectura. */
  userId: string | null;
  /** Origen externo (importador). null = publicada en laburoDev. */
  source: string | null;
  /** URL original de la oferta importada (atribución y dedupe). */
  sourceUrl: string | null;
  apply: JobApply;
  salary: JobSalary | null;
  /** Sitio web de la empresa por URL (opcional): el logo del detalle es su favicon. null = sin sitio. */
  companyUrl: string | null;
  data: JobData;
  content: JobContent;
}

/** Respuesta paginada de GET /jobs. */
export interface PaginatedJobsResponse {
  data: Job[];
  total: number;
  limit: number;
  offset: number;
}

/** Query params que acepta GET /jobs (la visión del frontend de los filtros). */
export interface JobsQueryParams {
  limit?: number;
  offset?: number;
  search?: string;
  level?: string;
  technology?: string;
  modality?: string;
  /** Tipo de contrato (full-time, part-time, ...). */
  employmentType?: string;
  /** Ventana de publicación del filtro de fecha (24h | 3d | 7d | 14d | 30d). */
  postedWithin?: '24h' | '3d' | '7d' | '14d' | '30d';
  /** Filtro de salario: moneda y monto mínimo del tramo elegido. */
  salaryCurrency?: string;
  salaryMin?: number;
  /** T-006: solo los empleos del dueño (el backend exige sesión). */
  mine?: boolean;
  /** T-006: lista blanca de ids (favoritos; viaja como csv en la URL). */
  ids?: string[];
}
