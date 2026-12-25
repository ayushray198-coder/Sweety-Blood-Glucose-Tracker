import { useQuery } from '@tanstack/react-query';
import { getReport } from '../api/reportsApi.js';

export const reportKey = (userId, type, date) => ['reports', userId, type, date];

export function useReport(userId, type, date) {
  return useQuery({
    queryKey: reportKey(userId, type, date),
    queryFn: () => getReport(type, date),
    enabled: Boolean(userId && date),
  });
}

