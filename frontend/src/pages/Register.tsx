import { Briefcase, Check, Eye, EyeOff, User } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { authClient, useSession } from '@/lib/auth-client';
import { safeRedirect } from '@/lib/safeRedirect';
import type { UserRole } from '@/types/api';
import styles from './Auth.module.css';

// Códigos de Better Auth → mensajes en español
const ERROR_MESSAGES: Record<string, string> = {
  // Better Auth usa el código largo; se deja el corto por compatibilidad.
  USER_ALREADY_EXISTS: 'Ya existe una cuenta con ese email',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya existe una cuenta con ese email',
  INVALID_EMAIL: 'Email inválido',
  WEAK_PASSWORD: 'La contraseña debe tener al menos 8 caracteres',
};

export default function Register() {
  const emailId = useId();
  const passwordId = useId();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: session, isPending, refetch } = useSession();
  const [error, setError] = useState<string | null>(null);
  // Errores por campo (patrón de JobFormPage): aria-invalid + mensaje en
  // rojo debajo del campo, todo en español. El form es noValidate, sin
  // burbujas nativas del navegador.
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Registro con selección de rol en dos tarjetas: candidate viene
  // preseleccionado (como el default del checkbox anterior) y el rol
  // viaja en el payload; quien quiera publicar cambia a recruiter.
  const [selectedRole, setSelectedRole] = useState<UserRole>('candidate');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get(emailId) ?? '');
    const password = String(formData.get(passwordId) ?? '');

    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      errors.email = 'Ingresá tu email';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Ingresá un email válido';
    }
    if (!password) {
      errors.password = 'Ingresá tu contraseña';
    } else if (password.length < 8) {
      errors.password = 'La contraseña debe tener al menos 8 caracteres';
    }
    if (errors.email || errors.password) {
      setFieldErrors(errors);
      document.getElementById(errors.email ? emailId : passwordId)?.focus();
      return;
    }

    // Se arma el payload como variable: el cliente no conoce los
    // additionalFields del servidor y el literal directo daría error de TS.
    const payload = {
      // Better Auth exige un name en el alta: se deriva del email y el
      // usuario lo completa desde el perfil cuando quiera.
      name: email.split('@')[0],
      email,
      password,
      role: selectedRole,
    };

    setSubmitting(true);
    const { error: signUpError } = await authClient.signUp.email(payload);
    setSubmitting(false);

    if (signUpError) {
      const code = signUpError.code ?? '';
      setError(ERROR_MESSAGES[code] ?? 'No se pudo crear la cuenta');
      return;
    }

    // Confirma la sesión ANTES de navegar: si se navega antes, ProtectedRoute
    // todavía ve "sin sesión" y rebota de vuelta al login (bug del redirect).
    await refetch();
    // Vuelve a la página que pidió el registro (?redirect=, ej: /jobs/new);
    // sin redirect válido, /search como hasta ahora.
    navigate(safeRedirect(searchParams.get('redirect')));
  };

  // Con sesión abierta el registro no tiene sentido: al destino o /search.
  if (!isPending && session) {
    return <Navigate to={safeRedirect(searchParams.get('redirect'))} replace />;
  }

  return (
    <div className={styles.container}>
      <title>Crear cuenta · laburoDev</title>
      <div className={styles.card}>
        <h1 className={styles.title}>Crear Cuenta</h1>
        <p className={styles.subtitle}>
          Regístrate para aplicar a ofertas de trabajo
        </p>

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          {/* Rol deliberado con dos tarjetas (antes, un checkbox fácil de
              pasar por alto): Candidato a la izquierda (más frecuente) y
              Reclutador a la derecha; mismo formulario, cambia solo el
              role del payload. */}
          <div className={styles.roleGroup}>
            <button
              type="button"
              className={`${styles.roleCard} ${
                selectedRole === 'candidate' ? styles.roleCardSelected : ''
              }`}
              aria-pressed={selectedRole === 'candidate'}
              onClick={() => setSelectedRole('candidate')}
            >
              <User size={20} aria-hidden="true" />
              <span className={styles.roleCardTitle}>
                Candidato
                {selectedRole === 'candidate' && (
                  <Check size={16} aria-hidden="true" />
                )}
              </span>
              <span className={styles.roleCardHint}>
                Buscá empleos y guardá favoritos
              </span>
            </button>
            <button
              type="button"
              className={`${styles.roleCard} ${
                selectedRole === 'recruiter' ? styles.roleCardSelected : ''
              }`}
              aria-pressed={selectedRole === 'recruiter'}
              onClick={() => setSelectedRole('recruiter')}
            >
              <Briefcase size={20} aria-hidden="true" />
              <span className={styles.roleCardTitle}>
                Reclutador
                {selectedRole === 'recruiter' && (
                  <Check size={16} aria-hidden="true" />
                )}
              </span>
              <span className={styles.roleCardHint}>
                Publicá y administrá tus empleos
              </span>
            </button>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor={emailId} className={styles.label}>
              Email
            </label>
            <input
              id={emailId}
              type="email"
              name={emailId}
              className={styles.input}
              placeholder="tu@email.com"
              required
              aria-invalid={fieldErrors.email ? true : undefined}
              aria-describedby={
                fieldErrors.email ? `${emailId}-error` : undefined
              }
            />
            {fieldErrors.email && (
              <p id={`${emailId}-error`} className={styles.error} role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor={passwordId} className={styles.label}>
              Contraseña
            </label>
            <div className={styles.passwordWrapper}>
              <input
                id={passwordId}
                name={passwordId}
                type={showPassword ? 'text' : 'password'}
                className={styles.input}
                placeholder="••••••••"
                minLength={8}
                required
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby={
                  fieldErrors.password ? `${passwordId}-error` : undefined
                }
              />
              <button
                type="button"
                className={styles.togglePassword}
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p
                id={`${passwordId}-error`}
                className={styles.error}
                role="alert"
              >
                {fieldErrors.password}
              </p>
            )}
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
            {submitting ? 'Creando…' : 'Crear Cuenta'}
          </button>
        </form>

        <p className={styles.footer}>
          ¿Ya tienes cuenta?{' '}
          <a href="/login" className={styles.link}>
            Inicia sesión aquí
          </a>
        </p>
      </div>
    </div>
  );
}
