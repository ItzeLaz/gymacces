import { Router } from 'express';
import * as privacyNoticeController from '../controllers/privacyNotice.controller.js';
import { authenticateAllowingPendingNotice } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { validate } from '../middlewares/validate.js';
import { STAFF_ROLES } from '../utils/roles.js';
import { acceptNoticeRules } from '../validators/consents.validator.js';

// El aviso vigente es público: se consulta sin iniciar sesión (FR-001)
export const privacyNoticeRouter = Router();

privacyNoticeRouter.get('/', privacyNoticeController.getCurrent);

// El personal con el aviso pendiente debe poder aceptarlo: no usa el bloqueo (US5)
privacyNoticeRouter.post(
  '/acceptance',
  authenticateAllowingPendingNotice,
  authorize(...STAFF_ROLES),
  acceptNoticeRules,
  validate,
  privacyNoticeController.accept,
);
