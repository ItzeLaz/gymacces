// Clase visual de cada tipo de mensaje; cualquier tipo desconocido se muestra como éxito
const CLASSES = {
  success: 'message-success',
  error: 'message-error',
  warning: 'message-warning',
  info: 'message-info',
};

// Mensaje de resultado de una operación (FR-026). Los errores se anuncian de inmediato (alert);
// los demás tipos, de forma educada (status)
export default function Message({ type = 'success', children }) {
  if (!children) return null;
  const isError = type === 'error';
  return (
    <div className={`message ${CLASSES[type] ?? CLASSES.success}`} role={isError ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
