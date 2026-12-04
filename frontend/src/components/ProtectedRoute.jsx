import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const ACCEPTANCE_PATH = '/privacy/accept';

// Solo mejora la experiencia: la autorización real la hace el backend
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="main-content">Cargando…</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // El personal no usa el sistema hasta aceptar el aviso vigente (feature 006, US5-1)
  if (user.aviso_pendiente && location.pathname !== ACCEPTANCE_PATH) {
    return <Navigate to={ACCEPTANCE_PATH} replace />;
  }

  if (roles && !roles.includes(user.rol)) {
    return (
      // Solo cambia el aspecto (mismo diseño que la página 404); la regla de permisos es la de arriba
      <div className="card not-found" role="alert">
        <p className="not-found-code" aria-hidden="true">
          403
        </p>
        <h1>Acceso restringido</h1>
        <p>No tienes permiso para ver esta página</p>
      </div>
    );
  }

  return children ?? <Outlet />;
}
