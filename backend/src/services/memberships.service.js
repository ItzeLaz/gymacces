import { pool, withTransaction } from '../config/db.js';
import * as clientModel from '../models/client.model.js';
import * as membershipModel from '../models/membership.model.js';
import * as typeModel from '../models/membershipType.model.js';
import { businessRule, notFound } from '../utils/AppError.js';
import { addDays, endDateFor, today } from '../utils/dates.js';
import { EXPIRING_WINDOW_DAYS, daysLeft, expiringLimit } from '../utils/expiring.js';
import { formatAmount, fromCents, toCents } from '../utils/money.js';
import { ROLES } from '../utils/roles.js';
import { AUDIT_ACTIONS, record } from './audit.service.js';

const OVERLAP = 'El cliente ya tiene una membresía en ese periodo. Usa la renovación.';

// Montos de una membresía: saldo = monto − pagos no cancelados; 0 si está cancelada
function amounts(fila) {
  const monto = toCents(fila.monto);
  const pagado = toCents(fila.pagado);
  const saldo = fila.estado === 'cancelada' ? 0 : Math.max(monto - pagado, 0);
  let estadoPago = 'parcial';
  if (saldo === 0) estadoPago = 'pagada';
  else if (pagado === 0) estadoPago = 'pendiente';
  return { monto: fromCents(monto), pagado: fromCents(pagado), saldo: fromCents(saldo), estado_pago: estadoPago };
}

// Forma MembershipView del contrato; el entrenador no recibe montos (FR-013)
export function toView(fila, rol) {
  if (!fila) return null;
  const view = {
    id_membresia: fila.id_membresia,
    id_cliente: fila.id_cliente,
    tipo: { id_tipo_membresia: fila.id_tipo_membresia, nombre: fila.tipo_nombre },
    fecha_inicio: fila.fecha_inicio,
    fecha_fin: fila.fecha_fin,
    estado: fila.estado,
    estado_efectivo: fila.estado_efectivo,
    vigente: Boolean(fila.vigente),
    por_iniciar: Boolean(fila.por_iniciar),
    motivo_estado: fila.motivo_estado,
  };
  if (rol === ROLES.TRAINER) return view;
  return { ...view, ...amounts(fila) };
}

// Resumen para listados de clientes: el saldo solo para administrador y recepcionista
export function toSummary(fila, rol) {
  if (!fila) return null;
  const summary = {
    estado_efectivo: fila.estado_efectivo,
    vigente: Boolean(fila.vigente),
    por_iniciar: Boolean(fila.por_iniciar),
    fecha_fin: fila.fecha_fin,
  };
  if (rol === ROLES.ADMIN || rol === ROLES.RECEPTIONIST) summary.saldo = amounts(fila).saldo;
  return summary;
}

export async function getCurrentMembership(idCliente, connection = pool) {
  return membershipModel.findCurrentByClient(idCliente, today(), connection);
}

async function lockActiveClient(idCliente, connection) {
  const cliente = await clientModel.lockById(idCliente, connection);
  if (!cliente) throw notFound('El cliente no existe.');
  if (cliente.estado !== 'activo') throw businessRule('El cliente está inactivo.');
  return cliente;
}

async function findActiveType(idTipo, connection) {
  const tipo = await typeModel.findById(idTipo, connection);
  if (!tipo) throw notFound('El tipo de membresía no existe.');
  if (tipo.estado !== 'activo') throw businessRule('El tipo de membresía está inactivo.');
  return tipo;
}

// Crea la membresía validando traslapes; se usa al asignar y al renovar
async function insertMembership(connection, { idCliente, tipo, fechaInicio, user, accion }) {
  const fechaFin = endDateFor(fechaInicio, tipo.duracion_dias);
  if ((await membershipModel.countOverlaps(idCliente, fechaInicio, fechaFin, connection)) > 0) {
    throw businessRule(OVERLAP);
  }
  const id = await membershipModel.create(
    {
      id_cliente: idCliente,
      id_tipo_membresia: tipo.id_tipo_membresia,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
      monto: formatAmount(tipo.precio),
      creado_por: user.id_usuario,
    },
    connection,
  );
  await record(connection, user, accion, 'membresias', id, `${tipo.nombre}: ${fechaInicio} a ${fechaFin}`);
  return id;
}

export async function assignMembership(idCliente, { id_tipo_membresia, fecha_inicio }, user) {
  return withTransaction(async (connection) => {
    await lockActiveClient(idCliente, connection);
    const tipo = await findActiveType(id_tipo_membresia, connection);
    const hoy = today();
    const fechaInicio = fecha_inicio || hoy;
    if (fechaInicio < hoy) throw businessRule('La fecha de inicio no puede ser anterior a hoy.');
    const id = await insertMembership(connection, {
      idCliente,
      tipo,
      fechaInicio,
      user,
      accion: AUDIT_ACTIONS.MEMBERSHIP_ASSIGN,
    });
    return toView(await membershipModel.findById(id, hoy, connection), user.rol);
  });
}

// Renovación (FR-010): si la última membresía no cancelada aún no termina (vigente, suspendida
// o por iniciar), la nueva empieza al día siguiente de su fin; si no, en la fecha indicada u hoy.
export async function renewMembership(idCliente, { id_tipo_membresia, fecha_inicio }, user) {
  return withTransaction(async (connection) => {
    await lockActiveClient(idCliente, connection);
    const tipo = await findActiveType(id_tipo_membresia, connection);
    const hoy = today();
    const ultima = await membershipModel.findLastNotCancelled(idCliente, connection);

    let fechaInicio;
    if (ultima && ultima.fecha_fin >= hoy) {
      fechaInicio = addDays(ultima.fecha_fin, 1);
    } else {
      fechaInicio = fecha_inicio || hoy;
      if (fechaInicio < hoy) throw businessRule('La fecha de inicio no puede ser anterior a hoy.');
    }

    const id = await insertMembership(connection, {
      idCliente,
      tipo,
      fechaInicio,
      user,
      accion: AUDIT_ACTIONS.MEMBERSHIP_RENEW,
    });
    return toView(await membershipModel.findById(id, hoy, connection), user.rol);
  });
}

// Agrega por_vencer y dias_restantes; la regla vive en la consulta del modelo (FR-009, R-08)
function withExpiring(view, porVencer, hoy) {
  if (!view) return null;
  const fechaFin = porVencer.get(view.id_membresia);
  return { ...view, por_vencer: Boolean(fechaFin), dias_restantes: fechaFin ? daysLeft(hoy, fechaFin) : null };
}

export async function getClientMemberships(idCliente, user) {
  if (!(await clientModel.findById(idCliente))) throw notFound('El cliente no existe.');
  const hoy = today();
  const [historial, actual, expiring] = await Promise.all([
    membershipModel.listByClient(idCliente, hoy),
    membershipModel.findCurrentByClient(idCliente, hoy),
    membershipModel.expiringIdsByClient(idCliente, hoy, expiringLimit(hoy)),
  ]);
  const porVencer = new Map(expiring.map((fila) => [fila.id_membresia, fila.fecha_fin]));
  return {
    actual: withExpiring(toView(actual, user.rol), porVencer, hoy),
    historial: historial.map((fila) => withExpiring(toView(fila, user.rol), porVencer, hoy)),
  };
}

// Alertas de vencimiento próximo para la recepción y el administrador (feature 005, FR-008)
export async function listExpiring() {
  const hoy = today();
  const filas = await membershipModel.findExpiring(hoy, expiringLimit(hoy));
  return {
    data: filas.map((fila) => ({ ...fila, dias_restantes: daysLeft(hoy, fila.fecha_fin) })),
    meta: { ventana_dias: EXPIRING_WINDOW_DAYS, hoy },
  };
}

const TRANSITIONS = {
  suspendida: { from: 'activa', action: AUDIT_ACTIONS.MEMBERSHIP_SUSPEND, error: 'Solo se puede suspender una membresía activa.' },
  activa: { from: 'suspendida', action: AUDIT_ACTIONS.MEMBERSHIP_REACTIVATE, error: 'Solo se puede reactivar una membresía suspendida.' },
  cancelada: { from: null, action: AUDIT_ACTIONS.MEMBERSHIP_CANCEL },
};

// Solo el administrador cambia estados; las fechas nunca cambian (FR-009)
export async function changeMembershipStatus(id, { estado, motivo }, user) {
  return withTransaction(async (connection) => {
    if (!(await membershipModel.lockById(id, connection))) throw notFound('La membresía no existe.');
    const hoy = today();
    const actual = await membershipModel.findById(id, hoy, connection);
    if (actual.estado === 'cancelada') {
      throw businessRule('La membresía está cancelada y ya no se puede modificar.');
    }
    const transition = TRANSITIONS[estado];
    if (estado !== 'cancelada' && actual.estado_efectivo === 'vencida') {
      throw businessRule('La membresía ya venció; no se puede suspender ni reactivar.');
    }
    if (transition.from && actual.estado !== transition.from) throw businessRule(transition.error);

    await membershipModel.updateStatus(id, estado, motivo, connection);
    await record(connection, user, transition.action, 'membresias', id, `Motivo: ${motivo}`);
    return toView(await membershipModel.findById(id, hoy, connection), user.rol);
  });
}
