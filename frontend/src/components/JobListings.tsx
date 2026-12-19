import type { Job } from '@/types/api';
import { JobCard } from './JobCard';

interface JobListingsProps {
  jobs: Job[];
  onClear?: () => void;
  /** Acción extra opcional por tarjeta (ej. quitar postulación). */
  onRemove?: (jobId: string) => void;
}

export function JobListings({ jobs, onClear, onRemove }: JobListingsProps) {
  return (
    <div className="jobs-listings">
      {jobs.length === 0 && (
        <div className="empty-state">
          <p>
            No se han encontrado empleos que coincidan con los criterios de
            búsqueda.
          </p>
          {onClear && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClear}
            >
              Limpiar búsqueda
            </button>
          )}
        </div>
      )}

      {jobs.map((job) => (
        <JobCard key={job.id} job={job} onRemove={onRemove} />
      ))}
    </div>
  );
}
