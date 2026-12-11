import styles from '@/pages/Auth.module.css';
import { Skeleton } from './Skeleton';

/**
 * Copia de la estructura de /login y /register mientras carga su chunk:
 * mismo container y card, título, subtítulo, dos campos y botón.
 */
export function AuthPageSkeleton() {
  return (
    <div
      className={styles.container}
      role="status"
      aria-label="Cargando acceso"
    >
      <div className={styles.card}>
        <Skeleton style={{ width: '45%', height: '2rem' }} />
        <Skeleton
          style={{ width: '70%', height: '1rem', marginTop: 'var(--space-2)' }}
        />
        <div className={styles.form} style={{ marginTop: 'var(--space-5)' }}>
          {[0, 1].map((i) => (
            <div key={i} className={styles.formGroup}>
              <Skeleton style={{ width: '4rem', height: '0.875rem' }} />
              <Skeleton
                style={{
                  width: '100%',
                  height: '2.75rem',
                  borderRadius: 'var(--r-md)',
                }}
              />
            </div>
          ))}
          <Skeleton
            style={{
              width: '100%',
              height: '2.75rem',
              borderRadius: 'var(--r-full)',
            }}
          />
        </div>
        <Skeleton
          style={{
            width: '55%',
            height: '0.875rem',
            marginTop: 'var(--space-4)',
          }}
        />
      </div>
    </div>
  );
}
