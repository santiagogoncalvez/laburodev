import { JobCardSkeleton } from './JobCardSkeleton';
import { Skeleton } from './Skeleton';

/**
 * Copia de la estructura del Home: hero con buscador, Últimos empleos
 * (título + "Ver todos" + tarjetas), ¿Por qué laburoDev? y CTA de cierre.
 */
export function HomePageSkeleton() {
  return (
    <div className="page" role="status" aria-label="Cargando inicio">
      <div style={{ paddingBlock: 'var(--space-6) var(--space-4)' }}>
        <Skeleton style={{ width: '55%', height: '2.5rem' }} />
        <Skeleton
          style={{ width: '60%', height: '1rem', marginTop: 'var(--space-2)' }}
        />
        <Skeleton
          style={{
            width: '100%',
            height: '3.5rem',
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
          <Skeleton
            style={{
              width: '8rem',
              height: '2.25rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '5rem',
              height: '2.25rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '6rem',
              height: '2.25rem',
              borderRadius: 'var(--r-full)',
            }}
          />
        </div>
      </div>

      <div style={{ paddingBlock: 'var(--space-6)' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Skeleton style={{ width: '35%', height: '1.5rem' }} />
          <Skeleton
            style={{
              width: '5rem',
              height: '2rem',
              borderRadius: 'var(--r-full)',
            }}
          />
        </div>
        <div className="jobs-listings" style={{ marginTop: 'var(--space-4)' }}>
          {[0, 1, 2].map((i) => (
            <JobCardSkeleton key={i} />
          ))}
        </div>
      </div>

      <div style={{ paddingBlock: 'var(--space-6)' }}>
        <Skeleton style={{ width: '30%', height: '1.5rem' }} />
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ marginTop: 'var(--space-5)' }}>
            <Skeleton style={{ width: '40%', height: '1.125rem' }} />
            <Skeleton
              style={{
                width: '70%',
                height: '1rem',
                marginTop: 'var(--space-2)',
              }}
            />
          </div>
        ))}
      </div>

      <div style={{ paddingBlock: 'var(--space-6)' }}>
        <Skeleton style={{ width: '25%', height: '1.5rem' }} />
        <Skeleton
          style={{ width: '50%', height: '1rem', marginTop: 'var(--space-2)' }}
        />
        <Skeleton
          style={{
            width: '9rem',
            height: '2.5rem',
            borderRadius: 'var(--r-full)',
            marginTop: 'var(--space-4)',
          }}
        />
      </div>
    </div>
  );
}
