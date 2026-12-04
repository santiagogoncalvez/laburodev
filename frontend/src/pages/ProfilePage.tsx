import { Briefcase, Check, User } from 'lucide-react';
import { useState } from 'react';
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
  const [roleNotice, setRoleNotice] = useState<string | null>(null);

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

  const numberOfFavorites = useFavoritesStore(
    (state) => state.favorites.length,
  );
  const clearFavorites = useFavoritesStore((state) => state.clearFavorites);

  const handleLogout = async () => {
    await authClient.signOut();
    clearFavorites();
    // ProtectedRoute detecta la sesión borrada y redirige a /login.
  };

  return (
    <div
      style={{
        maxWidth: '44rem',
        margin: '0 auto',
        padding: 'var(--space-5) var(--gutter)',
      }}
    >
      <title>Perfil · laburoDev</title>
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.avatar}>
            <User />
          </div>
          <h1 className={styles.name}>{user?.name ?? ''}</h1>
          <p className={styles.email}>{user?.email ?? ''}</p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Cuenta</h2>
          <div className={styles.infoGrid}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Nombre completo</span>
              <span className={styles.infoValue}>{user?.name ?? '—'}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Email</span>
              <span className={styles.infoValue}>{user?.email ?? '—'}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Favoritos</span>
              <span className={styles.infoValue}>{numberOfFavorites}</span>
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
