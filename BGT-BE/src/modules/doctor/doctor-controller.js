import { sendSuccess } from '../../utils/api-response.js';
import {
  addPatientWithInvitation,
  createPatientInvitation,
  getPatientReport,
  listMyDoctors,
  listPatients,
  removeDoctor,
} from './doctor-service.js';

export async function patients(request, response) {
  return sendSuccess(response, { patients: await listPatients(request.user.id) });
}

export async function redeemPatientInvitation(request, response) {
  const patient = await addPatientWithInvitation(request.user.id, request.validated.body.code);
  return sendSuccess(response, { patient }, 'Patient added to your assigned list.', 201);
}

export async function myDoctors(request, response) {
  return sendSuccess(response, { doctors: await listMyDoctors(request.user.id) });
}

export async function issueInvitation(request, response) {
  const invitation = await createPatientInvitation(request.user.id);
  return sendSuccess(response, { invitation }, 'Share this one-time code with your doctor.', 201);
}

export async function revokeDoctor(request, response) {
  const result = await removeDoctor(request.user.id, request.validated.params.doctorId);
  return sendSuccess(response, result, 'Doctor access revoked.');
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
