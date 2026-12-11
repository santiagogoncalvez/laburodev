// Modalidad: el form y el seed guardan "hibrido"; sin este mapeo todo lo
// que no es remoto caería en "Presencial". Fallback normalizado (sin
// guiones, capitalizado).
import { humanizeLabel } from '@/lib/label';

const MODALITY_LABELS: Record<string, string> = {
  remoto: 'Remoto',
  presencial: 'Presencial',
  hibrido: 'Híbrido',
};

export function formatModality(modality: string | null | undefined): string {
  if (!modality) return '';
  return MODALITY_LABELS[modality] ?? humanizeLabel(modality);
}

/** Opciones del select de modalidad (mismos valores que el form). */
export const MODALITY_OPTIONS = Object.entries(MODALITY_LABELS).map(
  ([value, label]) => ({ value, label }),
);
