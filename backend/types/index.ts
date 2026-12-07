// Tipos base compartidos por toda la capa de negocio (service → controller → rutas).
// Los tipos de ENTRADA (lo que valida Zod) se derivan con z.infer en schemas/jobs.ts.

/** Roles de la Etapa C: candidate busca; recruiter además publica empleos. */
export type UserRole = "candidate" | "recruiter";

/** Sección `data` de un empleo tal como responde la API. */
export interface JobData {
  level: string;
  modality: string;
  technology: string[];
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
  /** Orden opcional: "recent" = más recientes primero (Home, ?sort=recent). */
  sort?: "recent";
}

/** Valores distintos que alimentan los selects de filtros (GET /jobs/options). */
export interface FilterOptions {
  technologies: string[];
  locations: string[];
  levels: string[];
}
