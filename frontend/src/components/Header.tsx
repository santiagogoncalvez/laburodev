import { NavLink } from 'react-router';
import { useSession } from '@/lib/auth-client';
import { getUserRole } from '@/types/api';
import { Link } from './Link';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

export function Header() {
  const { data, isPending } = useSession();

  // T-006: Publicaciones solo para recruiter; con la sesión pendiente no se
  // muestra (evita el flash de link que luego desaparece).
  const showMyJobs = !isPending && getUserRole(data?.user) === 'recruiter';

  // CTA de publicación (opción C): sin sesión va ghost (funnel de recruiter,
  // el sólido es "Iniciar sesión"), para recruiter va sólido y para
  // candidato no se muestra (el rol se elige desde el perfil).
  const showPublish = !isPending && (!data || showMyJobs);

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
            {showMyJobs && (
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
          {showPublish && (
            <Link
              href="/jobs/new"
              className={`btn btn-sm ${data ? 'btn-primary' : 'btn-ghost'}`}
            >
              Publicar empleo
            </Link>
          )}
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
