import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { LoadingState } from '../components/feedback/LoadingState.jsx';

export function GuestRoute({ children }) {
  const { status, user } = useSelector((state) => state.auth);
  if (status === 'loading') return <LoadingState label="Checking your session…" />;
  if (user) return <Navigate to={user.role === 'DOCTOR' ? '/doctor' : '/dashboard'} replace />;
  return children;
}
