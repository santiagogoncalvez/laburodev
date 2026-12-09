import { NavLink } from 'react-router';
import { useSession } from '@/lib/auth-client';
import { getUserRole } from '@/types/api';
import { Link } from './Link';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

export function Header() {
  const { data, isPending } = useSession();

  // T-006 + header: Publicaciones y "Publicar empleo" solo para recruiter (con
  // la sesión pendiente no se muestran, evita el flash). El header es chrome:
  // una sola acción por estado, ghost y en la esquina derecha — invitado:
  // Iniciar sesión; recruiter: Publicar empleo; candidato: ninguna. El
  // sólido naranja lo tiene siempre la página, nunca el header.
  const isRecruiter = !isPending && getUserRole(data?.user) === 'recruiter';

  return (
    <header>
      <div className="header-inner">
        <div className="header-left">
          <Link href="/" className="brand">
            laburoDev
          </Link>

          <nav>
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
            <NavLink
              className={({ isActive }) => (isActive ? 'nav-link-active' : '')}
              to="/favorites"
            >
              Favoritos
            </NavLink>
          </nav>
        </div>

        <div className="header-actions">
          <ThemeToggle />
          <UserMenu />
          {isRecruiter && (
            <Link href="/jobs/new" className="btn btn-sm btn-ghost">
              Publicar empleo
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
