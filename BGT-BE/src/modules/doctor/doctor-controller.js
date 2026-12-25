import { sendSuccess } from '../../utils/api-response.js';
import { getPatientReport, listPatients } from './doctor-service.js';

export async function patients(request, response) {
  return sendSuccess(response, { patients: await listPatients(request.user.id) });
}

export function patientReportController(reportType) {
  return async (request, response) => {
    const report = await getPatientReport(
      request.user.id,
      request.validated.params.patientId,
      reportType,
      request.validated.query.date,
    );
    return sendSuccess(response, { report });
  };
}
