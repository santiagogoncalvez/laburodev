// Salario opcional: moneda + rango. Vacío = no se muestra en el detalle.
export const SALARY_CURRENCIES = [
  { value: 'USD', label: 'USD' },
  { value: 'ARS', label: 'ARS' },
  { value: 'EUR', label: 'EUR' },
];

interface SalaryLike {
  currency: string;
  from: number;
  to: number | null;
}

/**
 * "USD 2.500 a 3.500" con rango; "Desde USD 2.500" sin máximo.
 * Separador de miles es-AR (punto) para leerse como en la región.
 */
export function formatSalary(salary: SalaryLike): string {
  const fmt = (n: number) =>
    n.toLocaleString('es-AR', { maximumFractionDigits: 0 });
  const base = `${salary.currency} ${fmt(salary.from)}`;
  return salary.to != null ? `${base} a ${fmt(salary.to)}` : `Desde ${base}`;
}
