import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { ROLES } from '../utils/roles.js';

// Montado en /reports; solo el administrador consulta y exporta reportes (feature 005, FR-001)
export const reportsRouter = Router();

reportsRouter.use(authenticate, authorize(ROLES.ADMIN));
