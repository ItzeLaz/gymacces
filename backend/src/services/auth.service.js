import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as userModel from '../models/user.model.js';
import { isNoticePending } from '../utils/roles.js';
import { invalidCredentials } from '../utils/AppError.js';
import { isForbiddenProductionPassword } from '../utils/passwords.js';

// Hash válido para comparar cuando el correo no existe y no revelar por tiempo de respuesta
const DUMMY_HASH = bcrypt.hashSync('contrasena-inexistente-0', 10);

// production es inyectable solo para las pruebas (feature 007, FR-007). En producción Admin1234
// se rechaza con el mismo error que una contraseña equivocada, después de comparar igual que
// siempre, para no revelar por el mensaje ni por el tiempo que la cuenta la tiene.
export async function login(correo, password, { production = env.isProduction } = {}) {
  const user = await userModel.findByEmail(correo);
  const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  const forbidden = production && isForbiddenProductionPassword(password);

  if (!user || !valid || forbidden) {
    throw invalidCredentials();
  }
  if (user.estado !== 'activo') {
    throw invalidCredentials('Tu cuenta está desactivada. Contacta al administrador.');
  }

  const token = jwt.sign({ sub: String(user.id_usuario), rol: user.rol }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });

  // aviso_pendiente indica al frontend si debe mostrar la pantalla de aceptación (feature 006)
  const { password: _password, aviso_aceptado: _avisoAceptado, ...publicUser } = user;
  return { token, expiresIn: env.jwtExpiresIn, user: { ...publicUser, aviso_pendiente: isNoticePending(user) } };
}
