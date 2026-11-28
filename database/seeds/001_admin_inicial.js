import bcrypt from 'bcrypt';
import { checkProductionPassword } from '../scripts/lib/passwordPolicy.js';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

// Crea el primer administrador si todavía no existe ninguno (FR-016). En producción aplica además
// la regla fuerte de la feature 007; para crear el administrador de producción se recomienda
// npm run db:create-admin, que pide la contraseña sin guardarla.
export async function seed(
  connection,
  { production = process.env.NODE_ENV === 'production', env = process.env } = {},
) {
  const nombre = env.ADMIN_NOMBRE?.trim() || 'Administrador';
  const correo = env.ADMIN_CORREO?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;

  if (!correo || !password) {
    throw new Error('Define ADMIN_CORREO y ADMIN_PASSWORD en database/.env');
  }
  if (!PASSWORD_RULE.test(password)) {
    throw new Error(
      'ADMIN_PASSWORD debe tener entre 8 y 72 caracteres, al menos una letra y un número',
    );
  }
  if (production) {
    const problema = checkProductionPassword(password);
    if (problema) throw new Error(`ADMIN_PASSWORD: ${problema}`);
  }

  const [admins] = await connection.execute(
    "SELECT id_usuario FROM usuarios WHERE rol = 'administrador' LIMIT 1",
  );
  if (admins.length > 0) {
    return 'Ya existe un administrador; no se creó otro.';
  }

  const hash = await bcrypt.hash(password, 10);
  await connection.execute(
    "INSERT INTO usuarios (nombre, correo, password, rol) VALUES (?, ?, ?, 'administrador')",
    [nombre, correo, hash],
  );
  return `Administrador inicial creado: ${correo}`;
}
