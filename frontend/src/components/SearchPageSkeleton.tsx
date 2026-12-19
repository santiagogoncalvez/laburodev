import { SearchResultsSkeleton } from './SearchResultsSkeleton';
import { Skeleton } from './Skeleton';

export function SearchPageSkeleton() {
  return (
    <>
      {/* Misma estructura que SearchPage: bloque de búsqueda + sección de
          resultados, cada uno con el ancho y el padding reales (sin el gap
          del contenedor .page, que separaba el contador de las tarjetas). */}
      <div
        style={{
          maxWidth: 'var(--page)',
          margin: '0 auto',
          width: '100%',
          padding: 'var(--space-6) var(--gutter) var(--space-4)',
        }}
      >
        <Skeleton
          style={{
            width: '45%',
            height: 'calc(var(--fs-display) * 1.25)',
          }}
        />
        <Skeleton
          style={{
            width: '60%',
            height: 'calc(1rem * 1.6)',
            marginTop: 'var(--space-2)',
          }}
        />
        <Skeleton
          style={{
            width: '100%',
            height: '3rem',
            borderRadius: 'var(--r-full)',
            marginTop: 'var(--space-5)',
          }}
        />
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-2)',
            marginTop: 'var(--space-3)',
          }}
          aria-hidden="true"
        >
          {/* Mismos 6 filtros en orden: fecha · ubicación · modalidad ·
              nivel · contrato · tecnología */}
          <Skeleton
            style={{
              width: '8rem',
              height: '2.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '5rem',
              height: '2.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '6rem',
              height: '2.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '8rem',
              height: '2.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '8rem',
              height: '2.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '6rem',
              height: '2.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
        </div>
      </div>
      <div
        style={{
          maxWidth: 'var(--page)',
          margin: '0 auto',
          width: '100%',
          padding: 'var(--space-4) var(--gutter) var(--space-5)',
        }}
      >
        <SearchResultsSkeleton count={4} />
      </div>
    </>
  );
}
