// API de favoritos: rutas relativas (mismo origen — Vite proxy en dev,
// rewrite de Vercel en prod) para que las cookies de sesión viajen.
import { parseApiError } from './apiError';

export async function fetchFavorites(): Promise<string[]> {
  const response = await fetch('/api/favorites');
  if (!response.ok) throw new Error(await parseApiError(response));

  const body: unknown = await response.json();
  if (typeof body !== 'object' || body === null) return [];
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return data.filter((id): id is string => typeof id === 'string');
}

export async function postFavorite(jobId: string): Promise<void> {
  const response = await fetch('/api/favorites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId }),
  });
  if (!response.ok) throw new Error(await parseApiError(response));
}

export async function deleteFavorite(jobId: string): Promise<void> {
  const response = await fetch(`/api/favorites/${jobId}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error(await parseApiError(response));
}
