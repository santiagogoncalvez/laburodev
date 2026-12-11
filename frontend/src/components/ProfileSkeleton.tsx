import styles from '@/pages/ProfilePage.module.css';
import { Skeleton } from './Skeleton';

/**
 * Copia de la estructura de /profile mientras carga su chunk: título,
 * subtítulo, sección de cuenta y selector de rol.
 */
export function ProfileSkeleton() {
  return (
    <div className={styles.wrapper} role="status" aria-label="Cargando perfil">
      <div className={styles.container}>
        <Skeleton style={{ width: '30%', height: '2.5rem' }} />
        <Skeleton
          style={{ width: '50%', height: '1rem', marginTop: 'var(--space-2)' }}
        />
        <div className={styles.section} style={{ marginTop: 'var(--space-6)' }}>
          <Skeleton style={{ width: '20%', height: '1.25rem' }} />
          <div
            className={styles.infoGrid}
            style={{ marginTop: 'var(--space-3)' }}
          >
            {[0, 1].map((i) => (
              <div key={i} className={styles.infoItem}>
                <Skeleton style={{ width: '6rem', height: '0.875rem' }} />
                <Skeleton
                  style={{
                    width: '10rem',
                    height: '1rem',
                    marginTop: 'var(--space-1)',
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className={styles.section} style={{ marginTop: 'var(--space-5)' }}>
          <Skeleton style={{ width: '12%', height: '1.25rem' }} />
          <div
            className={styles.roleSelector}
            style={{ marginTop: 'var(--space-3)' }}
          >
            {[0, 1].map((i) => (
              <div key={i} className={styles.roleOption}>
                <Skeleton style={{ width: '70%', height: '1rem' }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
