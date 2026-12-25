import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { ROLES } from '../../constants/roles.constants.js';
import { create, getOne, list, remove, update } from './readings-controller.js';
import { createReadingBody, listReadingsQuery, readingIdParams, updateReadingBody } from './readings-validator.js';

const readingsRouter = Router();
readingsRouter.use(authenticate, requireRole(ROLES.PATIENT));
readingsRouter.get('/', validateRequest({ query: listReadingsQuery }), asyncHandler(list));
readingsRouter.post('/', validateRequest({ body: createReadingBody }), asyncHandler(create));
readingsRouter.get('/:id', validateRequest({ params: readingIdParams }), asyncHandler(getOne));
readingsRouter.patch('/:id', validateRequest({ params: readingIdParams, body: updateReadingBody }), asyncHandler(update));
readingsRouter.delete('/:id', validateRequest({ params: readingIdParams }), asyncHandler(remove));

export default readingsRouter;
