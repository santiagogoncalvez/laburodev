import { JobCardSkeleton } from './JobCardSkeleton';
import { Skeleton } from './Skeleton';

/**
 * Copia de la estructura del Home: hero con buscador, Últimos empleos
 * (título + "Ver todos" + tarjetas), ¿Por qué laburoDev? y CTA de cierre.
 */
export function HomePageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Cargando inicio"
      style={{
        maxWidth: 'var(--page)',
        margin: '0 auto',
        width: '100%',
        paddingInline: 'var(--gutter)',
      }}
    >
      <div style={{ paddingBlock: 'var(--space-6) var(--space-4)' }}>
        <Skeleton
          style={{ width: '55%', height: 'calc(var(--fs-display) * 1.25)' }}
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
