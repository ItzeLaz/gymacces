import { pool } from '../config/db.js';

// Consultas de solo lectura de los reportes (feature 005, research R-06 y R-07).
// Los días se filtran como [desde 00:00:00, hasta + 1 día) para usar los índices por fecha.
// Nunca seleccionan datos de contacto, datos faciales ni el puntaje de coincidencia facial (FR-011).

const IN_RANGE = (column) => `${column} >= ? AND ${column} < DATE_ADD(?, INTERVAL 1 DAY)`;
const rangeParams = (desde, hasta) => [`${desde} 00:00:00`, hasta];

// ---------- Pagos ----------

function paymentFilter({ desde, hasta, metodo_pago }) {
  let where = `WHERE p.estado = 'pagado' AND ${IN_RANGE('p.fecha_pago')}`;
  const params = rangeParams(desde, hasta);
  if (metodo_pago) {
    where += ' AND p.metodo_pago = ?';
    params.push(metodo_pago);
  }
  return { where, params };
}

const PAYMENT_DETAIL = `
  SELECT p.id_pago, p.fecha_pago, p.id_cliente, c.nombre, c.apellido, t.nombre AS tipo,
         p.metodo_pago, p.monto
  FROM pagos p
  JOIN clientes c ON c.id_cliente = p.id_cliente
  LEFT JOIN membresias m ON m.id_membresia = p.id_membresia
  LEFT JOIN tipos_membresia t ON t.id_tipo_membresia = m.id_tipo_membresia`;

export async function paymentTotals(filtros) {
  const { where, params } = paymentFilter(filtros);
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS cantidad, COALESCE(SUM(p.monto), 0) AS total FROM pagos p ${where}`,
    params,
  );
  return { cantidad: Number(rows[0].cantidad), total: rows[0].total };
}

export async function paymentsByMethod(filtros) {
  const { where, params } = paymentFilter(filtros);
  const [rows] = await pool.execute(
    `SELECT p.metodo_pago, COUNT(*) AS cantidad, SUM(p.monto) AS total
     FROM pagos p ${where} GROUP BY p.metodo_pago`,
    params,
  );
  return rows;
}

export async function paymentsByType(filtros) {
  const { where, params } = paymentFilter(filtros);
  const [rows] = await pool.execute(
    `SELECT t.id_tipo_membresia, t.nombre AS tipo, COUNT(*) AS cantidad, SUM(p.monto) AS total
     FROM pagos p
     JOIN membresias m ON m.id_membresia = p.id_membresia
     JOIN tipos_membresia t ON t.id_tipo_membresia = m.id_tipo_membresia
     ${where}
     GROUP BY t.id_tipo_membresia, t.nombre
     ORDER BY total DESC, tipo`,
    params,
  );
  return rows;
}

export async function countPayments(filtros) {
  return (await paymentTotals(filtros)).cantidad;
}

// LIMIT y OFFSET son enteros validados; se interpolan porque execute no los admite en MariaDB
export async function listPayments({ limit, offset, ...filtros }) {
  const { where, params } = paymentFilter(filtros);
  const [rows] = await pool.execute(
    `${PAYMENT_DETAIL} ${where} ORDER BY p.fecha_pago DESC, p.id_pago DESC
     LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    params,
  );
  return rows;
}

export async function listAllPayments(filtros) {
  const { where, params } = paymentFilter(filtros);
  const [rows] = await pool.execute(`${PAYMENT_DETAIL} ${where} ORDER BY p.fecha_pago DESC, p.id_pago DESC`, params);
  return rows;
}

// ---------- Accesos ----------
// Nunca se selecciona el puntaje de coincidencia facial (FR-011)

function accessFilter({ desde, hasta, id_cliente, resultado }) {
  let where = `WHERE ${IN_RANGE('a.fecha_hora')}`;
  const params = rangeParams(desde, hasta);
  if (id_cliente) {
    where += ' AND a.id_cliente = ?';
    params.push(id_cliente);
  }
  if (resultado) {
    where += ' AND a.resultado = ?';
    params.push(resultado);
  }
  return { where, params };
}

const ACCESS_DETAIL = `
  SELECT a.id_acceso, a.fecha_hora, a.id_cliente, c.nombre, c.apellido, a.resultado, a.motivo
  FROM accesos a
  LEFT JOIN clientes c ON c.id_cliente = a.id_cliente`;

export async function accessTotals(filtros) {
  const { where, params } = accessFilter(filtros);
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(a.resultado = 'autorizado'), 0) AS autorizados,
            COALESCE(SUM(a.resultado = 'rechazado'), 0) AS rechazados
     FROM accesos a ${where}`,
    params,
  );
  return {
    total: Number(rows[0].total),
    autorizados: Number(rows[0].autorizados),
    rechazados: Number(rows[0].rechazados),
  };
}

export async function rejectionsByReason(filtros) {
  const { where, params } = accessFilter(filtros);
  const [rows] = await pool.execute(
    `SELECT a.motivo, COUNT(*) AS cantidad FROM accesos a
     ${where} AND a.resultado = 'rechazado' GROUP BY a.motivo`,
    params,
  );
  return rows;
}

export async function accessesByHour(filtros) {
  const { where, params } = accessFilter(filtros);
  const [rows] = await pool.execute(
    `SELECT HOUR(a.fecha_hora) AS hora, COUNT(*) AS cantidad FROM accesos a ${where} GROUP BY HOUR(a.fecha_hora)`,
    params,
  );
  return rows;
}

export async function countAccesses(filtros) {
  return (await accessTotals(filtros)).total;
}

export async function listAccesses({ limit, offset, ...filtros }) {
  const { where, params } = accessFilter(filtros);
  const [rows] = await pool.execute(
    `${ACCESS_DETAIL} ${where} ORDER BY a.fecha_hora DESC, a.id_acceso DESC
     LIMIT ${Number(limit)} OFFSET ${Number(offset)}`,
    params,
  );
  return rows;
}

export async function listAllAccesses(filtros) {
  const { where, params } = accessFilter(filtros);
  const [rows] = await pool.execute(`${ACCESS_DETAIL} ${where} ORDER BY a.fecha_hora DESC, a.id_acceso DESC`, params);
  return rows;
}
