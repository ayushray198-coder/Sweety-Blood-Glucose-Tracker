import { useReadings } from '../../readings/hooks/useReadings.js';
import { useReport } from '../../reports/hooks/useReports.js';

export function useDashboardData(userId, selectedDate) {
  const dailyReport = useReport(userId, 'daily', selectedDate);
  const recentReadings = useReadings(userId, { page: 1, limit: 5 });
  return { dailyReport, recentReadings };
}
