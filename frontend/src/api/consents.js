import { apiRequest } from './client.js';

// Consentimientos de un cliente (feature 006, contracts/api.md)

export async function grantBiometricConsent(idCliente, version) {
  const { data } = await apiRequest(`/clients/${idCliente}/consents/biometric`, { method: 'POST', body: { version } });
  return data;
}

export async function revokeBiometricConsent(idCliente, motivo) {
  const { data } = await apiRequest(`/clients/${idCliente}/consents/biometric/revocation`, {
    method: 'POST',
    body: { motivo },
  });
  return data;
}

export async function getConsentHistory(idCliente) {
  const { data } = await apiRequest(`/clients/${idCliente}/consents`);
  return data;
}
