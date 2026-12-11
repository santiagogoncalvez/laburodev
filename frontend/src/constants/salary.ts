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

/**
 * Opciones del filtro de salario: "any" = tiene salario publicado;
 * "<MONEDA>-<mínimo>" = salario desde ese monto en esa moneda (no hay
 * conversión entre monedas: el filtro siempre habla de una sola).
 */
export const SALARY_FILTER_OPTIONS = [
  { value: 'any', label: 'Con salario' },
  { value: 'USD-1000', label: 'USD 1.000+' },
  { value: 'USD-2500', label: 'USD 2.500+' },
  { value: 'USD-5000', label: 'USD 5.000+' },
  { value: 'USD-10000', label: 'USD 10.000+' },
  { value: 'ARS-500000', label: 'ARS 500.000+' },
  { value: 'ARS-1000000', label: 'ARS 1.000.000+' },
  { value: 'ARS-2000000', label: 'ARS 2.000.000+' },
  { value: 'ARS-5000000', label: 'ARS 5.000.000+' },
  { value: 'EUR-1000', label: 'EUR 1.000+' },
  { value: 'EUR-2500', label: 'EUR 2.500+' },
  { value: 'EUR-5000', label: 'EUR 5.000+' },
  { value: 'EUR-10000', label: 'EUR 10.000+' },
];
