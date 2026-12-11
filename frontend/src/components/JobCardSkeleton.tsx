import { Skeleton } from './Skeleton';

export function JobCardSkeleton() {
  return (
    <div className="job-listing-card" aria-hidden="true">
      <div style={{ flex: 1 }}>
        <Skeleton style={{ width: '55%', height: '1.4rem' }} />
        {/* Misma fila que JobMeta: empresa · ubicación · modalidad · nivel ·
            contrato · sueldo */}
        <div className="meta-row">
          <Skeleton style={{ width: '7rem', height: '0.875rem' }} />
          <Skeleton style={{ width: '5rem', height: '0.875rem' }} />
          <Skeleton style={{ width: '4.5rem', height: '0.875rem' }} />
          <Skeleton style={{ width: '5rem', height: '0.875rem' }} />
          <Skeleton style={{ width: '6rem', height: '0.875rem' }} />
          <Skeleton style={{ width: '5.5rem', height: '0.875rem' }} />
        </div>
        <Skeleton
          style={{
            width: '100%',
            height: '0.875rem',
            marginTop: 'var(--space-3)',
          }}
        />
        <Skeleton
          style={{
            width: '80%',
            height: '0.875rem',
            marginTop: 'var(--space-2)',
          }}
        />
        <div className="badges">
          <Skeleton
            style={{
              width: '4.5rem',
              height: '1.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '3.5rem',
              height: '1.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
          <Skeleton
            style={{
              width: '5rem',
              height: '1.5rem',
              borderRadius: 'var(--r-full)',
            }}
          />
        </div>
        <Skeleton
          style={{
            width: '4.5rem',
            height: '0.75rem',
            marginTop: 'var(--space-2)',
          }}
        />
      </div>
      <Skeleton
        style={{
          width: '2.5rem',
          height: '2.5rem',
          borderRadius: 'var(--r-full)',
          flexShrink: 0,
        }}
      />
    </div>
  );
}
