// Modalidad: el form y el seed guardan "hibrido"; sin este mapeo todo lo
// que no es remoto caía en "Presencial". Valor desconocido → tal cual;
// vacío → '' (no se inventa un label que la oferta no declara).
const MODALITY_LABELS: Record<string, string> = {
  remoto: 'Remoto',
  presencial: 'Presencial',
  hibrido: 'Híbrido',
};

export function formatModality(modality: string | null | undefined): string {
  if (!modality) return '';
  return MODALITY_LABELS[modality] ?? modality;
}
