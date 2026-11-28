import * as membershipsService from '../services/memberships.service.js';
import { sendData } from '../utils/response.js';

export async function listByClient(req, res) {
  sendData(res, await membershipsService.getClientMemberships(req.params.id, req.user));
}

export async function assign(req, res) {
  sendData(res, await membershipsService.assignMembership(req.params.id, req.validated, req.user), 201);
}

export async function renew(req, res) {
  sendData(res, await membershipsService.renewMembership(req.params.id, req.validated, req.user), 201);
}

export async function changeStatus(req, res) {
  sendData(res, await membershipsService.changeMembershipStatus(req.params.id, req.validated, req.user));
}

// Responde { data, meta } porque meta no es de paginación (contracts GET /memberships/expiring)
export async function expiring(req, res) {
  const { data, meta } = await membershipsService.listExpiring();
  res.status(200).json({ data, meta });
}
