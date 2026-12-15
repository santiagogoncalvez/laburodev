import { Eye, EyeOff } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { authClient, useSession } from '@/lib/auth-client';
import { safeRedirect } from '@/lib/safeRedirect';
import styles from './Auth.module.css';

// Códigos de Better Auth → mensajes en español
const ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email o contraseña incorrectos',
  INVALID_EMAIL: 'Email inválido',
  WEAK_PASSWORD: 'La contraseña debe tener al menos 8 caracteres',
};

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: session, isPending, refetch } = useSession();
  const passwordId = useId();
  const emailId = useId();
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
    }
    if (errors.email || errors.password) {
      setFieldErrors(errors);
      document.getElementById(errors.email ? emailId : passwordId)?.focus();
      return;
    }

    setSubmitting(true);
    const { error: signInError } = await authClient.signIn.email({
      email,
      password,
    });
    setSubmitting(false);

    if (signInError) {
      const code = signInError.code ?? '';
      setError(ERROR_MESSAGES[code] ?? 'No se pudo iniciar sesión');
      return;
    }

    // Confirma la sesión ANTES de navegar: si se navega antes, ProtectedRoute
    // todavía ve "sin sesión" y rebota de vuelta al login (bug del redirect).
    await refetch();
    // Vuelve a la página que pidió el acceso (?redirect=, ej: /jobs/new);
    // sin redirect válido, /search como hasta ahora.
    navigate(safeRedirect(searchParams.get('redirect')));
  };

  // Con sesión abierta el login no tiene sentido: al destino pedido o /search.
  if (!isPending && session) {
    return <Navigate to={safeRedirect(searchParams.get('redirect'))} replace />;
  }

  return (
    <div className={styles.container}>
      <title>Iniciar sesión · laburoDev</title>
      <div className={styles.card}>
        <h1 className={styles.title}>Iniciar Sesión</h1>
        <p className={styles.subtitle}>
          Accede a tu cuenta para aplicar a ofertas
        </p>

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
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
            {submitting ? 'Entrando…' : 'Iniciar Sesión'}
          </button>
        </form>

        <p className={styles.footer}>
          ¿No tienes cuenta?{' '}
          <a href="/register" className={styles.link}>
            Regístrate aquí
          </a>
        </p>
      </div>
    </div>
  );
}
