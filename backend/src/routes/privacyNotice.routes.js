import { Router } from 'express';
import * as privacyNoticeController from '../controllers/privacyNotice.controller.js';

// El aviso vigente es público: se consulta sin iniciar sesión (FR-001)
export const privacyNoticeRouter = Router();

privacyNoticeRouter.get('/', privacyNoticeController.getCurrent);
