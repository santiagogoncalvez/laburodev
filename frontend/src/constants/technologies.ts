// Parseo API → UI para tecnologías: el dato llega con guiones
// (react-native, scikit-learn) y se muestra sin ellos y capitalizado.
import { humanizeLabel } from '@/lib/label';

export function formatTechnology(technology: string): string {
  return humanizeLabel(technology);
}
