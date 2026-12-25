import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { ROLES } from '../../constants/roles.constants.js';
import { reportController } from './reports-controller.js';
import { reportQuery } from './reports-validator.js';

const reportsRouter = Router();
reportsRouter.use(authenticate, requireRole(ROLES.PATIENT));
for (const type of ['daily', 'mtd', 'monthly']) {
  reportsRouter.get(`/${type}`, validateRequest({ query: reportQuery }), asyncHandler(reportController(type)));
}

export default reportsRouter;
