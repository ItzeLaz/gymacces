import { env } from '../config/env.js';
import { pool, withTransaction } from '../config/db.js';
import * as clientModel from '../models/client.model.js';
import * as faceModel from '../models/face.model.js';
import * as consentModel from '../models/consent.model.js';
import * as privacyNoticeModel from '../models/privacyNotice.model.js';
import { businessRule, conflict, consentRequired, notFound } from '../utils/AppError.js';
import { decryptSamples, encryptSamples } from '../utils/faceCrypto.js';
import { bestMatch, FACE_MODEL_VERSION, rankCandidates } from '../utils/faceMatching.js';
import { AUDIT_ACTIONS, record } from './audit.service.js';

// Módulo de reconocimiento facial: es el único que descifra descriptores y nunca los devuelve
// fuera del backend (FR-030, constitución principio II).

function toStatus(fila) {
  if (!fila) return { registrado: false };
  return {
    registrado: true,
    estado: fila.estado,
    creado_en: fila.creado_en,
    registrado_por: { id_usuario: fila.registrado_por, nombre: fila.registrado_por_nombre },
  };
}

// Descifra los registros activos del modelo vigente; un registro dañado se omite sin exponer datos
async function loadCandidates(connection = pool) {
  const filas = await faceModel.listActiveEncrypted(connection);
  const candidatos = [];
  for (const fila of filas) {
    if (fila.version_modelo !== FACE_MODEL_VERSION) continue;
    try {
      candidatos.push({ id_cliente: fila.id_cliente, muestras: decryptSamples(fila) });
    } catch {
      console.error('No se pudo descifrar un registro facial; revisa FACE_DATA_KEY.');
    }
  }
  return candidatos;
}

// Caché de rostros activos ya descifrados (feature 005, research R-02). Descifrar 1 000 rostros
// en cada intento tardaba unos 770 ms; con la caché, el intento solo compara vectores. La caché es
// privada de este módulo y nunca sale de él. Se actualiza después de confirmar cada registro,
// reemplazo, baja o revocación. Requiere un solo proceso de backend: otro proceso no vería los
// cambios.
//
// Contador de generación (feature 006, R-02): cada cambio de la caché lo incrementa, aunque la
// caché todavía no esté cargada. Una carga que empezó antes de un cambio (por ejemplo, una
// revocación que borró un rostro mientras se leía la base) se descarta y se repite, para no
// reintroducir un rostro ya eliminado.
let cache = null;
let generation = 0;
const MAX_LOAD_ATTEMPTS = 3;

async function getCandidates(load = loadCandidates) {
  if (cache) return cache;
  for (let intento = 0; intento < MAX_LOAD_ATTEMPTS; intento += 1) {
    const inicio = generation;
    const candidatos = await load();
    if (generation === inicio) {
      cache = candidatos;
      return cache;
    }
  }
  // Demasiados cambios seguidos: se usa una lectura nueva de la base sin guardarla en la caché
  return loadCandidates();
}

export async function warmFaceCache() {
  const inicio = generation;
  const candidatos = await loadCandidates();
  if (generation === inicio) cache = candidatos;
}

export function clearFaceCache() {
  generation += 1;
  cache = null;
}

// Si la caché todavía no se cargó, la próxima identificación la carga completa desde la base
function cacheReplace(idCliente, muestras) {
  generation += 1;
  if (!cache) return;
  const id = Number(idCliente);
  cache = [...cache.filter((candidato) => candidato.id_cliente !== id), { id_cliente: id, muestras }];
}

function cacheRemove(idCliente) {
  generation += 1;
  if (!cache) return;
  const id = Number(idCliente);
  cache = cache.filter((candidato) => candidato.id_cliente !== id);
}

export async function hasActiveFace(idCliente) {
  return Boolean(await faceModel.findActiveStatusByClient(idCliente));
}

export async function getFaceStatus(idCliente) {
  if (!(await clientModel.findById(idCliente))) throw notFound('El cliente no existe.');
  return toStatus(await faceModel.findActiveStatusByClient(idCliente));
}

// Registra o reemplaza la información facial; devuelve { status, replaced }
export async function registerFace(idCliente, { muestras, version_modelo: versionModelo }, user) {
  const resultado = await withTransaction(async (connection) => {
    const cliente = await clientModel.lockById(idCliente, connection);
    if (!cliente) throw notFound('El cliente no existe.');
    if (cliente.estado !== 'activo') throw businessRule('El cliente está inactivo.');

    // Exige un consentimiento biométrico vigente de la versión vigente del aviso (feature 006, FR-008)
    const [biometrico, versionVigente] = await Promise.all([
      consentModel.findCurrentByClient(idCliente, 'datos_biometricos', connection),
      privacyNoticeModel.findCurrentVersion(connection),
    ]);
    if (!biometrico || biometrico.version !== versionVigente) {
      throw consentRequired('El cliente no ha autorizado el tratamiento de sus datos biométricos.');
    }

    // Un rostro no puede quedar asociado a dos clientes (FR-027)
    const otros = (await loadCandidates(connection)).filter((c) => c.id_cliente !== idCliente);
    const duplicado = muestras.some((muestra) => {
      const [first] = rankCandidates(muestra, otros);
      return first && first.similitud >= env.face.threshold;
    });
    if (duplicado) throw businessRule('Este rostro ya está registrado para otro cliente.');

    const anterior = await faceModel.lockActiveByClient(idCliente, connection);
    if (anterior) await faceModel.deactivate(anterior.id_rostro, connection);

    const id = await faceModel.insert(
      { id_cliente: idCliente, ...encryptSamples(muestras), version_modelo: versionModelo, registrado_por: user.id_usuario },
      connection,
    );
    const accion = anterior ? AUDIT_ACTIONS.FACE_REPLACE : AUDIT_ACTIONS.FACE_REGISTER;
    await record(connection, user, accion, 'rostros', id, `Cliente ${idCliente}`);

    return {
      status: toStatus(await faceModel.findActiveStatusByClient(idCliente, connection)),
      replaced: Boolean(anterior),
    };
  });
  // Solo después del commit: si la transacción falla, la caché no cambia
  if (versionModelo === FACE_MODEL_VERSION) cacheReplace(idCliente, muestras);
  else cacheRemove(idCliente);
  return resultado;
}

export async function deactivateFace(idCliente, user) {
  const resultado = await withTransaction(async (connection) => {
    const activo = await faceModel.lockActiveByClient(idCliente, connection);
    if (!activo) throw notFound('El cliente no tiene información facial activa.');
    await faceModel.deactivate(activo.id_rostro, connection);
    await record(connection, user, AUDIT_ACTIONS.FACE_DEACTIVATE, 'rostros', activo.id_rostro, `Cliente ${idCliente}`);
    return toStatus(null);
  });
  cacheRemove(idCliente);
  return resultado;
}

// Revoca el consentimiento biométrico y elimina físicamente toda la información facial del
// cliente en una sola transacción (feature 006, FR-013 a FR-016, R-01). Los accesos, pagos y
// membresías no dependen de "rostros", así que se conservan. recordAudit es inyectable solo para
// probar la reversión (no se puede reemplazar una función de un import * as en ES Modules).
export async function revokeBiometricConsent(idCliente, { motivo }, user, { recordAudit = record } = {}) {
  const resultado = await withTransaction(async (connection) => {
    const cliente = await clientModel.lockById(idCliente, connection);
    if (!cliente) throw notFound('El cliente no existe.');
    const vigente = await consentModel.lockCurrentByClient(idCliente, 'datos_biometricos', connection);
    if (!vigente) throw conflict('El cliente no tiene un consentimiento biométrico vigente.');

    await consentModel.revoke(vigente.id_consentimiento, { revocado_por: user.id_usuario, motivo }, connection);
    const eliminados = await faceModel.deleteByClient(idCliente, connection);
    await recordAudit(
      connection,
      user,
      AUDIT_ACTIONS.CONSENT_BIOMETRIC_REVOKE,
      'consentimientos',
      vigente.id_consentimiento,
      `Cliente ${idCliente}; motivo: ${motivo}`,
    );
    await recordAudit(
      connection,
      user,
      AUDIT_ACTIONS.FACE_DELETE,
      'clientes',
      idCliente,
      `Información facial eliminada; registros: ${eliminados}`,
    );

    const revocado = await consentModel.findById(vigente.id_consentimiento, connection);
    return { estado: 'revocado', revocado_en: revocado.revocado_en, registros_faciales_eliminados: eliminados };
  });
  // Solo después del commit: la persona deja de ser reconocida sin reiniciar (FR-015)
  cacheRemove(idCliente);
  return resultado;
}

// Identifica a un cliente en el punto de acceso. Devuelve { id_cliente, similitud }, con
// id_cliente null si no hay coincidencia válida; similitud es la mejor obtenida (para calibrar).
// loadCandidates es inyectable solo para que las pruebas reproduzcan una carga lenta (R-02).
export async function identify(descriptor, { loadCandidates: load = loadCandidates } = {}) {
  if (!descriptor) return { id_cliente: null, similitud: null };
  const candidatos = await getCandidates(load);
  const match = bestMatch(descriptor, candidatos, env.face);
  if (match) return match;
  const [first] = rankCandidates(descriptor, candidatos);
  return { id_cliente: null, similitud: first ? first.similitud : null };
}

