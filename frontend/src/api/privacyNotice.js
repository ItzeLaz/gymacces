import { apiRequest } from './client.js';

// El aviso vigente es público: se consulta sin token (FR-001)
export async function getPrivacyNotice() {
  const { data } = await apiRequest('/privacy-notice', { token: null });
  return data;
}

// Aceptación del aviso por el personal (US5)
export async function acceptPrivacyNotice(version) {
  const { data } = await apiRequest('/privacy-notice/acceptance', { method: 'POST', body: { version } });
  return data;
}
