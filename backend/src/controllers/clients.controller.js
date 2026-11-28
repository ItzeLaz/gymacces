import * as clientsService from '../services/clients.service.js';
import { getPagination, sendData, sendList } from '../utils/response.js';

export async function list(req, res) {
  const { search, estado, consentimiento } = req.validatedQuery;
  const { data, meta } = await clientsService.listClients(
    { search, estado, consentimiento, ...getPagination(req.validatedQuery) },
    req.user.rol,
  );
  sendList(res, data, meta);
}

export async function getById(req, res) {
  sendData(res, await clientsService.getClient(req.params.id, req.user.rol));
}

export async function me(req, res) {
  sendData(res, await clientsService.getOwnProfile(req.user));
}

// Separa la aceptación del aviso de los datos del cliente (feature 006)
function splitConsent({ acepta_aviso, version_aviso, ...datos }) {
  return { datos, consentimiento: { acepta_aviso, version_aviso } };
}

export async function create(req, res) {
  const { datos, consentimiento } = splitConsent(req.validated);
  sendData(res, await clientsService.createClient(datos, consentimiento, req.user), 201);
}

export async function update(req, res) {
  const { datos, consentimiento } = splitConsent(req.validated);
  sendData(res, await clientsService.updateClient(req.params.id, datos, consentimiento, req.user));
}

export async function changeStatus(req, res) {
  sendData(res, await clientsService.changeClientStatus(req.params.id, req.validated.estado));
}
