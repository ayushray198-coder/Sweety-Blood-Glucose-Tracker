import { Router } from 'express';
import { ROLES } from '../../constants/roles.constants.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { invitationRedeemRateLimit } from '../../middleware/rate-limit.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { reportQuery } from '../reports/reports-validator.js';
import { invitationCodeBody, patientIdParams } from './doctor-validator.js';
import { patientReportController, patients, redeemPatientInvitation } from './doctor-controller.js';

const doctorRouter = Router();
doctorRouter.use(authenticate, requireRole(ROLES.DOCTOR));
doctorRouter.get('/patients', asyncHandler(patients));
doctorRouter.post(
  '/patients/invitations/redeem',
  invitationRedeemRateLimit,
  validateRequest({ body: invitationCodeBody }),
  asyncHandler(redeemPatientInvitation),
);
for (const type of ['daily', 'mtd', 'monthly']) {
  doctorRouter.get(
    `/patients/:patientId/reports/${type}`,
    validateRequest({ params: patientIdParams, query: reportQuery }),
    asyncHandler(patientReportController(type)),
  );
}

export default doctorRouter;
