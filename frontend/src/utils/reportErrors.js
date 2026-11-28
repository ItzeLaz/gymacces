import { ApiError } from '../api/client.js';

// Texto para mostrar cuando falla un reporte: los mensajes de validación del servidor si los hay
// (por ejemplo "La fecha inicial no puede ser posterior a la fecha final."), o el mensaje general.
export function reportErrorMessage(error) {
  if (error instanceof ApiError && error.details.length > 0) {
    return error.details.map((detail) => detail.message).join(' ');
  }
  return error?.message ?? 'Ocurrió un error inesperado. Intenta de nuevo más tarde.';
}
