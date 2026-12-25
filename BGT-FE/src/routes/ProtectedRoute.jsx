import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { LoadingState } from '../components/feedback/LoadingState.jsx';

export function ProtectedRoute({ allowedRoles, children }) {
  const { status, user } = useSelector((state) => state.auth);
  const location = useLocation();
  if (status === 'loading') return <LoadingState label="Restoring your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'DOCTOR' ? '/doctor' : '/dashboard'} replace />;
  }
  return children;
}
