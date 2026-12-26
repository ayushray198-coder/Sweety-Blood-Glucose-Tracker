import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.config.js';
import { verifyRequestOrigin } from './middleware/csrf.middleware.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/not-found.middleware.js';
import authRouter from './modules/auth/auth-routes.js';
import usersRouter from './modules/users/users-routes.js';
import readingsRouter from './modules/readings/readings-routes.js';
import reportsRouter from './modules/reports/reports-routes.js';
import doctorRouter from './modules/doctor/doctor-routes.js';
import patientDoctorRouter from './modules/doctor/patient-doctor-routes.js';
import aiAssistantRouter from './modules/ai-assistant/ai-assistant-routes.js';
import apiRouter from './routes/index.routes.js';

const app = express();
const frontendDirectory = fileURLToPath(new URL('../../BGT-FE/dist/', import.meta.url));

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] }));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev', {
  skip: (request) => request.path === '/health' || request.path === '/api/health',
}));

const healthHandler = (_request, response) => response.status(200).json({
  success: true,
  message: 'Service healthy.',
  data: { status: 'ok', service: 'sweety-api' },
});

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.use('/api', verifyRequestOrigin);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/readings', readingsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/doctor', doctorRouter);
app.use('/api/patient', patientDoctorRouter);
app.use('/api/ai', aiAssistantRouter);
app.use('/api', apiRouter);
app.use('/api', notFoundMiddleware);

if (existsSync(frontendDirectory)) {
  app.use(express.static(frontendDirectory, { index: false, maxAge: '1h' }));
  app.get(/.*/, (_request, response) => response.sendFile(path.join(frontendDirectory, 'index.html')));
} else {
  app.get('/', (_request, response) => response.json({ name: 'Sweety Blood Glucose Tracker API' }));
  app.use(notFoundMiddleware);
}

app.use(errorMiddleware);

export default app;
