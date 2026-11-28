import * as reportModel from '../models/report.model.js';
import * as clientModel from '../models/client.model.js';
import { pool } from '../config/db.js';
import { AUDIT_ACTIONS, record } from './audit.service.js';
import { ACCESS_REASONS } from '../utils/accessReasons.js';
import { businessRule, notFound } from '../utils/AppError.js';
import { formatAmount } from '../utils/money.js';
import { PAYMENT_METHODS } from '../validators/reports.validator.js';

// Servicio de reportes: calcula totales, desgloses, franjas horarias y límites de exportación
// (feature 005, research R-06). Los reportes son de solo lectura.

export const DEFAULT_REPORT_LIMIT = 50;

// Límites de exportación (feature 005, FR-007, research R-05): el PDF incluye el detalle hasta
// 5 000 registros; el CSV hasta 100 000.
export const PDF_DETAIL_LIMIT = 5000;
export const CSV_DETAIL_LIMIT = 100000;
const TOO_MANY_ROWS = 'El reporte tiene demasiados registros para exportar. Reduce el periodo.';

// Función pura para poder probar los límites sin insertar 100 001 filas (T058)
export function checkExportLimit(total, formato, { pdfLimit = PDF_DETAIL_LIMIT, csvLimit = CSV_DETAIL_LIMIT } = {}) {
  if (formato === 'csv' && total > csvLimit) throw businessRule(TOO_MANY_ROWS);
  return { incluye_detalle: !(formato === 'pdf' && total > pdfLimit) };
}

function exportMeta(total, formato, user, incluyeDetalle) {
  return {
    total,
    formato,
    generado_en: new Date().toISOString(),
    generado_por: { id_usuario: user.id_usuario, nombre: user.nombre },
    incluye_detalle: incluyeDetalle,
  };
}

// ---------- Reporte financiero ----------

function paymentRow(row) {
  return {
    id_pago: row.id_pago,
    fecha_pago: row.fecha_pago,
    cliente: { id_cliente: row.id_cliente, nombre: row.nombre, apellido: row.apellido },
    tipo: row.tipo ?? null,
    metodo_pago: row.metodo_pago,
    monto: formatAmount(row.monto),
  };
}

// Totales y desgloses del periodo; no dependen de la página
async function financialSummary({ desde, hasta, metodo_pago = null }) {
  const filtros = { desde, hasta, metodo_pago };
  const [totales, porMetodo, porTipo] = await Promise.all([
    reportModel.paymentTotals(filtros),
    reportModel.paymentsByMethod(filtros),
    reportModel.paymentsByType(filtros),
  ]);
  const metodos = metodo_pago ? [metodo_pago] : PAYMENT_METHODS;
  return {
    periodo: { desde, hasta },
    filtros: { metodo_pago },
    total: formatAmount(totales.total),
    cantidad: totales.cantidad,
    por_metodo: metodos.map((metodo) => {
      const fila = porMetodo.find((row) => row.metodo_pago === metodo);
      return { metodo_pago: metodo, cantidad: Number(fila?.cantidad ?? 0), total: formatAmount(fila?.total ?? 0) };
    }),
    por_tipo: porTipo.map((row) => ({
      id_tipo_membresia: row.id_tipo_membresia,
      tipo: row.tipo,
      cantidad: Number(row.cantidad),
      total: formatAmount(row.total),
    })),
  };
}

export async function getFinancialReport({ desde, hasta, metodo_pago = null, page, limit, offset }, user) {
  const filtros = { desde, hasta, metodo_pago };
  const [resumen, filas] = await Promise.all([
    financialSummary(filtros),
    reportModel.listPayments({ ...filtros, limit, offset }),
  ]);
  // Solo se audita la generación del reporte, no el cambio de página (FR-010)
  if (page === 1) {
    await record(
      pool,
      user,
      AUDIT_ACTIONS.REPORT_FINANCIAL_VIEW,
      'reportes',
      0,
      `Ingresos ${desde} a ${hasta}; método: ${metodo_pago ?? 'todos'}`,
    );
  }
  return {
    data: { ...resumen, detalle: filas.map(paymentRow) },
    meta: { page, limit, total: resumen.cantidad },
  };
}

// ---------- Reporte de accesos ----------

const HOURS_PER_DAY = 24;

function accessRow(row) {
  return {
    id_acceso: row.id_acceso,
    fecha_hora: row.fecha_hora,
    // Un rostro no identificado no tiene cliente
    cliente: row.id_cliente ? { id_cliente: row.id_cliente, nombre: row.nombre, apellido: row.apellido } : null,
    resultado: row.resultado,
    motivo: row.motivo,
  };
}

// 24 franjas de una hora; la hora pico son todas las franjas empatadas en el máximo (research R-07)
export function hourlyBuckets(filas) {
  const porHora = new Map(filas.map((row) => [Number(row.hora), Number(row.cantidad)]));
  const franjas = Array.from({ length: HOURS_PER_DAY }, (_, hora) => ({ hora, cantidad: porHora.get(hora) ?? 0 }));
  const maximo = Math.max(...franjas.map((franja) => franja.cantidad));
  return franjas.map((franja) => ({ ...franja, pico: maximo > 0 && franja.cantidad === maximo }));
}

async function ensureClientExists(idCliente) {
  if (idCliente && !(await clientModel.findById(idCliente))) throw notFound('El cliente no existe.');
}

// Totales, motivos y franjas del periodo; no dependen de la página
async function accessSummary({ desde, hasta, id_cliente = null, resultado = null }) {
  const filtros = { desde, hasta, id_cliente, resultado };
  const [totales, porMotivo, porHora] = await Promise.all([
    reportModel.accessTotals(filtros),
    reportModel.rejectionsByReason(filtros),
    reportModel.accessesByHour(filtros),
  ]);
  return {
    periodo: { desde, hasta },
    filtros: { id_cliente, resultado },
    totales,
    rechazos_por_motivo: ACCESS_REASONS.map((motivo) => ({
      motivo,
      cantidad: Number(porMotivo.find((row) => row.motivo === motivo)?.cantidad ?? 0),
    })),
    por_hora: hourlyBuckets(porHora),
  };
}

// No se audita: no expone montos (research R-06)
export async function getAccessReport({ desde, hasta, id_cliente = null, resultado = null, page, limit, offset }) {
  await ensureClientExists(id_cliente);
  const filtros = { desde, hasta, id_cliente, resultado };
  const [resumen, filas] = await Promise.all([
    accessSummary(filtros),
    reportModel.listAccesses({ ...filtros, limit, offset }),
  ]);
  return {
    data: { ...resumen, detalle: filas.map(accessRow) },
    meta: { page, limit, total: resumen.totales.total },
  };
}

// ---------- Exportación ----------
// Se valida el límite antes de auditar: un CSV rechazado no deja auditoría (FR-010)

export async function exportFinancialReport({ desde, hasta, metodo_pago = null }, formato, user, limites = {}) {
  const filtros = { desde, hasta, metodo_pago };
  const resumen = await financialSummary(filtros);
  const { incluye_detalle: incluyeDetalle } = checkExportLimit(resumen.cantidad, formato, limites);
  const filas = incluyeDetalle ? await reportModel.listAllPayments(filtros) : [];
  await record(
    pool,
    user,
    AUDIT_ACTIONS.REPORT_EXPORT,
    'reportes',
    0,
    `Ingresos ${formato.toUpperCase()} ${desde} a ${hasta}; método: ${metodo_pago ?? 'todos'}`,
  );
  return {
    data: { ...resumen, detalle: filas.map(paymentRow) },
    meta: exportMeta(resumen.cantidad, formato, user, incluyeDetalle),
  };
}

export async function exportAccessReport({ desde, hasta, id_cliente = null, resultado = null }, formato, user, limites = {}) {
  await ensureClientExists(id_cliente);
  const filtros = { desde, hasta, id_cliente, resultado };
  const resumen = await accessSummary(filtros);
  const { incluye_detalle: incluyeDetalle } = checkExportLimit(resumen.totales.total, formato, limites);
  const filas = incluyeDetalle ? await reportModel.listAllAccesses(filtros) : [];
  // Solo el id del cliente, nunca su nombre (FR-010)
  await record(
    pool,
    user,
    AUDIT_ACTIONS.REPORT_EXPORT,
    'reportes',
    0,
    `Accesos ${formato.toUpperCase()} ${desde} a ${hasta}; cliente: ${id_cliente ?? 'todos'}; resultado: ${resultado ?? 'todos'}`,
  );
  return {
    data: { ...resumen, detalle: filas.map(accessRow) },
    meta: exportMeta(resumen.totales.total, formato, user, incluyeDetalle),
  };
}
