import { Banknote, Briefcase, Home, MapPin, Signal, Wifi } from 'lucide-react';
import { useState } from 'react';
import { formatEmploymentType } from '@/constants/employment';
import { formatJobLevel } from '@/constants/levels';
import { formatModality } from '@/constants/modality';
import { formatSalary } from '@/constants/salary';
import { companyFavicon } from '@/lib/companyFavicon';
import { humanizeLabel } from '@/lib/label';
import type { Job } from '@/types/api';
import styles from './JobMeta.module.css';

/** Iniciales de la empresa (máx. 2 palabras): fallback cuando no hay favicon. */
function companyInitials(company: string): string {
  return company
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase('es'))
    .join('');
}

/**
 * Logo de la empresa: favicon de su sitio o iniciales. Siempre hay algo,
 * así la fila mide igual en todas las ofertas (nunca un hueco).
 */
function CompanyLogo({
  company,
  companyUrl,
}: {
  company: string;
  companyUrl: string | null | undefined;
}) {
  const [failed, setFailed] = useState(false);
  const favicon = failed ? null : companyFavicon(companyUrl ?? null);

  if (favicon) {
    return (
      <img
        className={styles.companyLogo}
        src={favicon}
        alt=""
        aria-hidden="true"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={`${styles.companyLogo} ${styles.companyInitials}`}
      aria-hidden="true"
    >
      {companyInitials(company)}
    </span>
  );
}

/**
 * Fila de metadata compartida entre la tarjeta (JobCard) y el detalle:
 * un solo componente, mismo orden en ambos lados: empresa (con logo) ·
 * ubicación · modalidad · nivel · contrato · sueldo. Los opcionales
 * (contrato y sueldo) solo aparecen si la oferta los declara.
 */
export function JobMeta({ job }: { job: Job }) {
  const modalityLabel = formatModality(job.data.modality);

  return (
    <div className="meta-row">
      {job.companyUrl ? (
        <a
          className={`meta-item ${styles.companyLink}`}
          href={job.companyUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <CompanyLogo company={job.company} companyUrl={job.companyUrl} />
          {job.company}
        </a>
      ) : (
        <span className="meta-item">
          <CompanyLogo company={job.company} companyUrl={null} />
          {job.company}
        </span>
      )}
      <span className="meta-item">
        <MapPin size={14} aria-hidden="true" />
        {humanizeLabel(job.location)}
      </span>
      {modalityLabel && (
        <span className="meta-item">
          {job.data.modality === 'remoto' ? (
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
      {job.data.employmentType && (
        <span className="meta-item">
          <Briefcase size={14} aria-hidden="true" />
          {formatEmploymentType(job.data.employmentType)}
        </span>
      )}
      {job.salary && (
        <span className="meta-item">
          <Banknote size={14} aria-hidden="true" />
          {formatSalary(job.salary)}
        </span>
      )}
    </div>
  );
}
