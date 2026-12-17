import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleHome } from '../config/navigation';

/**
 * Guards nested routes. Redirects unauthenticated users to /login and
 * prevents a signed-in user from opening a workspace that isn't theirs.
 */
export default function ProtectedRoute({ roles }) {
  const { isAuthenticated, role } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(role)) {
    return <Navigate to={roleHome[role] || '/login'} replace />;
  }

  return <Outlet />;
}
