import { sendSuccess } from '../../utils/api-response.js';
import { getReport } from './reports-service.js';

export function reportController(reportType) {
  return async (request, response) => {
    const report = await getReport(request.user.id, reportType, request.validated.query.date);
    return sendSuccess(response, { report });
  };
}
