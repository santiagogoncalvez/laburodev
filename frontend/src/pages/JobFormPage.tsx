import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { FilterSelect } from '@/components/FilterSelect';
import { ItemInput } from '@/components/ItemInput';
import { Link } from '@/components/Link';
import { TagInput } from '@/components/TagInput';
import { EMPLOYMENT_OPTIONS } from '@/constants/employment';
import { JOB_LEVELS } from '@/constants/levels';
import { SALARY_CURRENCIES } from '@/constants/salary';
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
  companyUrl: string;
  location: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  about: string;
  technology: string[];
  level: string;
  modality: string;
  employmentType: string;
  salaryCurrency: string;
  salaryFrom: string;
  salaryTo: string;
  applyChannel: ApplyChannel | '';
  applyUrl: string;
  applyWhatsapp: string;
  applyEmail: string;
}

// Única vía de postulación del formulario: se elige primero y se completa
// el dato de la elegida (el detalle muestra un solo botón "Postular").
const APPLY_CHANNELS = [
  { value: 'url', label: 'Link' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
] as const;

type ApplyChannel = (typeof APPLY_CHANNELS)[number]['value'];

// Campos que validan en el cliente antes de enviar.
type FieldErrorKey = 'technology' | 'apply' | 'salaryFrom' | 'salaryTo';

const INITIAL_STATE: JobFormState = {
  title: '',
  company: '',
  companyUrl: '',
  location: '',
  description: '',
  responsibilities: [],
  requirements: [],
  about: '',
  technology: [],
  level: 'junior',
  modality: 'remoto',
  employmentType: '',
  salaryCurrency: 'USD',
  salaryFrom: '',
  salaryTo: '',
  // Vía preseleccionada: la más común (Link) para no sumar una decisión
  // obligatoria; cambiar de vía es un click.
  applyChannel: 'url',
  applyUrl: '',
  applyWhatsapp: '',
  applyEmail: '',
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
  // Errores por campo: marcan la sección en rojo además del mensaje.
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldErrorKey, string>>
  >({});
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
          companyUrl: job.companyUrl ?? '',
          location: job.location,
          description: job.content.description,
          responsibilities: job.content.responsibilities,
          requirements: job.content.requirements,
          about: job.content.about,
          technology: job.data.technology,
          level: job.data.level,
          modality: job.data.modality,
          employmentType: job.data.employmentType ?? '',
          salaryCurrency: job.salary?.currency ?? 'USD',
          salaryFrom: job.salary ? String(job.salary.from) : '',
          salaryTo: job.salary?.to != null ? String(job.salary.to) : '',
          // Prioridad link → WhatsApp → email (la misma del botón Postular).
          applyChannel: job.apply.url
            ? 'url'
            : job.apply.whatsapp
              ? 'whatsapp'
              : job.apply.email
                ? 'email'
                : '',
          applyUrl: job.apply.url ?? '',
          applyWhatsapp: job.apply.whatsapp ?? '',
          applyEmail: job.apply.email ?? '',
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
    setFieldErrors({});

    // Validación por campo: cada error marca SU sección en rojo además
    // del mensaje (patrón de los forms del proyecto resu: aria-invalid +
    // mensaje con role="alert" debajo del campo).
    const errors: Partial<Record<FieldErrorKey, string>> = {};

    if (form.technology.length === 0) {
      errors.technology = 'Agregá al menos una tecnología';
    }

    const salaryFrom = form.salaryFrom.trim();
    const salaryTo = form.salaryTo.trim();

    // El detalle muestra un único botón "Postular": sin la vía elegida
    // (ni su dato) la publicación quedaría sin salida para el candidato.
    if (!form.applyChannel) {
      errors.apply = 'Elegí una vía de postulación: link, WhatsApp o email';
    } else {
      const channelValue = {
        url: form.applyUrl,
        whatsapp: form.applyWhatsapp,
        email: form.applyEmail,
      }[form.applyChannel];
      if (!channelValue.trim()) {
        errors.apply = 'Completá el dato de la vía de postulación elegida';
      }
    }

    if (salaryTo && !salaryFrom) {
      errors.salaryFrom = 'Completá el salario mínimo (desde)';
    }
    if (salaryFrom && salaryTo && Number(salaryTo) < Number(salaryFrom)) {
      errors.salaryTo = 'El salario máximo debe ser mayor o igual al mínimo';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      // Foco al primer campo con error (el browser lo scrollea a la vista).
      const firstId = errors.technology
        ? 'job-technology'
        : errors.apply
          ? form.applyChannel
            ? `job-apply-${form.applyChannel}`
            : 'job-apply-channel-url'
          : errors.salaryFrom
            ? 'job-salary-from'
            : 'job-salary-to';
      document.getElementById(firstId)?.focus();
      return;
    }

    const input: JobFormInput = {
      title: form.title,
      company: form.company,
      companyUrl: form.companyUrl.trim(),
      location: form.location,
      // Solo se envía la vía elegida: el backend exige al menos una.
      apply: {
        url: form.applyChannel === 'url' ? form.applyUrl.trim() : '',
        whatsapp:
          form.applyChannel === 'whatsapp' ? form.applyWhatsapp.trim() : '',
        email: form.applyChannel === 'email' ? form.applyEmail.trim() : '',
      },
      salary: salaryFrom
        ? {
            currency: form.salaryCurrency,
            from: Number(salaryFrom),
            to: salaryTo ? Number(salaryTo) : null,
          }
        : null,
      data: {
        technology: form.technology,
        mode: form.modality,
        level: form.level,
        employmentType: form.employmentType,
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
            <label htmlFor="job-company-url" className={styles.label}>
              Sitio web de la empresa (opcional)
            </label>
            <input
              id="job-company-url"
              name="companyUrl"
              type="url"
              className={styles.input}
              placeholder="https://www.acme.com"
              value={form.companyUrl}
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
              rows={4}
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
              invalid={Boolean(fieldErrors.technology)}
              onChange={(technology) =>
                setForm((prev) => ({ ...prev, technology }))
              }
            />
            {fieldErrors.technology && (
              <p className={styles.error} role="alert">
                {fieldErrors.technology}
              </p>
            )}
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

          <div className={styles.formGroup}>
            <label htmlFor="job-employment-type" className={styles.label}>
              Tipo de contrato
            </label>
            <FilterSelect
              id="job-employment-type"
              block
              value={form.employmentType}
              options={EMPLOYMENT_OPTIONS}
              placeholder="Tipo de contrato"
              onChange={(employmentType) =>
                setForm((prev) => ({ ...prev, employmentType }))
              }
            />
          </div>

          <div className={styles.formGroup}>
            <span className={styles.label}>Salario (opcional)</span>
            <div className={styles.formRow}>
              <FilterSelect
                id="job-salary-currency"
                block
                value={form.salaryCurrency}
                options={SALARY_CURRENCIES}
                placeholder="Moneda"
                onChange={(salaryCurrency) =>
                  setForm((prev) => ({ ...prev, salaryCurrency }))
                }
              />
              <input
                id="job-salary-from"
                name="salaryFrom"
                type="number"
                min={0}
                className={styles.input}
                placeholder="Desde"
                aria-invalid={fieldErrors.salaryFrom ? true : undefined}
                aria-describedby={
                  fieldErrors.salaryFrom ? 'job-salary-from-error' : undefined
                }
                value={form.salaryFrom}
                onChange={handleChange}
              />
              <input
                id="job-salary-to"
                name="salaryTo"
                type="number"
                min={0}
                className={styles.input}
                placeholder="Hasta (opcional)"
                aria-invalid={fieldErrors.salaryTo ? true : undefined}
                aria-describedby={
                  fieldErrors.salaryTo ? 'job-salary-to-error' : undefined
                }
                value={form.salaryTo}
                onChange={handleChange}
              />
            </div>
            {fieldErrors.salaryFrom && (
              <p
                id="job-salary-from-error"
                className={styles.error}
                role="alert"
              >
                {fieldErrors.salaryFrom}
              </p>
            )}
            {fieldErrors.salaryTo && (
              <p id="job-salary-to-error" className={styles.error} role="alert">
                {fieldErrors.salaryTo}
              </p>
            )}
          </div>

          <fieldset className={styles.channelFieldset}>
            <legend className={styles.groupTitle}>
              Cómo postular{' '}
              <span className={styles.groupHint}>elegí una vía</span>
            </legend>

            <div className={styles.channelBody}>
              <div className={styles.channelGroup}>
                {APPLY_CHANNELS.map(({ value, label }) => (
                  <label
                    key={value}
                    className={`${styles.channelOption}${
                      form.applyChannel === value
                        ? ` ${styles.channelOptionSelected}`
                        : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="applyChannel"
                      value={value}
                      id={`job-apply-channel-${value}`}
                      checked={form.applyChannel === value}
                      onChange={() =>
                        setForm((prev) => ({ ...prev, applyChannel: value }))
                      }
                      className={styles.channelInput}
                    />
                    {label}
                  </label>
                ))}
              </div>

              {/* Un solo input: el de la vía elegida. */}
              {form.applyChannel === 'url' && (
                <input
                  id="job-apply-url"
                  name="applyUrl"
                  type="url"
                  aria-label="Link de la publicación"
                  aria-invalid={fieldErrors.apply ? true : undefined}
                  aria-describedby={
                    fieldErrors.apply ? 'job-apply-error' : undefined
                  }
                  className={styles.input}
                  placeholder="https://www.linkedin.com/jobs/view/…"
                  value={form.applyUrl}
                  onChange={handleChange}
                />
              )}

              {form.applyChannel === 'whatsapp' && (
                <input
                  id="job-apply-whatsapp"
                  name="applyWhatsapp"
                  type="tel"
                  aria-label="WhatsApp"
                  aria-invalid={fieldErrors.apply ? true : undefined}
                  aria-describedby={
                    fieldErrors.apply ? 'job-apply-error' : undefined
                  }
                  className={styles.input}
                  placeholder="+54 9 11 5555-5555"
                  value={form.applyWhatsapp}
                  onChange={handleChange}
                />
              )}

              {form.applyChannel === 'email' && (
                <input
                  id="job-apply-email"
                  name="applyEmail"
                  type="email"
                  aria-label="Email"
                  aria-invalid={fieldErrors.apply ? true : undefined}
                  aria-describedby={
                    fieldErrors.apply ? 'job-apply-error' : undefined
                  }
                  className={styles.input}
                  placeholder="rrhh@empresa.com"
                  value={form.applyEmail}
                  onChange={handleChange}
                />
              )}

              {fieldErrors.apply && (
                <p id="job-apply-error" className={styles.error} role="alert">
                  {fieldErrors.apply}
                </p>
              )}
            </div>
          </fieldset>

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
            className={`btn btn-ghost ${styles.cancelButton}`}
          >
            Cancelar
          </Link>
        </p>
      </div>
    </div>
  );
}
