import { Router } from 'express';
import { ROLES } from '../../constants/roles.constants.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { reportQuery } from '../reports/reports-validator.js';
import { patientIdParams } from './doctor-validator.js';
import { patientReportController, patients } from './doctor-controller.js';

const doctorRouter = Router();
doctorRouter.use(authenticate, requireRole(ROLES.DOCTOR));
doctorRouter.get('/patients', asyncHandler(patients));
for (const type of ['daily', 'mtd', 'monthly']) {
  doctorRouter.get(
    `/patients/:patientId/reports/${type}`,
    validateRequest({ params: patientIdParams, query: reportQuery }),
    asyncHandler(patientReportController(type)),
  );
}

export default doctorRouter;
