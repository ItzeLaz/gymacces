import * as consentsService from '../services/consents.service.js';
import * as facesService from '../services/faces.service.js';
import { sendData } from '../utils/response.js';

// 201 si se registró uno nuevo, 200 si ya tenía uno vigente de la versión vigente
export async function grantBiometric(req, res) {
  const { creado, data } = await consentsService.grantBiometric(Number(req.params.id), req.validated.version, req.user);
  sendData(res, data, creado ? 201 : 200);
}

// La revocación vive en faces.service.js: borra la información facial y la retira de la caché
export async function revokeBiometric(req, res) {
  sendData(res, await facesService.revokeBiometricConsent(Number(req.params.id), req.validated, req.user));
}

export async function history(req, res) {
  sendData(res, await consentsService.getHistory(Number(req.params.id)));
}
