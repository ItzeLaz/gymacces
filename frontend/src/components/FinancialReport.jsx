import { useState } from 'react';
import { getFinancialReport } from '../api/reports.js';
import Message from './Message.jsx';
import Money, { formatMoney } from './Money.jsx';
import Pagination from './Pagination.jsx';
import StatCard from './StatCard.jsx';
import { METHOD_LABELS } from './PaymentsSection.jsx';
import { formatDateTime, monthStartIso, todayIso } from '../utils/dates.js';
import { reportErrorMessage } from '../utils/reportErrors.js';

const number = new Intl.NumberFormat('es-MX');

// Pestaña "Ingresos" de la página de reportes (feature 005, historia 1).
// `renderActions` recibe el reporte generado para dibujar los botones de exportación (historia 4).
export default function FinancialReport({ renderActions }) {
  const [desde, setDesde] = useState(monthStartIso());
  const [hasta, setHasta] = useState(todayIso());
  const [metodo, setMetodo] = useState('');
  const [filtros, setFiltros] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async (params, page) => {
    setLoading(true);
    setError('');
    try {
      const { data, meta } = await getFinancialReport({ ...params, page });
      setReport({ data, meta });
      setFiltros(params);
    } catch (err) {
      // Sin totales a medias: si falla, no se muestra un reporte anterior con otros filtros
      setReport(null);
      setError(reportErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    load({ desde, hasta, metodo_pago: metodo }, 1);
  };

  const data = report?.data;
  const meta = report?.meta;

  return (
    <div>
      <form className="filters filters-card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="fin-desde">Desde</label>
          <input id="fin-desde" type="date" value={desde} onChange={(event) => setDesde(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="fin-hasta">Hasta</label>
          <input id="fin-hasta" type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="fin-metodo">Método de pago</label>
          <select id="fin-metodo" value={metodo} onChange={(event) => setMetodo(event.target.value)}>
            <option value="">Todos</option>
            {Object.entries(METHOD_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn" disabled={loading}>
          Generar reporte financiero
        </button>
      </form>

      <Message type="error">{error}</Message>
      {loading && (
        <p className="state-loading" role="status">
          Generando el reporte…
        </p>
      )}

      {data && (
        <>
          <div className="actions report-actions" aria-label="Exportar reporte">{renderActions?.({ filtros, data, meta })}</div>

          <div className="stat-grid">
            <StatCard title="Total de ingresos" value={formatMoney(data.total)} detail={`${number.format(data.cantidad)} pagos`} />
          </div>

          {meta.total === 0 ? (
            <p className="state-empty" role="status">
              No hay registros para este periodo.
            </p>
          ) : (
            <>
              <h2>Por método de pago</h2>
              <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Método</th>
                    <th scope="col">Pagos</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.por_metodo.map((fila) => (
                    <tr key={fila.metodo_pago}>
                      <td>{METHOD_LABELS[fila.metodo_pago] ?? fila.metodo_pago}</td>
                      <td>{number.format(fila.cantidad)}</td>
                      <td>{formatMoney(fila.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <h2>Por tipo de membresía</h2>
              <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Tipo</th>
                    <th scope="col">Pagos</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.por_tipo.map((fila) => (
                    <tr key={fila.id_tipo_membresia}>
                      <td>{fila.tipo}</td>
                      <td>{number.format(fila.cantidad)}</td>
                      <td>{formatMoney(fila.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <h2>Detalle de pagos</h2>
              <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Fecha y hora</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Método</th>
                    <th scope="col">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {data.detalle.map((pago) => (
                    <tr key={pago.id_pago}>
                      <td>{formatDateTime(pago.fecha_pago)}</td>
                      <td>
                        {pago.cliente.nombre} {pago.cliente.apellido}
                      </td>
                      <td>{pago.tipo ?? '—'}</td>
                      <td>{METHOD_LABELS[pago.metodo_pago] ?? pago.metodo_pago}</td>
                      <td>
                        <Money value={pago.monto} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              <Pagination page={meta.page} limit={meta.limit} total={meta.total} onChange={(page) => load(filtros, page)} />
            </>
          )}
        </>
      )}
    </div>
  );
}
