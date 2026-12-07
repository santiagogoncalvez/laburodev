// Destino tras login/registro: solo rutas internas (?redirect=). Cualquier
// otra cosa (vacío, //host, /\host) cae en /search, el default histórico.
export function safeRedirect(redirect: string | null): string {
  if (
    redirect?.startsWith('/') &&
    !redirect.startsWith('//') &&
    !redirect.startsWith('/\\')
  ) {
    return redirect;
  }
  return '/search';
}
