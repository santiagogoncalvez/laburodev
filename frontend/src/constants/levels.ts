// Patrón de parseos API → UI: mapa constante + función con fallback
// (el fallback también normaliza guiones y capitalización).
import { humanizeLabel } from '@/lib/label';

export const JOB_LEVELS: Record<string, string> = {
  junior: 'Junior',
  'mid-level': 'Semi Senior',
  senior: 'Senior',
  lead: 'Lead',
};

export function formatJobLevel(level: string): string {
  return JOB_LEVELS[level] ?? humanizeLabel(level);
}
