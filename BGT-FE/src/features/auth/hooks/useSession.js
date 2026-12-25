import { useQuery } from '@tanstack/react-query';
import { getCurrentUser } from '../api/authApi.js';

export const sessionQueryKey = ['auth', 'session'];

export function useSession() {
  return useQuery({
    queryKey: sessionQueryKey,
    queryFn: getCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
}
