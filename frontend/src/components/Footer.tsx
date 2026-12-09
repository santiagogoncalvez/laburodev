import { useSession } from '@/lib/auth-client';
import { Link } from './Link';

export function Footer() {
  const { data, isPending } = useSession();
  const year = new Date().getFullYear();
  return (
    <footer>
      <div className="footer-inner">
        <small>&copy; {year} laburoDev. Todos los derechos reservados.</small>
        {/* Puertas de cuenta para invitados: el registro también es accesible
            desde login y desde el estado vacío de favoritos. */}
        {!isPending && !data && (
          <nav className="footer-links" aria-label="Cuenta">
            <Link href="/login">Iniciar sesión</Link>
            <Link href="/register">Registrarse</Link>
          </nav>
        )}
      </div>
    </footer>
  );
}
