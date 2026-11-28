import * as privacyNoticeService from '../services/privacyNotice.service.js';
import { sendData } from '../utils/response.js';

export async function getCurrent(req, res) {
  sendData(res, await privacyNoticeService.getCurrentNotice());
}

// 201 con una aceptación nueva, 200 si ya había aceptado la versión vigente
export async function accept(req, res) {
  const { creado, data } = await privacyNoticeService.acceptAsStaff(req.user, req.validated.version);
  sendData(res, data, creado ? 201 : 200);
}
