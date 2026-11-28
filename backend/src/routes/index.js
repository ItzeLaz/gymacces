import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { usersRouter } from './users.routes.js';
import { clientsRouter } from './clients.routes.js';
import { membershipTypesRouter } from './membershipTypes.routes.js';
import { clientMembershipsRouter, membershipsRouter } from './memberships.routes.js';
import { clientPaymentsRouter, debtsRouter, paymentsRouter } from './payments.routes.js';
import { facesRouter } from './faces.routes.js';
import { accessRouter } from './access.routes.js';
import { dashboardRouter } from './dashboard.routes.js';
import { reportsRouter } from './reports.routes.js';
import { classesRouter } from './classes.routes.js';
import { reservationsRouter } from './reservations.routes.js';
import { privacyNoticeRouter } from './privacyNotice.routes.js';
import { consentsRouter } from './consents.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (req, res) => {
  res.json({ data: { status: 'ok' } });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/privacy-notice', privacyNoticeRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/membership-types', membershipTypesRouter);
apiRouter.use('/memberships', membershipsRouter);
apiRouter.use('/payments', paymentsRouter);
apiRouter.use('/debts', debtsRouter);
apiRouter.use('/access', accessRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/reports', reportsRouter);
apiRouter.use('/classes', classesRouter);
apiRouter.use('/reservations', reservationsRouter);
// Las subrutas de un cliente van antes del router de clientes
apiRouter.use('/clients/:id/memberships', clientMembershipsRouter);
apiRouter.use('/clients/:id/payments', clientPaymentsRouter);
apiRouter.use('/clients/:id/face', facesRouter);
apiRouter.use('/clients/:id/consents', consentsRouter);
apiRouter.use('/clients', clientsRouter);
