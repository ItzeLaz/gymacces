import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getExpiringMemberships } from '../api/memberships.js';
import Message from './Message.jsx';
import { formatDay } from '../utils/dates.js';

// "Vence hoy", "1 día" o "N días" (feature 005, historia 3)
export function daysLeftLabel(dias) {
  if (dias === 0) return 'Vence hoy';
  return dias === 1 ? '1 día' : `${dias} días`;
}

// Panel de membresías que vencen en los próximos 5 días, para la recepción y el administrador
export default function ExpiringAlerts() {
  const [alertas, setAlertas] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    getExpiringMemberships()
      .then(({ data }) => vigente && setAlertas(data))
      .catch((err) => vigente && setError(err.message));
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <section className="card expiring-alerts" aria-labelledby="expiring-title">
      <h2 id="expiring-title">Alertas de vencimiento próximo</h2>
      <Message type="error">{error}</Message>
      {!alertas && !error && <p>Cargando alertas…</p>}
      {alertas?.length === 0 && <p role="status">No hay membresías por vencer en los próximos 5 días</p>}
      {alertas?.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th scope="col">Teléfono</th>
              <th scope="col">Membresía</th>
              <th scope="col">Termina</th>
              <th scope="col">Días restantes</th>
            </tr>
          </thead>
          <tbody>
            {alertas.map((alerta) => (
              <tr key={alerta.id_cliente} className="row-warning">
                <td>
                  <Link to={`/clients/${alerta.id_cliente}`}>
                    {alerta.nombre} {alerta.apellido}
                  </Link>
                </td>
                <td>{alerta.telefono ?? 'Sin teléfono'}</td>
                <td>{alerta.tipo}</td>
                <td>{formatDay(alerta.fecha_fin)}</td>
                <td>{daysLeftLabel(alerta.dias_restantes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
