import { pool } from '../config/db.js';
import { countExpiringClients, findExpiring } from './membership.model.js';

// Consultas agregadas de solo lectura para el dashboard (research R-03).
// Nunca seleccionan datos de contacto, datos faciales ni similitud (FR-012).
// Los días se filtran como [desde 00:00:00, hasta + 1 día) (research R-05).

const IN_RANGE = (column) => `${column} >= ? AND ${column} < DATE_ADD(?, INTERVAL 1 DAY)`;
const rangeParams = (desde, hasta) => [`${desde} 00:00:00`, hasta];

export async function countClientsByStatus() {
  const [rows] = await pool.execute('SELECT estado, COUNT(*) AS total FROM clientes GROUP BY estado');
  return rows;
}

// Clientes (no membresías) por estado de membresía; las canceladas no cuentan (FR-003).
// "Por vencer" usa la definición única de membership.model.js (feature 005, FR-016).
export async function membershipCounts(hoy, limite) {
  const [[rows], porVencer] = await Promise.all([
    pool.execute(
      `SELECT
         (SELECT COUNT(DISTINCT id_cliente) FROM membresias
           WHERE estado = 'activa' AND fecha_inicio <= ? AND fecha_fin >= ?) AS vigentes,
         (SELECT COUNT(*) FROM (
            SELECT id_cliente FROM membresias WHERE estado <> 'cancelada'
            GROUP BY id_cliente HAVING MAX(fecha_fin) < ?
          ) AS vencidos) AS vencidas`,
      [hoy, hoy, hoy],
    ),
    countExpiringClients(hoy, limite),
  ]);
  return { ...rows[0], por_vencer: porVencer };
}

// Primeras alertas de vencimiento, sin teléfono: el dashboard no muestra datos de contacto (FR-012)
export async function expiringSoon(hoy, limite, cantidad) {
  const rows = await findExpiring(hoy, limite, cantidad);
  return rows.map(({ id_cliente, nombre, apellido, tipo, fecha_fin }) => ({ id_cliente, nombre, apellido, tipo, fecha_fin }));
}

// Solo pagos no anulados (FR-005)
export async function paymentTotals(desde, hasta) {
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS cantidad, COALESCE(SUM(monto), 0) AS ingresos
     FROM pagos WHERE estado = 'pagado' AND ${IN_RANGE('fecha_pago')}`,
    rangeParams(desde, hasta),
  );
  return rows[0];
}

export async function accessTotals(desde, hasta) {
  const [rows] = await pool.execute(
    `SELECT resultado, COUNT(*) AS total FROM accesos WHERE ${IN_RANGE('fecha_hora')} GROUP BY resultado`,
    rangeParams(desde, hasta),
  );
  return rows;
}

export async function rejectionsByReason(desde, hasta) {
  const [rows] = await pool.execute(
    `SELECT motivo, COUNT(*) AS total FROM accesos
     WHERE resultado = 'rechazado' AND ${IN_RANGE('fecha_hora')} GROUP BY motivo`,
    rangeParams(desde, hasta),
  );
  return rows;
}

// Los más recientes sin importar el periodo (FR-007); del cliente solo nombre y apellido
export async function recentRejections(cantidad) {
  const [rows] = await pool.execute(
    `SELECT a.id_acceso, a.fecha_hora, a.motivo, a.id_cliente, c.nombre, c.apellido
     FROM accesos a LEFT JOIN clientes c ON c.id_cliente = a.id_cliente
     WHERE a.resultado = 'rechazado'
     ORDER BY a.fecha_hora DESC, a.id_acceso DESC
     LIMIT ${Number(cantidad)}`,
  );
  return rows;
}

// Ingresos por día del periodo (FR-009)
export async function dailyPayments(desde, hasta) {
  const [rows] = await pool.execute(
    `SELECT DATE_FORMAT(fecha_pago, '%Y-%m-%d') AS fecha, SUM(monto) AS ingresos
     FROM pagos WHERE estado = 'pagado' AND ${IN_RANGE('fecha_pago')}
     GROUP BY DATE_FORMAT(fecha_pago, '%Y-%m-%d')`,
    rangeParams(desde, hasta),
  );
  return rows;
}

// Accesos por día y resultado (FR-009)
export async function dailyAccesses(desde, hasta) {
  const [rows] = await pool.execute(
    `SELECT DATE_FORMAT(fecha_hora, '%Y-%m-%d') AS fecha, resultado, COUNT(*) AS total
     FROM accesos WHERE ${IN_RANGE('fecha_hora')}
     GROUP BY DATE_FORMAT(fecha_hora, '%Y-%m-%d'), resultado`,
    rangeParams(desde, hasta),
  );
  return rows;
}
