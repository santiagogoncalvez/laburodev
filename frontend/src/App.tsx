import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { FavoriteLoginModal } from '@/components/FavoriteLoginModal';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RouteFallback } from '@/components/RouteFallback';
import { ScrollToTop } from '@/components/ScrollToTop';
import { Toast } from '@/components/Toast';
import { useFavoritesSync } from '@/hooks/useFavoritesSync';

const HomePage = lazy(() => import('@/pages/Home'));
const SearchPage = lazy(() => import('@/pages/Search'));
const NotFoundPage = lazy(() => import('@/pages/404'));
const JobDetail = lazy(() => import('@/pages/Detail'));
const JobFormPage = lazy(() => import('@/pages/JobFormPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));

function App() {
  // Merge de favoritos (invitado → servidor) al haber sesión.
  useFavoritesSync();

  return (
    <>
      <ScrollToTop />
      <Header />
      <FavoriteLoginModal />
      <Toast />

      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/search" element={<SearchPage mode="all" />} />
          {/* T-006: favoritos siempre accesibles (sin sesión → CTA). */}
          <Route path="/favorites" element={<SearchPage mode="favorites" />} />
          {/* T-006: Publicaciones es solo recruiter (mismo patrón que /jobs/new). */}
          <Route
            path="/my-jobs"
            element={
              <ProtectedRoute redirectTo="/login" requiredRole="recruiter">
                <SearchPage mode="mine" />
              </ProtectedRoute>
            }
          />
          <Route path="/jobs/:jobId" element={<JobDetail />} />
          {/* Postulaciones del usuario: lista de empleos a los que se postuló. */}
          <Route
            path="/my-applications"
            element={
              <ProtectedRoute redirectTo="/login">
                <SearchPage mode="applications" />
              </ProtectedRoute>
            }
          />
          {/* CRUD por propietario (Etapa B) + rol recruiter (Etapa C). */}
          <Route
            path="/jobs/new"
            element={
              <ProtectedRoute redirectTo="/login" requiredRole="recruiter">
                <JobFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jobs/:jobId/edit"
            element={
              <ProtectedRoute redirectTo="/login" requiredRole="recruiter">
                <JobFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute redirectTo="/login">
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </Suspense>
      <Footer />
    </>
  );
}

export default App;
