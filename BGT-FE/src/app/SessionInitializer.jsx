import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { sessionRestored } from '../features/auth/authSlice.js';
import { useSession } from '../features/auth/hooks/useSession.js';

export function SessionInitializer() {
  const dispatch = useDispatch();
  const session = useSession();

  useEffect(() => {
    if (session.isPending) return;
    dispatch(sessionRestored(session.data?.user ?? null));
  }, [dispatch, session.data?.user, session.isPending]);

  return null;
}
