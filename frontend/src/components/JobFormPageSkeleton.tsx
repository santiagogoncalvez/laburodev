import styles from '@/pages/Auth.module.css';
import { Skeleton } from './Skeleton';

// Copia de la estructura de /jobs/new y /jobs/:id/edit mientras carga
// (mismo container, card y orden de campos del formulario real).

function FieldRow() {
  return (
    <div className={styles.formGroup}>
      <Skeleton style={{ width: '5rem', height: '0.875rem' }} />
      <Skeleton
        style={{
          width: '100%',
          height: '2.75rem',
          borderRadius: 'var(--r-md)',
        }}
      />
    </div>
  );
}

function TextBlock({ height }: { height: string }) {
  return (
    <div className={styles.formGroup}>
      <Skeleton style={{ width: '7rem', height: '0.875rem' }} />
      <Skeleton
        style={{ width: '100%', height, borderRadius: 'var(--r-md)' }}
      />
    </div>
  );
}

export function JobFormPageSkeleton() {
  return (
    <div
      className={styles.container}
      role="status"
      aria-label="Cargando formulario"
    >
      <div className={styles.card}>
        <Skeleton style={{ width: '40%', height: '2rem' }} />
        <Skeleton
          style={{ width: '60%', height: '1rem', marginTop: 'var(--space-2)' }}
        />
        <div className={styles.form} style={{ marginTop: 'var(--space-5)' }}>
          <FieldRow />
          <FieldRow />
          <FieldRow />
          <FieldRow />
          <TextBlock height="9rem" />
          <TextBlock height="4.5rem" />
          <TextBlock height="4.5rem" />
          <TextBlock height="9rem" />
          <TextBlock height="3rem" />
          <div className={styles.formRow}>
            <FieldRow />
            <FieldRow />
            <FieldRow />
          </div>
          <div className={styles.formRow}>
            <FieldRow />
            <FieldRow />
            <FieldRow />
          </div>
          <TextBlock height="2.75rem" />
          <Skeleton
            style={{
              width: '100%',
              height: '2.75rem',
              borderRadius: 'var(--r-full)',
              marginTop: 'var(--space-2)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
