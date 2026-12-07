// Normalización compartida por FilterSelect y TagInput: comparaciones
// tolerantes a mayúsculas y tildes ("mex" encuentra "México").
export function normalizeForSearch(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}
