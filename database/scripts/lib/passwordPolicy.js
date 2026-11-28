// Regla de la contraseña de producción (feature 007, FR-005, data-model "Contraseña de producción").
// Devuelve null si es válida o el mensaje en español si no.

const FORBIDDEN = 'admin1234';

export function checkProductionPassword(password) {
  // Primero la de desarrollo, para que el mensaje explique por qué no sirve
  if (typeof password === 'string' && password.toLowerCase() === FORBIDDEN) {
    return 'Esa contraseña es la de desarrollo y no se permite en producción.';
  }
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    // bcrypt ignora a partir del byte 73, y una tilde ocupa 2 bytes
    return 'La contraseña debe tener al menos 12 caracteres y no más de 72 bytes.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return 'La contraseña debe incluir una mayúscula, una minúscula y un número.';
  }
  return null;
}
