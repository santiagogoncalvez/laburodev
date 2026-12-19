import { useLocation } from 'react-router';
import { AuthPageSkeleton } from './AuthPageSkeleton';
import { HomePageSkeleton } from './HomePageSkeleton';
import { JobDetailPageSkeleton } from './JobDetailPageSkeleton';
import { JobFormPageSkeleton } from './JobFormPageSkeleton';
import { PageSkeleton } from './PageSkeleton';
import { ProfileSkeleton } from './ProfileSkeleton';
import { SearchPageSkeleton } from './SearchPageSkeleton';

/**
 * Esqueleto de cada ruta: el de su propio contenido, nunca el de otra vista.
 * Las rutas que comparten componente comparten esqueleto (favoritos y
 * publicaciones son SearchPage; /jobs/new y /jobs/:id/edit son JobFormPage).
 */
export function RouteFallback() {
  const { pathname } = useLocation();

  if (pathname === '/') return <HomePageSkeleton />;
  if (
    pathname === '/search' ||
    pathname === '/favorites' ||
    pathname === '/my-jobs' ||
    pathname === '/my-applications'
  ) {
    return <SearchPageSkeleton />;
  }
  // Antes que /jobs/: antes que el detalle (el form no es un detalle).
  if (pathname === '/jobs/new' || /^\/jobs\/[^/]+\/edit$/.test(pathname)) {
    return <JobFormPageSkeleton />;
  }
  if (pathname.startsWith('/jobs/')) return <JobDetailPageSkeleton />;
  if (pathname === '/login' || pathname === '/register') {
    return <AuthPageSkeleton />;
  }
  if (pathname === '/profile') return <ProfileSkeleton />;
  return <PageSkeleton />;
}
