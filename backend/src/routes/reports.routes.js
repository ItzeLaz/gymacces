import { Router } from 'express';
import * as reportsController from '../controllers/reports.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { validate } from '../middlewares/validate.js';
import { ROLES } from '../utils/roles.js';
import {
  accessFiltersQuery,
  paymentMethodQuery,
  reportPagination,
  reportPeriodQuery,
} from '../validators/reports.validator.js';

// Montado en /reports; solo el administrador consulta y exporta reportes (feature 005, FR-001)
export const reportsRouter = Router();

reportsRouter.use(authenticate, authorize(ROLES.ADMIN));

reportsRouter.get(
  '/financial',
  reportPeriodQuery(),
  paymentMethodQuery(),
  reportPagination(),
  validate,
  reportsController.financial,
);

reportsRouter.get(
  '/access',
  reportPeriodQuery(),
  accessFiltersQuery(),
  reportPagination(),
  validate,
  reportsController.access,
);
