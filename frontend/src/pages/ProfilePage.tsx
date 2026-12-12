import { Briefcase, Check, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { authClient, useSession } from '@/lib/auth-client';
import { useFavoritesStore } from '@/store/favoritesStore';
import { getUserRole, type UserRole } from '@/types/api';
import styles from './ProfilePage.module.css';

export default function Profile() {
  // ProtectedRoute solo deja renderizar con sesión cargada.
  const { data } = useSession();
  const user = data?.user;
  const currentRole = getUserRole(user);
  const [switching, setSwitching] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  // Llegada desde /jobs/new u otra ruta con rol requerido: explica por qué
  // (state solo existe en ese redirect; un refresh no lo repite).
  const location = useLocation();
  const [roleNotice, setRoleNotice] = useState<string | null>(() =>
    (location.state as { roleRequired?: boolean } | null)?.roleRequired
      ? 'Para publicar o administrar empleos necesitás el rol Reclutador. Activalo acá abajo.'
      : null,
  );
  // El aviso se lee una sola vez: se limpia el state del history para que un
  // refresh no lo repita (sin cambiar la URL ni disparar navegación).
  useEffect(() => {
    if (location.state) {
      window.history.replaceState({ ...window.history.state, usr: null }, '');
    }
  }, [location.state]);

  const handleRoleChange = async (role: UserRole) => {
    // Mismo rol o cambio en curso: no hace nada.
    if (role === currentRole || switching) return;
    setSwitching(true);
    setRoleError(null);
    setRoleNotice(null);
    // name viaja con su valor actual: el cliente tipado exige un campo
    // conocido y el servidor acepta `role` como additionalField. El rol es
    // simétrico: sirve para subir y para bajar.
    const payload = { name: user?.name, role };
    const { error } = await authClient.updateUser(payload);
    setSwitching(false);
    if (error) {
      setRoleError('No se pudo actualizar el rol. Intentá de nuevo.');
      return;
    }
    // Refresca la sesión para que el menú (rol y "Publicar empleo") cambie ya mismo.
    await authClient.getSession();
    if (currentRole === 'recruiter' && role === 'candidate') {
      setRoleNotice(
        'Tus empleos publicados quedan guardados; volvé a Reclutador para administrarlos.',
      );
    }
  };

  const clearFavorites = useFavoritesStore((state) => state.clearFavorites);

  const handleLogout = async () => {
    await authClient.signOut();
    clearFavorites();
    // ProtectedRoute detecta la sesión borrada y redirige a /login.
  };

  return (
    <div className={styles.wrapper}>
      <title>Perfil · laburoDev</title>
      <div className={styles.container}>
        <h1 className={styles.title}>Perfil</h1>
        <p className={styles.subtitle}>Gestioná tu cuenta y tu rol</p>
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Cuenta</h2>
          <div className={styles.infoGrid}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Nombre completo</span>
              <span className={styles.infoValue}>
                {user?.name ?? 'Sin nombre'}
              </span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Email</span>
              <span className={styles.infoValue}>
                {user?.email ?? 'Sin email'}
              </span>
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Rol</h2>
          {/* Selector simétrico candidato ↔ reclutador (mismo patrón de
              tarjetas que el registro): valores internos candidate/recruiter,
              etiquetas en español. El h2 "Rol" de arriba ya etiqueta el grupo. */}
          <div className={styles.roleSelector}>
            <button
              type="button"
              className={`${styles.roleOption} ${
                currentRole === 'candidate' ? styles.roleOptionActive : ''
              }`}
              aria-pressed={currentRole === 'candidate'}
              disabled={switching}
              onClick={() => handleRoleChange('candidate')}
            >
              <User size={18} aria-hidden="true" />
              <span className={styles.roleOptionLabel}>
                Candidato
                {currentRole === 'candidate' && (
                  <Check size={14} aria-hidden="true" />
                )}
              </span>
            </button>
            <button
              type="button"
              className={`${styles.roleOption} ${
                currentRole === 'recruiter' ? styles.roleOptionActive : ''
              }`}
              aria-pressed={currentRole === 'recruiter'}
              disabled={switching}
              onClick={() => handleRoleChange('recruiter')}
            >
              <Briefcase size={18} aria-hidden="true" />
              <span className={styles.roleOptionLabel}>
                Reclutador
                {currentRole === 'recruiter' && (
                  <Check size={14} aria-hidden="true" />
                )}
              </span>
            </button>
          </div>
          {roleNotice && (
            <p className={styles.roleNotice} role="status">
              {roleNotice}
            </p>
          )}
          {roleError && (
            <p className={styles.roleError} role="alert">
              {roleError}
            </p>
          )}
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.logoutButton}
            onClick={handleLogout}
          >
            Cerrar Sesión
          </button>
        </div>
      </div>
    </div>
  );
}
