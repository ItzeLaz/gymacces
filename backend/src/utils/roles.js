// Roles fijos del sistema (FR-009)
export const ROLES = Object.freeze({
  ADMIN: 'administrador',
  RECEPTIONIST: 'recepcionista',
  TRAINER: 'entrenador',
  CLIENT: 'cliente',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

export const STAFF_ROLES = Object.freeze([ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.TRAINER]);

// El personal debe aceptar la versión vigente del aviso; el rol cliente nunca se bloquea
// (feature 006, FR-012 y Clarifications, pregunta 4)
export const isNoticePending = (user) => STAFF_ROLES.includes(user.rol) && !user.aviso_aceptado;
