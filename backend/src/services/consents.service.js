import { withTransaction } from '../config/db.js';
import * as clientModel from '../models/client.model.js';
import * as consentModel from '../models/consent.model.js';
import * as privacyNoticeModel from '../models/privacyNotice.model.js';
import { businessRule, consentRequired, noticeOutdated, notFound } from '../utils/AppError.js';
import { AUDIT_ACTIONS, record } from './audit.service.js';

// Consentimientos de los clientes (feature 006). La revocación del biométrico vive en
// faces.service.js porque también borra la información facial y la retira de la caché (R-02).

export const CONSENT_TYPES = Object.freeze({ PERSONAL: 'datos_personales', BIOMETRIC: 'datos_biometricos' });

const ACCEPT_ACTIONS = {
  [CONSENT_TYPES.PERSONAL]: AUDIT_ACTIONS.CONSENT_PERSONAL_ACCEPT,
  [CONSENT_TYPES.BIOMETRIC]: AUDIT_ACTIONS.CONSENT_BIOMETRIC_ACCEPT,
};

// Función pura: estado que ve la persona (data-model 2)
export function visibleState(vigente, ultimo, versionVigente) {
  if (vigente) return vigente.version === versionVigente ? 'vigente' : 'por_actualizar';
  if (ultimo?.estado === 'revocado') return 'revocado';
  return 'sin_consentimiento';
}

function stateView(vigente, ultimo, versionVigente) {
  const estado = visibleState(vigente, ultimo, versionVigente);
  const base = vigente ?? (estado === 'revocado' ? ultimo : null);
  return {
    estado,
    version: base?.version ?? null,
    aceptado_en: base?.aceptado_en ?? null,
    ...(estado === 'revocado' ? { revocado_en: ultimo.revocado_en } : {}),
  };
}

// Verifica que la versión enviada sea la vigente y la devuelve
export async function requireCurrentVersion(version, connection) {
  const vigente = await privacyNoticeModel.findCurrentVersion(connection);
  if (!vigente || version !== vigente) throw noticeOutdated();
  return vigente;
}

// Registra un consentimiento de un cliente dentro de una transacción abierta (la fila del cliente
// ya debe estar bloqueada). Si ya hay uno vigente de la versión vigente lo devuelve sin crear otro;
// si hay uno de otra versión lo marca como reemplazado (RN-S5-04). Devuelve { consentimiento, creado }.
export async function acceptForClient(connection, idCliente, tipo, version, user) {
  await requireCurrentVersion(version, connection);
  const actual = await consentModel.lockCurrentByClient(idCliente, tipo, connection);
  if (actual?.version === version) return { consentimiento: actual, creado: false };
  if (actual) await consentModel.markReplaced(actual.id_consentimiento, connection);

  const id = await consentModel.insert(
    { id_cliente: idCliente, tipo, version, registrado_por: user.id_usuario },
    connection,
  );
  await record(connection, user, ACCEPT_ACTIONS[tipo], 'consentimientos', id, `Cliente ${idCliente}; aviso ${version}`);
  return { consentimiento: await consentModel.findById(id, connection), creado: true };
}

// Estado de los dos tipos de consentimiento de un cliente (US6-1, FR-017)
export async function getClientConsents(idCliente, connection) {
  const versionVigente = await privacyNoticeModel.findCurrentVersion(connection);
  const resultado = {};
  for (const tipo of Object.values(CONSENT_TYPES)) {
    const [vigente, ultimo] = await Promise.all([
      consentModel.findCurrentByClient(idCliente, tipo, connection),
      consentModel.findLatestByClient(idCliente, tipo, connection),
    ]);
    resultado[tipo] = stateView(vigente, ultimo, versionVigente);
  }
  return resultado;
}

// Registra el consentimiento biométrico antes del registro facial (US3-2, US3-4, US3-6)
export async function grantBiometric(idCliente, version, user) {
  return withTransaction(async (connection) => {
    const cliente = await clientModel.lockById(idCliente, connection);
    if (!cliente) throw notFound('El cliente no existe.');
    if (cliente.estado !== 'activo') throw businessRule('El cliente está inactivo.');
    const personal = await consentModel.findCurrentByClient(idCliente, CONSENT_TYPES.PERSONAL, connection);
    if (!personal) throw consentRequired('El cliente debe aceptar primero el aviso de privacidad.');

    const { consentimiento, creado } = await acceptForClient(connection, idCliente, CONSENT_TYPES.BIOMETRIC, version, user);
    return {
      creado,
      data: { estado: 'vigente', version: consentimiento.version, aceptado_en: consentimiento.aceptado_en },
    };
  });
}

// Historial completo, solo para el administrador (US6-2)
export async function getHistory(idCliente) {
  if (!(await clientModel.findById(idCliente))) throw notFound('El cliente no existe.');
  const filas = await consentModel.listByClient(idCliente);
  return filas.map((fila) => ({
    id_consentimiento: fila.id_consentimiento,
    tipo: fila.tipo,
    version: fila.version,
    estado: fila.estado,
    aceptado_en: fila.aceptado_en,
    registrado_por: { id_usuario: fila.registrado_por, nombre: fila.registrado_por_nombre },
    reemplazado_en: fila.reemplazado_en,
    revocado_en: fila.revocado_en,
    revocado_por: fila.revocado_por ? { id_usuario: fila.revocado_por, nombre: fila.revocado_por_nombre } : null,
    motivo_revocacion: fila.motivo_revocacion,
  }));
}
