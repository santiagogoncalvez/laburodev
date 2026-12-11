import { Skeleton } from './Skeleton';

/**
 * Fallback genérico de última instancia: copia la forma de la página 404
 * (título, texto y botón). Cada ruta conocida tiene su propio esqueleto.
 */
export function PageSkeleton() {
  return (
    <div className="page-skeleton" role="status" aria-label="Cargando página">
      <Skeleton style={{ width: '40%', height: '2.5rem' }} />
      <Skeleton style={{ width: '60%', height: '1rem' }} />
      <Skeleton
        style={{
          width: '9rem',
          height: '2.5rem',
          borderRadius: 'var(--r-full)',
        }}
      />
    </div>
  );
}
