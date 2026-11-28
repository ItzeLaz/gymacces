// Origen del frontend permitido por CORS (feature 007, research R-10)

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

// Quita la barra final: el navegador envía el origen sin ella y CORS compara texto exacto
export function normalizeOrigin(origin) {
  return typeof origin === 'string' ? origin.trim().replace(/\/+$/, '') : origin;
}

// En producción el origen debe ser una URL HTTPS pública (no localhost)
export function isValidProductionOrigin(origin) {
  let url;
  try {
    url = new URL(normalizeOrigin(origin));
  } catch {
    return false;
  }
  return url.protocol === 'https:' && !LOCAL_HOSTS.has(url.hostname);
}
