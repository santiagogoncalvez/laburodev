// Tipo de contrato: valor guardado (kebab de la API) → label en UI.
// Patrón de parseos API → UI: mapa constante + fallback normalizado.
import { humanizeLabel } from '@/lib/label';

export const EMPLOYMENT_TYPES: Record<string, string> = {
  'full-time': 'Full Time',
  'part-time': 'Part Time',
  freelance: 'Freelance',
  contract: 'Contrato',
};

/** Opciones del selector en el formulario de publicación y del filtro. */
export const EMPLOYMENT_OPTIONS = Object.entries(EMPLOYMENT_TYPES).map(
  ([value, label]) => ({ value, label }),
);

export function formatEmploymentType(type: string | null | undefined): string {
  if (!type) return '';
  return EMPLOYMENT_TYPES[type] ?? humanizeLabel(type);
}
