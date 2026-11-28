import { pool } from '../config/db.js';
import { CURRENT_VERSION_SQL } from './privacyNotice.model.js';

// Consentimientos de clientes y del personal (feature 006, data-model 2).
// Ninguna consulta lee datos biométricos ni contraseñas (FR-020).

const COLUMNS = `c.id_consentimiento, c.id_cliente, c.id_usuario, c.tipo, c.version, c.estado, c.aceptado_en,
  c.registrado_por, c.reemplazado_en, c.revocado_en, c.revocado_por, c.motivo_revocacion`;

export async function findCurrentByClient(idCliente, tipo, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT ${COLUMNS} FROM consentimientos c WHERE c.id_cliente_vigente = ? AND c.tipo = ?`,
    [idCliente, tipo],
  );
  return rows[0] ?? null;
}

export async function findCurrentByUser(idUsuario, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT ${COLUMNS} FROM consentimientos c WHERE c.id_usuario_vigente = ? AND c.tipo = 'datos_personales'`,
    [idUsuario],
  );
  return rows[0] ?? null;
}

// El más reciente de un tipo, en cualquier estado (para saber si está revocado)
export async function findLatestByClient(idCliente, tipo, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT ${COLUMNS} FROM consentimientos c WHERE c.id_cliente = ? AND c.tipo = ?
     ORDER BY c.aceptado_en DESC, c.id_consentimiento DESC LIMIT 1`,
    [idCliente, tipo],
  );
  return rows[0] ?? null;
}

export async function lockCurrentByClient(idCliente, tipo, connection) {
  const [rows] = await connection.execute(
    `SELECT ${COLUMNS} FROM consentimientos c WHERE c.id_cliente_vigente = ? AND c.tipo = ? FOR UPDATE`,
    [idCliente, tipo],
  );
  return rows[0] ?? null;
}

export async function lockCurrentByUser(idUsuario, connection) {
  const [rows] = await connection.execute(
    `SELECT ${COLUMNS} FROM consentimientos c WHERE c.id_usuario_vigente = ? AND c.tipo = 'datos_personales' FOR UPDATE`,
    [idUsuario],
  );
  return rows[0] ?? null;
}

export async function findById(id, connection = pool) {
  const [rows] = await connection.execute(`SELECT ${COLUMNS} FROM consentimientos c WHERE c.id_consentimiento = ?`, [
    id,
  ]);
  return rows[0] ?? null;
}

export async function insert({ id_cliente = null, id_usuario = null, tipo, version, registrado_por }, connection = pool) {
  const [result] = await connection.execute(
    'INSERT INTO consentimientos (id_cliente, id_usuario, tipo, version, registrado_por) VALUES (?, ?, ?, ?, ?)',
    [id_cliente, id_usuario, tipo, version, registrado_por],
  );
  return result.insertId;
}

export async function markReplaced(id, connection = pool) {
  await connection.execute(
    "UPDATE consentimientos SET estado = 'reemplazado', reemplazado_en = NOW() WHERE id_consentimiento = ?",
    [id],
  );
}

export async function revoke(id, { revocado_por, motivo }, connection = pool) {
  await connection.execute(
    `UPDATE consentimientos SET estado = 'revocado', revocado_en = NOW(), revocado_por = ?, motivo_revocacion = ?
     WHERE id_consentimiento = ?`,
    [revocado_por, motivo, id],
  );
}

// Historial completo de un cliente, del más reciente al más antiguo (US6-2)
export async function listByClient(idCliente, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT ${COLUMNS}, ur.nombre AS registrado_por_nombre, uv.nombre AS revocado_por_nombre
     FROM consentimientos c
     JOIN usuarios ur ON ur.id_usuario = c.registrado_por
     LEFT JOIN usuarios uv ON uv.id_usuario = c.revocado_por
     WHERE c.id_cliente = ?
     ORDER BY c.aceptado_en DESC, c.id_consentimiento DESC`,
    [idCliente],
  );
  return rows;
}

// Condición SQL: la fila de "clientes" tiene consentimiento de datos personales vigente de la versión
// vigente. Se usa para el filtro "Consentimiento pendiente" (FR-018).
export const PERSONAL_CONSENT_CURRENT_SQL = `EXISTS (SELECT 1 FROM consentimientos k
  WHERE k.id_cliente_vigente = clientes.id_cliente AND k.tipo = 'datos_personales'
    AND k.version = ${CURRENT_VERSION_SQL})`;
