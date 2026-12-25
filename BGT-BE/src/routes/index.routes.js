import { Router } from 'express';
import { sendSuccess } from '../utils/api-response.js';

const apiRouter = Router();
apiRouter.get('/health', (_request, response) => sendSuccess(response, { status: 'ok' }, 'Service healthy.'));

export default apiRouter;
