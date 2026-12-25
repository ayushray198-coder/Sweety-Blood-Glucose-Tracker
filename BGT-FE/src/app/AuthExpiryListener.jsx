import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { queryClient } from './queryClient.js';
import { clearSession } from '../features/auth/authSlice.js';

export function AuthExpiryListener() {
  const dispatch = useDispatch();

  useEffect(() => {
    const expire = () => {
      dispatch(clearSession());
      queryClient.clear();
    };
    window.addEventListener('sweety:session-expired', expire);
    return () => window.removeEventListener('sweety:session-expired', expire);
  }, [dispatch]);

  return null;
}
