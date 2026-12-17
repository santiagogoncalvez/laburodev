// Tipos base compartidos por toda la capa de negocio (service → controller → rutas).
// Los tipos de ENTRADA (lo que valida Zod) se derivan con z.infer en schemas/jobs.ts.

/** Roles de la Etapa C: candidate busca; recruiter además publica empleos. */
export type UserRole = "candidate" | "recruiter";

/** Sección `data` de un empleo tal como responde la API. */
export interface JobData {
  level: string;
  modality: string;
  technology: string[];
  /** Tipo de contrato (full-time, part-time, freelance, contract). null = sin especificar. */
  employmentType: string | null;
}

/** Sección `content` de un empleo tal como responde la API. */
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
  /** Vías de postulación: al menos una no vacía en escrituras vía API. */
  apply: { url: string | null; whatsapp: string | null; email: string | null };
  /** Salario opcional: null = no se muestra. */
  salary: { currency: string; from: number; to: number | null } | null;
  /** Logo de empresa por URL. null = sin logo. */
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

/** Filtros y paginación que acepta JobModel.getAll (controller → service → model). */
export interface GetAllParams {
  limit?: number;
  offset?: number;
  search?: string;
  level?: string;
  technology?: string;
  modality?: string;
  location?: string;
  /** Dueño de los empleos (T-006, GET /jobs?mine=true). */
  userId?: string;
  /** Lista blanca de ids (T-006, GET /jobs?ids=...). */
  ids?: string[];
  /** Tipo de contrato: GET /jobs?employmentType=full-time. */
  employmentType?: string;
  /** Ventana de publicaciA3n del filtro de fecha: GET /jobs?postedWithin=24h. */
  postedWithin?: PostedWithin;
  /** Filtro de salario: moneda y monto mAnimo (salary_from >= min). */
  salaryCurrency?: string;
  salaryMin?: number;
}

/** Ventanas vA?lidas del filtro de fecha de publicaciA3n. */
const POSTED_WITHIN_VALUES: readonly string[] = [
  "24h",
  "3d",
  "7d",
  "14d",
  "30d",
];

export type PostedWithin = "24h" | "3d" | "7d" | "14d" | "30d";

/** Valida postedWithin en el borde (controller: 400 si el valor no estA? en la lista). */
export function isPostedWithin(value: string): value is PostedWithin {
  return POSTED_WITHIN_VALUES.includes(value);
}

/** Valores distintos que alimentan los selects de filtros (GET /jobs/options). */
export interface FilterOptions {
  technologies: string[];
  locations: string[];
  levels: string[];
}
