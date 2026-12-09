// Tipo de contrato: valor guardado (snake/kebab de la API) → label en UI.
// Patrón de parseos API → UI: mapa constante + función con fallback.
export const EMPLOYMENT_TYPES: Record<string, string> = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  freelance: 'Freelance',
  contract: 'Contrato',
};

/** Opciones del selector en el formulario de publicación. */
export const EMPLOYMENT_OPTIONS = Object.entries(EMPLOYMENT_TYPES).map(
  ([value, label]) => ({ value, label }),
);

export function formatEmploymentType(type: string | null | undefined): string {
  if (!type) return '';
  return EMPLOYMENT_TYPES[type] ?? type;
}
