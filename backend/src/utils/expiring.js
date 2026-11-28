import { addDays, daysBetween } from './dates.js';

// Definición única de "membresía por vencer": de hoy a hoy + 5 días, ambos incluidos
// (feature 005, FR-008 y FR-016, research R-08). La usan el dashboard, las alertas y la ficha del cliente.
export const EXPIRING_WINDOW_DAYS = 5;

// Última fecha de fin que todavía cuenta como "por vencer"
export function expiringLimit(hoy) {
  return addDays(hoy, EXPIRING_WINDOW_DAYS);
}

// Días que faltan para la fecha de fin; 0 significa que vence hoy
export function daysLeft(hoy, fechaFin) {
  return daysBetween(hoy, fechaFin);
}
