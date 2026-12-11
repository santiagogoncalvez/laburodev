// Valores chicos de la API (tecnologías, niveles, modalidades, países,
// contratos) → texto legible en la UI. Solo display: lo guardado en la DB
// nunca cambia. Regla: sin guiones ni guiones bajos, y cada palabra con la
// primera letra en mayúscula salvo conectores ("de", "y", "la", ...).
const LOWERCASE_WORDS = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'y',
  'e',
  'o',
  'u',
  'en',
  'a',
  'al',
  'con',
  'para',
  'por',
]);

// Siglas que se leen mal capitalizadas ("Api", "Sql"): van enteras en mayúscula.
const ACRONYMS = new Set([
  'api',
  'sql',
  'html',
  'css',
  'php',
  'aws',
  'xd',
  'ui',
  'ux',
  'jwt',
  'xml',
  'json',
]);

export function humanizeLabel(value: string): string {
  return value
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word, index) => {
      const lower = word.toLocaleLowerCase('es');
      if (ACRONYMS.has(lower)) return lower.toLocaleUpperCase('es');
      if (index > 0 && LOWERCASE_WORDS.has(lower)) return lower;
      return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
    })
    .join(' ');
}
