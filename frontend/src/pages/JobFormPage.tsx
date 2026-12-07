import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { FilterSelect } from '@/components/FilterSelect';
import { ItemInput } from '@/components/ItemInput';
import { Link } from '@/components/Link';
import { TagInput } from '@/components/TagInput';
import { JOB_LEVELS } from '@/constants/levels';
import { useSession } from '@/lib/auth-client';
import { createJob, type JobFormInput, updateJob } from '@/lib/jobsApi';
import type { Job } from '@/types/api';
import styles from './Auth.module.css';

// Estado inicial del formulario (fuente de verdad en React).
// T-007: responsibilities, requirements y technology son arrays directos
// (chips/filas) — se eliminan toList/toText.
interface JobFormState {
  title: string;
  company: string;
  location: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  about: string;
  technology: string[];
  level: string;
  modality: string;
}

const INITIAL_STATE: JobFormState = {
  title: '',
  company: '',
  location: '',
  description: '',
  responsibilities: [],
  requirements: [],
  about: '',
  technology: [],
  level: 'junior',
  modality: 'remoto',
};

// Formulario único para /jobs/new (crear) y /jobs/:jobId/edit (editar).
// Controlado por estado: en edición, el GET del empleo setea el estado y
// React precarga los inputs (nada de manipulación imperativa del DOM).
export default function JobFormPage() {
  const { jobId } = useParams();
  const isEdit = Boolean(jobId);
  const navigate = useNavigate();
  // ProtectedRoute ya espera a que resuelva la sesión antes de renderizar
  // esta página, así que acá siempre hay sesión cuando isEdit es true.
  const { data: session } = useSession();

  const [form, setForm] = useState<JobFormState>(INITIAL_STATE);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  // Opciones del form (T-007): países + tecnologías sugeridas. Una sola
  // petición para ambas, idéntica en create y edit; fallo silencioso →
  // los campos quedan sin opciones y el form sigue funcionando porque
  // location es opcional.
  const [countries, setCountries] = useState<string[]>([]);
  const [techSuggestions, setTechSuggestions] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadFormOptions() {
      try {
        const [countriesResponse, optionsResponse] = await Promise.all([
          fetch('/api/jobs/countries', { signal: controller.signal }),
          fetch('/api/jobs/options', { signal: controller.signal }),
        ]);
        if (countriesResponse.ok) {
          setCountries(await countriesResponse.json());
        }
        if (optionsResponse.ok) {
          const options = await optionsResponse.json();
          setTechSuggestions(options.technologies);
        }
      } catch {
        // Red caída o desmontaje: los selects quedan con el placeholder
      }
    }

    loadFormOptions();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();

    async function loadJob() {
      try {
        // Alias same-origin: trae el userId del dueño con la sesión.
        const response = await fetch(`/api/jobs/${jobId}`, {
          signal: controller.signal,
        });
        if (response.status === 404) {
          setError('El empleo que intentás editar no existe');
          return;
        }
        if (!response.ok) {
          setError('No se pudo cargar el empleo');
          return;
        }
        const job: Job = await response.json();

        // Ownership en la página: el servidor ya responde 403 al guardar
        // (y tiene sus tests), pero no tiene sentido mostrar un formulario
        // completo que después se niega. Sesión distinta o empleo sin
        // dueño (seed, userId vacío) → vuelvo al detalle, que es público.
        // Mismo patrón de comparación que DetailOwnerActions en Detail.tsx.
        if (session?.user?.id !== job.userId) {
          navigate(`/jobs/${jobId}`, { replace: true });
          return;
        }

        // Precarga directa de arrays (T-007): sin toText/toList.
        setForm({
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.content.description,
          responsibilities: job.content.responsibilities,
          requirements: job.content.requirements,
          about: job.content.about,
          technology: job.data.technology,
          level: job.data.level,
          modality: job.data.modality,
        });
      } catch {
        if (!controller.signal.aborted) {
          setError('No se pudo cargar el empleo');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadJob();
    return () => controller.abort();
  }, [jobId, isEdit, session, navigate]);

  // Solo campos de texto: los selects (FilterSelect) y las listas
  // (TagInput/ItemInput) escriben el estado con su propio onChange.
  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (form.technology.length === 0) {
      setError('Agregá al menos una tecnología');
      return;
    }

    const input: JobFormInput = {
      title: form.title,
      company: form.company,
      location: form.location,
      data: {
        technology: form.technology,
        mode: form.modality,
        level: form.level,
      },
      content: {
        description: form.description,
        responsibilities: form.responsibilities,
        requirements: form.requirements,
        about: form.about,
      },
    };

    setSubmitting(true);
    try {
      if (isEdit && jobId) {
        await updateJob(jobId, input);
        navigate(`/jobs/${jobId}`);
      } else {
        const newId = await createJob(input);
        navigate(`/jobs/${newId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <p className={styles.subtitle}>Cargando empleo…</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <title>{isEdit ? 'Editar empleo' : 'Publicar empleo'} · laburoDev</title>
      <div className={styles.card}>
        <h1 className={styles.title}>
          {isEdit ? 'Editar Empleo' : 'Publicar Empleo'}
        </h1>
        <p className={styles.subtitle}>
          {isEdit
            ? 'Actualizá los datos de tu publicación'
            : 'Completá los datos de la oferta laboral'}
        </p>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label htmlFor="job-title" className={styles.label}>
              Título
            </label>
            <input
              id="job-title"
              name="title"
              type="text"
              className={styles.input}
              placeholder="Desarrollador Full Stack"
              minLength={3}
              maxLength={100}
              required
              value={form.title}
              onChange={handleChange}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-company" className={styles.label}>
              Empresa
            </label>
            <input
              id="job-company"
              name="company"
              type="text"
              className={styles.input}
              placeholder="ACME Corp"
              required
              value={form.company}
              onChange={handleChange}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-location" className={styles.label}>
              Ubicación
            </label>
            <FilterSelect
              id="job-location"
              searchable
              block
              value={form.location}
              options={countries.map((country) => ({
                value: country,
                label: country,
              }))}
              placeholder="Seleccioná un país"
              onChange={(location) =>
                setForm((prev) => ({ ...prev, location }))
              }
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-description" className={styles.label}>
              Descripción
            </label>
            <textarea
              id="job-description"
              name="description"
              className={`${styles.input} ${styles.textarea}`}
              placeholder="Buscamos…"
              rows={5}
              value={form.description}
              onChange={handleChange}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-responsibilities" className={styles.label}>
              Responsabilidades
            </label>
            <ItemInput
              id="job-responsibilities"
              values={form.responsibilities}
              placeholder="Escribí un ítem y presioná Enter"
              onChange={(responsibilities) =>
                setForm((prev) => ({ ...prev, responsibilities }))
              }
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-requirements" className={styles.label}>
              Requisitos
            </label>
            <ItemInput
              id="job-requirements"
              values={form.requirements}
              placeholder="Escribí un ítem y presioná Enter"
              onChange={(requirements) =>
                setForm((prev) => ({ ...prev, requirements }))
              }
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-about" className={styles.label}>
              Acerca de la empresa
            </label>
            <textarea
              id="job-about"
              name="about"
              className={`${styles.input} ${styles.textarea}`}
              placeholder="Somos una empresa…"
              rows={4}
              value={form.about}
              onChange={handleChange}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-technology" className={styles.label}>
              Tecnologías
            </label>
            <TagInput
              id="job-technology"
              values={form.technology}
              suggestions={techSuggestions}
              placeholder="Escribí una tecnología y presioná Enter"
              onChange={(technology) =>
                setForm((prev) => ({ ...prev, technology }))
              }
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-level" className={styles.label}>
              Nivel
            </label>
            <FilterSelect
              id="job-level"
              block
              value={form.level}
              options={Object.entries(JOB_LEVELS).map(([value, label]) => ({
                value,
                label,
              }))}
              placeholder="Nivel"
              onChange={(level) => setForm((prev) => ({ ...prev, level }))}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="job-modality" className={styles.label}>
              Modalidad
            </label>
            <FilterSelect
              id="job-modality"
              block
              value={form.modality}
              options={[
                { value: 'remoto', label: 'Remoto' },
                { value: 'presencial', label: 'Presencial' },
                { value: 'hibrido', label: 'Híbrido' },
              ]}
              placeholder="Modalidad"
              onChange={(modality) =>
                setForm((prev) => ({ ...prev, modality }))
              }
            />
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className={styles.submitButton}
            disabled={submitting}
          >
            {submitting
              ? 'Guardando…'
              : isEdit
                ? 'Guardar cambios'
                : 'Publicar empleo'}
          </button>
        </form>

        <p className={styles.footer}>
          <Link
            href={isEdit && jobId ? `/jobs/${jobId}` : '/search'}
            className={styles.link}
          >
            Cancelar
          </Link>
        </p>
      </div>
    </div>
  );
}
