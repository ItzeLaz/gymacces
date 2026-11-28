import { withTransaction } from '../config/db.js';
import * as clientModel from '../models/client.model.js';
import { conflict, consentRequired, forbidden, notFound } from '../utils/AppError.js';
import { ROLES } from '../utils/roles.js';
import { getCurrentMembership, toSummary, toView } from './memberships.service.js';
import { hasActiveFace } from './faces.service.js';
import { getOwnPayments } from './payments.service.js';
import { acceptForClient, CONSENT_TYPES, getClientConsents } from './consents.service.js';

const DUPLICATE_EMAIL = 'Ya existe un cliente con ese correo.';

// El entrenador solo recibe datos básicos (FR-023, research R-10)
function projectForRole(cliente, rol) {
  if (rol === ROLES.TRAINER) {
    const { id_cliente, nombre, apellido, estado } = cliente;
    return { id_cliente, nombre, apellido, estado };
  }
  return cliente;
}

// Agrega el resumen de la membresía actual que ve el personal (FR-013)
async function withMembership(cliente, rol) {
  const actual = await getCurrentMembership(cliente.id_cliente);
  return { ...projectForRole(cliente, rol), membresia_actual: toSummary(actual, rol) };
}

async function ensureEmailAvailable(correo, exceptId) {
  if (!correo) return;
  const existing = await clientModel.findByEmail(correo);
  if (existing && existing.id_cliente !== exceptId) throw conflict(DUPLICATE_EMAIL);
}

async function findOrFail(id) {
  const cliente = await clientModel.findById(id);
  if (!cliente) throw notFound('El cliente no existe.');
  return cliente;
}

// Registrar un cliente nunca crea una cuenta de usuario (FR-013). El cliente y su consentimiento
// de datos personales se guardan en la misma transacción (feature 006, FR-006). acceptConsent es
// inyectable solo para probar la reversión: en ES Modules no se puede reemplazar una función de un
// import * as (mismo patrón de opciones inyectables de la feature 005).
export async function createClient(
  datos,
  { acepta_aviso, version_aviso } = {},
  user,
  { acceptConsent = acceptForClient } = {},
) {
  if (acepta_aviso !== true) throw consentRequired('El cliente debe aceptar el aviso de privacidad.');
  const cliente = { ...datos, correo: datos.correo || null, direccion: datos.direccion || null };
  await ensureEmailAvailable(cliente.correo);
  const id = await withTransaction(async (connection) => {
    const nuevo = await clientModel.create(cliente, connection);
    await acceptConsent(connection, nuevo, CONSENT_TYPES.PERSONAL, version_aviso, user);
    return nuevo;
  });
  return clientModel.findById(id);
}

// Con acepta_aviso: true registra el consentimiento junto con los cambios; sin él, guarda como
// antes y el cliente sigue pendiente (Clarifications, pregunta 2)
export async function updateClient(
  id,
  changes,
  { acepta_aviso, version_aviso } = {},
  user,
  { acceptConsent = acceptForClient } = {},
) {
  await findOrFail(id);
  const fields = { ...changes };
  if ('correo' in fields) fields.correo = fields.correo || null;
  await ensureEmailAvailable(fields.correo, id);
  await withTransaction(async (connection) => {
    if (acepta_aviso === true) await clientModel.lockById(id, connection);
    await clientModel.update(id, fields, connection);
    if (acepta_aviso === true) {
      await acceptConsent(connection, Number(id), CONSENT_TYPES.PERSONAL, version_aviso, user);
    }
  });
  return clientModel.findById(id);
}

export async function changeClientStatus(id, estado) {
  await findOrFail(id);
  await clientModel.updateStatus(id, estado);
  return clientModel.findById(id);
}

export async function listClients({ search, estado, consentimiento, page, limit, offset }, rol) {
  // El entrenador no ve consentimientos, así que tampoco puede filtrar por ellos (FR-018)
  if (consentimiento && rol === ROLES.TRAINER) throw forbidden();
  const filters = { search, estado, consentimiento };
  const [rows, total] = await Promise.all([
    clientModel.list({ ...filters, limit, offset }),
    clientModel.count(filters),
  ]);
  const data = await Promise.all(rows.map((cliente) => withMembership(cliente, rol)));
  return { data, meta: { page, limit, total } };
}

export async function getClient(id, rol) {
  const cliente = await withMembership(await findOrFail(id), rol);
  // Solo el personal que registra rostros sabe si existe el registro (FR-025)
  if (rol === ROLES.ADMIN || rol === ROLES.RECEPTIONIST) {
    cliente.rostro_registrado = await hasActiveFace(id);
    // Estado, versión y fecha de cada tipo de consentimiento (feature 006, FR-017)
    cliente.consentimientos = await getClientConsents(cliente.id_cliente);
  }
  return cliente;
}

// Usa siempre el cliente vinculado al usuario autenticado (FR-024, RN-14)
export async function getOwnProfile(user) {
  const cliente = await findOrFail(user.id_cliente);
  const [membresia, { pagos, adeudo }] = await Promise.all([
    getCurrentMembership(cliente.id_cliente),
    getOwnPayments(cliente.id_cliente),
  ]);
  return { cliente, membresia: toView(membresia, ROLES.CLIENT), pagos, adeudo };
}
