import { Router } from 'express';
import * as consentsController from '../controllers/consents.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { validate } from '../middlewares/validate.js';
import { ROLES } from '../utils/roles.js';
import { grantBiometricRules, historyRules, revokeBiometricRules } from '../validators/consents.validator.js';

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

// Solo el administrador revoca: borra de forma permanente la información facial (FR-013)
consentsRouter.post(
  '/biometric/revocation',
  authorize(ROLES.ADMIN),
  revokeBiometricRules,
  validate,
  consentsController.revokeBiometric,
);

// Historial completo, solo para el administrador (US6-2)
consentsRouter.get('/', authorize(ROLES.ADMIN), historyRules, validate, consentsController.history);
