import { useState } from 'react';
import { getAccessReport } from '../api/reports.js';
import { listClients } from '../api/clients.js';
import Message from './Message.jsx';
import Pagination from './Pagination.jsx';
import StatCard from './StatCard.jsx';
import { ACCESS_REASON_LABELS } from '../utils/accessReasons.js';
import { formatDateTime, monthStartIso, todayIso } from '../utils/dates.js';
import { reportErrorMessage } from '../utils/reportErrors.js';

const number = new Intl.NumberFormat('es-MX');
const RESULT_LABELS = { autorizado: 'Autorizado', rechazado: 'Rechazado' };

// 7 → "07:00–07:59"
export function hourRange(hora) {
  const hh = String(hora).padStart(2, '0');
  return `${hh}:00–${hh}:59`;
}

// Pestaña "Accesos" de la página de reportes (feature 005, historia 2)
export default function AccessReport({ renderActions }) {
  const [desde, setDesde] = useState(monthStartIso());
  const [hasta, setHasta] = useState(todayIso());
  const [resultado, setResultado] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [opciones, setOpciones] = useState([]);
  const [cliente, setCliente] = useState('');
  const [filtros, setFiltros] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const searchClients = async () => {
    setError('');
    try {
      const { data } = await listClients({ search: busqueda, limit: 10 });
      setOpciones(data);
      setCliente(data[0] ? String(data[0].id_cliente) : '');
    } catch (err) {
      setError(reportErrorMessage(err));
    }
  };

  const load = async (params, page) => {
    setLoading(true);
    setError('');
    try {
      const { data, meta } = await getAccessReport({ ...params, page });
      setReport({ data, meta });
      setFiltros(params);
    } catch (err) {
      setReport(null);
      setError(reportErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    load({ desde, hasta, id_cliente: cliente, resultado }, 1);
  };

  const data = report?.data;
  const meta = report?.meta;

  return (
    <div>
      <form className="filters filters-card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="acc-desde">Desde</label>
          <input id="acc-desde" type="date" value={desde} onChange={(event) => setDesde(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="acc-hasta">Hasta</label>
          <input id="acc-hasta" type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="acc-busqueda">Buscar cliente</label>
          <input
            id="acc-busqueda"
            type="search"
            value={busqueda}
            placeholder="Nombre, apellido o correo"
            onChange={(event) => setBusqueda(event.target.value)}
          />
        </div>
        <button type="button" className="btn btn-secondary" onClick={searchClients}>
          Buscar
        </button>
        <div className="field">
          <label htmlFor="acc-cliente">Cliente</label>
          <select id="acc-cliente" value={cliente} onChange={(event) => setCliente(event.target.value)}>
            <option value="">Todos</option>
            {opciones.map((opcion) => (
              <option key={opcion.id_cliente} value={opcion.id_cliente}>
                {opcion.nombre} {opcion.apellido}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="acc-resultado">Resultado</label>
          <select id="acc-resultado" value={resultado} onChange={(event) => setResultado(event.target.value)}>
            <option value="">Todos</option>
            {Object.entries(RESULT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn" disabled={loading}>
          Generar reporte de accesos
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
            <StatCard title="Total de accesos" value={number.format(data.totales.total)} />
            <StatCard title="Accesos autorizados" value={number.format(data.totales.autorizados)} />
            <StatCard title="Accesos rechazados" value={number.format(data.totales.rechazados)} />
          </div>

          {meta.total === 0 ? (
            <p className="state-empty" role="status">
              No hay registros para este periodo.
            </p>
          ) : (
            <>
              <h2>Rechazos por motivo</h2>
              <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Motivo</th>
                    <th scope="col">Rechazos</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rechazos_por_motivo.map((fila) => (
                    <tr key={fila.motivo}>
                      <td>{ACCESS_REASON_LABELS[fila.motivo] ?? fila.motivo}</td>
                      <td>{number.format(fila.cantidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <h2 id="acc-por-hora">Accesos por hora</h2>
              <div className="table-wrap">
              <table className="table" aria-labelledby="acc-por-hora">
                <thead>
                  <tr>
                    <th scope="col">Franja</th>
                    <th scope="col">Accesos</th>
                    <th scope="col">Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {data.por_hora.map((franja) => (
                    <tr key={franja.hora} className={franja.pico ? 'row-highlight' : undefined}>
                      <td>{hourRange(franja.hora)}</td>
                      <td>{number.format(franja.cantidad)}</td>
                      <td>{franja.pico ? <strong>Hora pico</strong> : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <h2>Detalle de accesos</h2>
              <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Fecha y hora</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Resultado</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.detalle.map((acceso) => (
                    <tr key={acceso.id_acceso}>
                      <td>{formatDateTime(acceso.fecha_hora)}</td>
                      <td>{acceso.cliente ? `${acceso.cliente.nombre} ${acceso.cliente.apellido}` : 'No identificado'}</td>
                      <td>{RESULT_LABELS[acceso.resultado] ?? acceso.resultado}</td>
                      <td>{acceso.motivo ? ACCESS_REASON_LABELS[acceso.motivo] ?? acceso.motivo : '—'}</td>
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
