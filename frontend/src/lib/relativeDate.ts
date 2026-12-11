// Fecha de publicación en la API (ISO) → texto relativo corto:
// "Hace instantes", "Hace 2 horas", "Hace 5 días", "Hace 1 mes", "Hace 2 años".
// Escala: minutos → horas → días (hasta 30) → meses (hasta 12) → años.
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

// "always": "hace 1 día" (no "ayer"), como se definió en la ronda de UX.
const relative = new Intl.RelativeTimeFormat('es-AR', { numeric: 'always' });

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
}

export function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  // Fecha inválida o futura (reloj desfasado): lo menos inventado.
  if (Number.isNaN(diff) || diff < MINUTE) return 'Hace instantes';
  if (diff < HOUR) {
    return capitalize(relative.format(-Math.floor(diff / MINUTE), 'minute'));
  }
  if (diff < DAY) {
    return capitalize(relative.format(-Math.floor(diff / HOUR), 'hour'));
  }
  if (diff < MONTH) {
    return capitalize(relative.format(-Math.floor(diff / DAY), 'day'));
  }
  if (diff < YEAR) {
    return capitalize(relative.format(-Math.floor(diff / MONTH), 'month'));
  }
  return capitalize(relative.format(-Math.floor(diff / YEAR), 'year'));
}
