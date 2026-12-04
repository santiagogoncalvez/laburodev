// Mensajes de error de la API, específicos por situación y en español.
// El backend responde `{ message }` (controllers, 404 y 500) o `{ error }`
// (rate limit): este helper acepta ambos campos como fuente.

/** Extrae el mensaje del body si la API mandó uno (message o error). */
function apiBodyMessage(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  if ('message' in body && typeof body.message === 'string') {
    return body.message;
  }
  if ('error' in body && typeof body.error === 'string') {
    return body.error;
  }
  return undefined;
}

/** Traduce un status HTTP + body de la API a un mensaje claro en español. */
export function apiErrorMessage(status: number, body?: unknown): string {
  const apiMessage = apiBodyMessage(body);

  if (status === 429) {
    // Preferimos nuestro texto: el del backend es técnico y sin plazo.
    return 'Demasiadas solicitudes seguidas. Esperá un minuto y volvé a intentar.';
  }
  if (status === 401) {
    return 'Tu sesión expiró. Iniciá sesión de nuevo.';
  }
  if (status === 403) {
    return apiMessage ?? 'No tenés permiso para hacer eso.';
  }
  if (status === 400 || status === 404 || status === 422) {
    return apiMessage ?? 'La solicitud no es válida.';
  }
  if (status >= 500) {
    return 'Hubo un error en el servidor. Intentá de nuevo más tarde.';
  }
  return apiMessage ?? 'Ocurrió un error. Intentá de nuevo.';
}

/** Lee el body de una respuesta fallida una sola vez y devuelve el mensaje. */
export async function parseApiError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  return apiErrorMessage(response.status, body);
}

/** Mensaje para fallos de red (fetch rechazó: API caída o sin conexión). */
export const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con la API. Revisá que esté corriendo.';

/** Mensaje en español para cualquier error atrapado en un catch. */
export function caughtErrorMessage(err: unknown): string {
  // fetch lanza TypeError cuando la red falla (sin status HTTP).
  if (err instanceof TypeError) return NETWORK_ERROR_MESSAGE;
  if (err instanceof Error) return err.message;
  return 'Ocurrió un error inesperado.';
}
