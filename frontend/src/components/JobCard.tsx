import { Heart } from 'lucide-react';
import { formatTechnology } from '@/constants/technologies';
import { formatRelativeDate } from '@/lib/relativeDate';
import { useFavoritesStore } from '@/store/favoritesStore';
import type { Job } from '@/types/api';
import styles from './JobCard.module.css';
import { JobMeta } from './JobMeta';
import { Link } from './Link';

interface JobCardFavoriteButtonProps {
  jobId: string;
}

function JobCardFavoriteButton({ jobId }: JobCardFavoriteButtonProps) {
  const { toggleFavorite, isFavorite } = useFavoritesStore();
  const fav = isFavorite(jobId);

  return (
    <button
      type="button"
      className={`icon-btn${fav ? ' is-active' : ''}`}
      onClick={() => toggleFavorite(jobId)}
      aria-label={fav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
      aria-pressed={fav}
    >
      <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
    </button>
  );
}

function techList(job: Job): string[] {
  const tech = job.data?.technology;
  if (Array.isArray(tech)) return tech.slice(0, 3);
  if (typeof tech === 'string') return [tech];
  return [];
}

interface JobCardProps {
  job: Job;
}

export function JobCard({ job }: JobCardProps) {
  return (
    <article className="job-listing-card">
      <div>
        <h3>
          <Link className={styles.title} href={`/jobs/${job.id}`}>
            {job.title}
          </Link>
        </h3>
        <JobMeta job={job} />
        <p>{job.content?.description}</p>
        <div className="badges">
          {techList(job).map((t) => (
            <span key={t} className="badge">
              {formatTechnology(t)}
            </span>
          ))}
        </div>
        {job.createdAt && (
          <span
            className={styles.createdAt}
            title={new Date(job.createdAt).toLocaleString('es-AR')}
          >
            {formatRelativeDate(job.createdAt)}
          </span>
        )}
      </div>
      <div className={styles.actions}>
        <JobCardFavoriteButton jobId={job.id} />
      </div>
    </article>
  );
}
