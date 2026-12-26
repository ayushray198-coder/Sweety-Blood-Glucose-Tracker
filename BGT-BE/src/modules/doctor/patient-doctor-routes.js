import { Router } from 'express';
import { ROLES } from '../../constants/roles.constants.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { myDoctors, issueInvitation, revokeDoctor } from './doctor-controller.js';
import { doctorIdParams } from './doctor-validator.js';

const patientDoctorRouter = Router();
patientDoctorRouter.use(authenticate, requireRole(ROLES.PATIENT));
patientDoctorRouter.get('/doctors', asyncHandler(myDoctors));
patientDoctorRouter.post('/doctors/invitations', asyncHandler(issueInvitation));
patientDoctorRouter.delete(
  '/doctors/:doctorId',
  validateRequest({ params: doctorIdParams }),
  asyncHandler(revokeDoctor),
);

export default patientDoctorRouter;
