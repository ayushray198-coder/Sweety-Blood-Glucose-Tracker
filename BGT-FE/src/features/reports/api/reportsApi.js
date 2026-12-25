import { apiClient } from '../../../services/apiClient.js';

export async function getReport(reportType, date) {
  const response = await apiClient.get(`/reports/${reportType}`, { params: { date } });
  return response.data.data.report;
}

