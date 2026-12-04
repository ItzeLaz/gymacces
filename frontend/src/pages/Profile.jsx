import { useEffect, useState } from 'react';
import { getMyProfile } from '../api/clients.js';
import Message from '../components/Message.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDate } from './ClientDetail.jsx';
import { membershipBadge } from '../components/MembershipsSection.jsx';
import { formatDateTime, formatDay } from '../utils/dates.js';
import Money from '../components/Money.jsx';
import { METHOD_LABELS } from '../components/PaymentsSection.jsx';
import OwnAccesses from '../components/OwnAccesses.jsx';

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyProfile()
      .then(setProfile)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <Message type="error">{error}</Message>;
  if (!profile) return <p className="state-loading">Cargando tu información…</p>;

  const { cliente, membresia, pagos = [], adeudo = '0.00' } = profile;

  return (
    <section className="detail-page">
      <div className="page-title">
        <div>
          <h1>Mi información</h1>
          <p>Tus datos, tu membresía, tus pagos y tus accesos al gimnasio.</p>
        </div>
      </div>

      <section className="card" aria-labelledby="profile-data-title">
        <h2 id="profile-data-title">Datos personales</h2>
        <dl className="details-list">
          <dt>Nombre</dt>
          <dd>
            {cliente.nombre} {cliente.apellido}
          </dd>
          <dt>Correo</dt>
          <dd>{cliente.correo ?? '—'}</dd>
          <dt>Teléfono</dt>
          <dd>{cliente.telefono}</dd>
          <dt>Dirección</dt>
          <dd>{cliente.direccion ?? '—'}</dd>
          <dt>Fecha de registro</dt>
          <dd>{formatDate(cliente.fecha_registro)}</dd>
          <dt>Estado</dt>
          <dd>
            <StatusBadge estado={cliente.estado} />
          </dd>
        </dl>
      </section>

      <section className="card" aria-labelledby="profile-membership-title">
        <h2 id="profile-membership-title">Membresía</h2>
        {membresia ? (
          <dl className="details-list">
            <dt>Tipo</dt>
            <dd>{membresia.tipo.nombre}</dd>
            <dt>Periodo</dt>
            <dd>
              {formatDay(membresia.fecha_inicio)} al {formatDay(membresia.fecha_fin)}
            </dd>
            <dt>Estado</dt>
            <dd>
              <StatusBadge estado={membershipBadge(membresia)} />
            </dd>
          </dl>
        ) : (
          <p className="state-empty">No tienes una membresía registrada.</p>
        )}
      </section>

      <section className="card" aria-labelledby="profile-payments-title">
        <div className="page-title">
          <h2 id="profile-payments-title">Pagos</h2>
          <p className="page-summary">
            <strong>Adeudo:</strong> <Money value={adeudo} />
          </p>
        </div>
        {pagos.length === 0 ? (
          <p className="state-empty">No tienes pagos registrados.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Monto</th>
                  <th scope="col">Método</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {pagos.map((pago) => (
                  <tr key={pago.id_pago}>
                    <td>{formatDateTime(pago.fecha_pago)}</td>
                    <td>
                      <Money value={pago.monto} />
                    </td>
                    <td>{METHOD_LABELS[pago.metodo_pago] ?? pago.metodo_pago}</td>
                    <td>
                      <StatusBadge estado={pago.estado} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="detail-sections">
        <OwnAccesses />
      </div>
    </section>
  );
}
