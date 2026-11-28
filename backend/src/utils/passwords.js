// Contraseña de desarrollo que no se acepta en producción (feature 007, FR-007)
const FORBIDDEN_PRODUCTION_PASSWORD = 'admin1234';

export function isForbiddenProductionPassword(password) {
  return typeof password === 'string' && password.toLowerCase() === FORBIDDEN_PRODUCTION_PASSWORD;
}
