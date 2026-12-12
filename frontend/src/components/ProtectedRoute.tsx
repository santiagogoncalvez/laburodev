import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { RouteFallback } from '@/components/RouteFallback';
import { useSession } from '@/lib/auth-client';
import { getUserRole, type UserRole } from '@/types/api';

interface ProtectedRouteProps {
  children: ReactNode;
  redirectTo?: string;
  /** Etapa C: si se pide un rol y el usuario no lo tiene, vuelve a /profile
   *  (selector Candidato/Reclutador). Se llama requiredRole y no role para
   *  no chocar con el atributo ARIA. */
  requiredRole?: UserRole;
}

export function ProtectedRoute({
  children,
  redirectTo = '/login',
  requiredRole,
}: ProtectedRouteProps) {
  const { data, isPending } = useSession();
  const location = useLocation();

  // Cargando la sesión: no redirigimos todavía (evita el flash a /login).
  if (isPending) return <RouteFallback />;

  if (!data) {
    // Preserva el destino original: tras el login/registro se vuelve a la
    // página pedida (ej: /jobs/new). Se genera aquí desde pathname interno.
    const destino = `${redirectTo}?redirect=${encodeURIComponent(
      `${location.pathname}${location.search}`,
    )}`;
    return <Navigate to={destino} replace />;
  }

  // Hay sesión pero no el rol pedido → al perfil: ahí está el selector
  // Candidato/Reclutador (T-005) para activar el rol y poder publicar.
  // state avisa al Perfil por qué llegó (el usuario no debe adivinarlo).
  if (requiredRole && getUserRole(data.user) !== requiredRole) {
    return <Navigate to="/profile" replace state={{ roleRequired: true }} />;
  }

  return children;
}
