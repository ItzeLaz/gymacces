import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as userModel from '../models/user.model.js';
import { noticePending, unauthenticated } from '../utils/AppError.js';
import { isNoticePending } from '../utils/roles.js';

// Verifica el token y vuelve a leer el usuario en cada solicitud (research R-04). Con
// blockPendingNotice, el personal sin aceptación del aviso vigente recibe 403 PRIVACY_NOTICE_PENDING.
function buildAuthenticate({ blockPendingNotice }) {
  return async function authenticateRequest(req, res, next) {
    const header = req.get('Authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return next(unauthenticated());
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      return next(unauthenticated());
    }

    const user = await userModel.findById(Number(payload.sub));
    if (!user || user.estado !== 'activo') {
      return next(unauthenticated());
    }

    const pendiente = isNoticePending(user);
    if (blockPendingNotice && pendiente) {
      return next(noticePending());
    }

    req.user = {
      id_usuario: user.id_usuario,
      nombre: user.nombre,
      correo: user.correo,
      rol: user.rol,
      estado: user.estado,
      id_cliente: user.id_cliente,
      aviso_pendiente: pendiente,
    };
    return next();
  };
}

export const authenticate = buildAuthenticate({ blockPendingNotice: true });

// Solo para GET /auth/me y POST /privacy-notice/acceptance: el personal pendiente debe poder
// saber que tiene el aviso pendiente y aceptarlo (contracts/api.md)
export const authenticateAllowingPendingNotice = buildAuthenticate({ blockPendingNotice: false });
