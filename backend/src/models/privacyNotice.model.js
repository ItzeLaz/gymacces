import { pool } from '../config/db.js';

// Versiones del aviso de privacidad (feature 006, research R-03)

// Condición SQL de la versión vigente: la de mayor vigente_desde que ya empezó; "previa" tiene
// vigente_desde NULL y nunca cumple la condición. Se comparte con otras consultas (R-05).
export const CURRENT_VERSION_SQL = `(SELECT a.version FROM avisos_privacidad a
  WHERE a.vigente_desde <= NOW() ORDER BY a.vigente_desde DESC LIMIT 1)`;

export async function findCurrent(connection = pool) {
  const [rows] = await connection.execute(
    `SELECT version, vigente_desde, texto FROM avisos_privacidad
     WHERE vigente_desde <= NOW() ORDER BY vigente_desde DESC LIMIT 1`,
  );
  return rows[0] ?? null;
}

export async function findCurrentVersion(connection = pool) {
  const actual = await findCurrent(connection);
  return actual?.version ?? null;
}
