// API de postulaciones: rutas relativas (mismo origen — Vite proxy en dev,
// rewrite de Vercel en prod) para que las cookies de sesión viajen.
import { parseApiError } from './apiError';

export async function fetchApplicationIds(): Promise<string[]> {
  const response = await fetch('/api/applications');
  if (!response.ok) throw new Error(await parseApiError(response));

  const body: unknown = await response.json();
  if (typeof body !== 'object' || body === null) return [];
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return data.filter((id): id is string => typeof id === 'string');
}

export async function postApplication(jobId: string): Promise<void> {
  const response = await fetch('/api/applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId }),
    // keepalive: el clic navega a un sitio externo; el request no debe cortarse.
    keepalive: true,
  });
  if (!response.ok) throw new Error(await parseApiError(response));
}

export async function deleteApplication(jobId: string): Promise<void> {
  const response = await fetch(`/api/applications/${jobId}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error(await parseApiError(response));
}
