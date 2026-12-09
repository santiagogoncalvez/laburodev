// Logo de empresa sin upload: favicon público del sitio, derivado del
// hostname. El detalle cae a una caja bg-soft si la imagen no carga.
// (Indeed/LinkedIn suben el logo al perfil de empresa; acá no hay perfiles,
// y una URL de sitio es el dato que el reclutador siempre tiene.)
export function companyFavicon(website: string | null): string | null {
  if (!website) return null;
  try {
    const { hostname } = new URL(website);
    return hostname ? `https://icons.duckduckgo.com/ip3/${hostname}.ico` : null;
  } catch {
    // URL inválida guardada por API: sin logo, sin romper el detalle.
    return null;
  }
}
