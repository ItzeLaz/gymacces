import { Router } from 'express';
import * as consentsController from '../controllers/consents.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { validate } from '../middlewares/validate.js';
import { ROLES } from '../utils/roles.js';
import { grantBiometricRules } from '../validators/consents.validator.js';

// Montado en /clients/:id/consents (feature 006)
export const consentsRouter = Router({ mergeParams: true });

consentsRouter.use(authenticate);

consentsRouter.post(
  '/biometric',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST),
  grantBiometricRules,
  validate,
  consentsController.grantBiometric,
);
