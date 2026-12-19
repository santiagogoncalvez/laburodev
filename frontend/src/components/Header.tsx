import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useSession } from '@/lib/auth-client';
import { getUserRole } from '@/types/api';
import { Link } from './Link';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

export function Header() {
  const { data, isPending } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // T-006 + header: Publicaciones y "Publicar empleo" solo para recruiter (con
  // la sesión pendiente no se muestran, evita el flash). El header es chrome:
  // una sola acción por estado, ghost y en la esquina derecha — invitado:
  // Iniciar sesión; recruiter: Publicar empleo; candidato: ninguna. El
  // sólido naranja lo tiene siempre la página, nunca el header.
  const isRecruiter = !isPending && getUserRole(data?.user) === 'recruiter';
  const isGuest = !isPending && !data?.user;
  // Candidato con sesión: su página principal es Mis postulaciones (el
  // espejo de Publicaciones del reclutador). Cada rol ve la suya.
  const isCandidate = !isPending && Boolean(data?.user) && !isRecruiter;

  // El panel móvil se cierra al navegar.
  // biome-ignore lint/correctness/useExhaustiveDependencies: se cierra al cambiar de ruta.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // y también con Escape (mismo criterio que el menú de cuenta).
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header>
      <div className="header-inner">
        <div className="header-left">
          <Link href="/" className="brand">
            laburoDev
          </Link>

          <nav
            id="site-nav"
            className={menuOpen ? 'site-nav is-open' : 'site-nav'}
          >
            <NavLink
              className={({ isActive }) => (isActive ? 'nav-link-active' : '')}
              to="/search"
            >
              Empleos
            </NavLink>
            {isRecruiter && (
              <NavLink
                className={({ isActive }) =>
                  isActive ? 'nav-link-active' : ''
                }
                to="/my-jobs"
              >
                Publicaciones
              </NavLink>
            )}
            {isCandidate && (
              <NavLink
                className={({ isActive }) =>
                  isActive ? 'nav-link-active' : ''
                }
                to="/my-applications"
              >
                Mis postulaciones
              </NavLink>
            )}
            <NavLink
              className={({ isActive }) => (isActive ? 'nav-link-active' : '')}
              to="/favorites"
            >
              Favoritos
            </NavLink>
            {/* Solo en el panel móvil (y solo mientras está abierto, para no
                duplicar el DOM de escritorio): en desktop viven en
                header-actions o en el menú de cuenta. */}
            {menuOpen && isRecruiter && (
              <Link href="/jobs/new" className="btn btn-sm btn-ghost nav-cta">
                Publicar empleo
              </Link>
            )}
            {menuOpen && isGuest && (
              <Link href="/login" className="nav-login">
                Iniciar sesión
              </Link>
            )}
          </nav>
        </div>

        <div className="header-actions">
          <ThemeToggle />
          <div className="header-user">
            <UserMenu />
          </div>
          {isRecruiter && (
            <Link
              href="/jobs/new"
              className="btn btn-sm btn-ghost header-publish"
            >
              Publicar empleo
            </Link>
          )}
          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X size={20} aria-hidden="true" />
            ) : (
              <Menu size={20} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
