import { Router } from 'express';

const healthRouter = Router();

healthRouter.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok', service: 'sweety-api' });
});

export default healthRouter;
