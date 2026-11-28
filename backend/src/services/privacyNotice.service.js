import * as privacyNoticeModel from '../models/privacyNotice.model.js';
import { notFound } from '../utils/AppError.js';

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
