import { Building2, Heart, Home, MapPin, Signal, Wifi } from 'lucide-react';
import { formatJobLevel } from '@/constants/levels';
import { formatModality } from '@/constants/modality';
import { formatTechnology } from '@/constants/technologies';
import { useFavoritesStore } from '@/store/favoritesStore';
import type { Job } from '@/types/api';
import styles from './JobCard.module.css';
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
  const modalityLabel = formatModality(job.data?.modality);

  return (
    <article className="job-listing-card">
      <div>
        <h3>
          <Link className={styles.title} href={`/jobs/${job.id}`}>
            {job.title}
          </Link>
        </h3>
        <div className="meta-row">
          <span className="meta-item">
            <Building2 size={14} aria-hidden="true" />
            {job.company}
          </span>
          <span className="meta-item">
            <MapPin size={14} aria-hidden="true" />
            {job.location}
          </span>
          {modalityLabel && (
            <span className="meta-item">
              {job.data?.modality === 'remoto' ? (
                <Wifi size={14} aria-hidden="true" />
              ) : (
                <Home size={14} aria-hidden="true" />
              )}
              {modalityLabel}
            </span>
          )}
          <span className="meta-item">
            <Signal size={14} aria-hidden="true" />
            {formatJobLevel(job.data.level)}
          </span>
        </div>
        <p>{job.content?.description}</p>
        <div className="badges">
          {techList(job).map((t) => (
            <span key={t} className="badge">
              {formatTechnology(t)}
            </span>
          ))}
        </div>
        {job.createdAt && (
          <span className={styles.createdAt}>
            Publicado: {new Date(job.createdAt).toLocaleDateString('es-AR')}
          </span>
        )}
      </div>
      <div className={styles.actions}>
        <JobCardFavoriteButton jobId={job.id} />
      </div>
    </article>
  );
}
