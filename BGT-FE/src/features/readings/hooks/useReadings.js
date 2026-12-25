import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createReading, deleteReading, listReadings, updateReading } from '../api/readingsApi.js';

export const readingKeys = {
  all: (userId) => ['readings', userId],
  list: (userId, filters) => ['readings', userId, filters],
};

export function useReadings(userId, filters = {}) {
  return useQuery({
    queryKey: readingKeys.list(userId, filters),
    queryFn: () => listReadings(filters),
    enabled: Boolean(userId),
  });
}

function invalidateReadingData(queryClient, userId) {
  queryClient.invalidateQueries({ queryKey: readingKeys.all(userId) });
  queryClient.invalidateQueries({ queryKey: ['reports', userId] });
  queryClient.invalidateQueries({ queryKey: ['dashboard', userId] });
}

export function useReadingMutations(userId) {
  const queryClient = useQueryClient();
  const onSuccess = () => invalidateReadingData(queryClient, userId);
  return {
    create: useMutation({ mutationFn: createReading, onSuccess }),
    update: useMutation({ mutationFn: updateReading, onSuccess }),
    remove: useMutation({ mutationFn: deleteReading, onSuccess }),
  };
}
