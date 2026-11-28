import { withTransaction } from '../config/db.js';
import * as consentModel from '../models/consent.model.js';
import * as privacyNoticeModel from '../models/privacyNotice.model.js';
import * as userModel from '../models/user.model.js';
import { noticeOutdated, notFound } from '../utils/AppError.js';
import { AUDIT_ACTIONS, record } from './audit.service.js';

// Aviso de privacidad público (feature 006, research R-03 y R-04)

const PLACEHOLDER = '[Responsable por configurar]';

// Se lee en cada llamada (no del objeto congelado de config/env.js) para que el cambio de las
// variables se refleje sin reiniciar y las pruebas puedan cubrir los dos casos (R-04)
function controllerData() {
  const limpiar = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim() : null);
  return {
    nombre: limpiar(process.env.PRIVACY_CONTROLLER_NAME),
    domicilio: limpiar(process.env.PRIVACY_CONTROLLER_ADDRESS),
  };
}

export async function getCurrentNotice() {
  const aviso = await privacyNoticeModel.findCurrent();
  if (!aviso) throw notFound('No hay un aviso de privacidad vigente.');
  const { nombre, domicilio } = controllerData();
  const texto = aviso.texto
    .replaceAll('{{RESPONSABLE_NOMBRE}}', nombre ?? PLACEHOLDER)
    .replaceAll('{{RESPONSABLE_DOMICILIO}}', domicilio ?? PLACEHOLDER);
  return {
    version: aviso.version,
    vigente_desde: aviso.vigente_desde,
    texto,
    responsable_configurado: Boolean(nombre && domicilio),
  };
}

// Aceptación del aviso vigente por un usuario del personal (US5). Si ya aceptó esa versión,
// devuelve la existente; si aceptó otra, la anterior queda reemplazada. Devuelve { creado, data }.
export async function acceptAsStaff(user, version) {
  return withTransaction(async (connection) => {
    await userModel.lockById(user.id_usuario, connection);
    const vigente = await privacyNoticeModel.findCurrentVersion(connection);
    if (!vigente || version !== vigente) throw noticeOutdated();

    const actual = await consentModel.lockCurrentByUser(user.id_usuario, connection);
    if (actual?.version === version) {
      return { creado: false, data: { version: actual.version, aceptado_en: actual.aceptado_en } };
    }
    if (actual) await consentModel.markReplaced(actual.id_consentimiento, connection);

    const id = await consentModel.insert(
      { id_usuario: user.id_usuario, tipo: 'datos_personales', version, registrado_por: user.id_usuario },
      connection,
    );
    await record(connection, user, AUDIT_ACTIONS.NOTICE_STAFF_ACCEPT, 'consentimientos', id, `Usuario ${user.id_usuario}; aviso ${version}`);
    const nuevo = await consentModel.findById(id, connection);
    return { creado: true, data: { version: nuevo.version, aceptado_en: nuevo.aceptado_en } };
  });
}
