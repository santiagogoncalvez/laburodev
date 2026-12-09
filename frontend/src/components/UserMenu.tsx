import { User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useCloseOnScroll } from '@/hooks/useCloseOnScroll';
import { authClient, useSession } from '@/lib/auth-client';
import { useFavoritesStore } from '@/store/favoritesStore';
import { getUserRole } from '@/types/api';
import { Link } from './Link';

export function UserMenu() {
  const { data: session, isPending } = useSession();
  const clearFavorites = useFavoritesStore((state) => state.clearFavorites);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const isRecruiter = session
    ? getUserRole(session.user) === 'recruiter'
    : false;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // Un panel abierto que se queda flotando sobre el header al scrollear
  // se cierra (mismo criterio que FilterSelect).
  useCloseOnScroll(open, () => setOpen(false), panelRef);

  // Sin sesión definida aún: no mostramos el botón (evita el parpadeo).
  if (isPending) return null;

  // Sin sesión confirmada: acceso a login a la derecha, ghost (el header
  // nunca lleva sólidos: la acción sólida es de cada pantalla).
  if (!session) {
    return (
      <Link href="/login" className="btn btn-ghost btn-sm">
        Iniciar sesión
      </Link>
    );
  }

  const handleLogout = async () => {
    setOpen(false);
    await authClient.signOut();
    clearFavorites();
  };

  const handleAccount = () => {
    setOpen(false);
    navigate('/profile');
  };

  const handlePublish = () => {
    setOpen(false);
    navigate('/jobs/new');
  };

  return (
    <div className="user-menu">
      <button
        type="button"
        className="theme-toggle"
        aria-label="Menú de cuenta"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <User size={18} />
      </button>

      {open && (
        <>
          <div
            className="user-menu-backdrop"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="user-menu-panel" role="menu" ref={panelRef}>
            <span className="user-menu-name">{session.user.name}</span>
            <span className="user-menu-role">
              {isRecruiter ? 'Reclutador' : 'Candidato'}
            </span>
            {isRecruiter && (
              <button type="button" role="menuitem" onClick={handlePublish}>
                Publicar empleo
              </button>
            )}
            <button type="button" role="menuitem" onClick={handleAccount}>
              Cuenta
            </button>
            <button type="button" role="menuitem" onClick={handleLogout}>
              Cerrar sesión
            </button>
          </div>
        </>
      )}
    </div>
  );
}
