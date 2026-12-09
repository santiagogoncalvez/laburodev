// API de escritura de empleos: rutas relativas /api/jobs (mismo origen —
// Vite proxy en dev, rewrite de Vercel en prod) para que las cookies de
// sesión viajen. El GET del detalle también usa el alias para que el
// userId del dueño llegue en mismo origen.
import { parseApiError } from './apiError';

export interface JobFormInput {
  title: string;
  company: string;
  location?: string;
  /** Vías de postulación: strings vacíos = sin completar (el backend exige al menos una). */
  apply: {
    url: string;
    whatsapp: string;
    email: string;
  };
  /** Sitio web de la empresa. "" = sin sitio (el detalle no muestra logo ni link). */
  companyUrl: string;
  /** null = sin salario (no se muestra). */
  salary: { currency: string; from: number; to: number | null } | null;
  data: {
    technology: string[];
    mode?: string;
    level?: string;
    /** "" = sin especificar. */
    employmentType: string;
  };
  // Todo el texto vive en content (el backend persiste content.*, no campos
  // top-level — ver backend/models/jobs.ts create/update).
  content: {
    description?: string;
    responsibilities?: string[];
    requirements?: string[];
    about?: string;
  };
}

export async function createJob(input: JobFormInput): Promise<string> {
  const response = await fetch('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await parseApiError(response));
  const job: unknown = await response.json();
  if (typeof job === 'object' && job !== null && 'id' in job) {
    return String(job.id);
  }
  throw new Error('Respuesta inesperada del servidor');
}

export async function updateJob(
  id: string,
  input: JobFormInput,
): Promise<string> {
  const response = await fetch(`/api/jobs/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await parseApiError(response));
  return id;
}

export async function deleteJob(id: string): Promise<void> {
  const response = await fetch(`/api/jobs/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error(await parseApiError(response));
}
