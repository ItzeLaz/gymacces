import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticateAllowingPendingNotice } from '../middlewares/authenticate.js';
import { validate } from '../middlewares/validate.js';
import { loginRules } from '../validators/auth.validator.js';

export const authRouter = Router();

authRouter.post('/login', loginRules, validate, authController.login);
// El personal con el aviso pendiente puede consultar su sesión (feature 006)
authRouter.get('/me', authenticateAllowingPendingNotice, authController.me);
