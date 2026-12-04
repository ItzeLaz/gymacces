import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '../api/dashboard.js';
import Message from '../components/Message.jsx';
import { useCurrentUser } from '../context/AuthContext.jsx';
import { formatMoney } from '../components/Money.jsx';
import BarChart from '../components/BarChart.jsx';
import StatCard from '../components/StatCard.jsx';
import { ACCESS_REASON_LABELS as REASON_LABELS } from '../utils/accessReasons.js';
import { addDays, formatDateTime, formatDay, todayIso } from '../utils/dates.js';

const number = new Intl.NumberFormat('es-MX');

const PERIODS = [
  { value: 'hoy', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: 'mes', label: 'Mes en curso' },
  { value: 'rango', label: 'Rango de fechas' },
];

const MAX_RANGE_DAYS = 366;

// Misma regla que el servidor: inicio no posterior al fin y como máximo 366 días (FR-008)
export function validateRange(desde, hasta) {
  if (!desde || !hasta) return 'Indica la fecha inicial y la final del rango.';
  if (desde > hasta) return 'La fecha inicial no puede ser posterior a la final.';
  if (addDays(desde, MAX_RANGE_DAYS) < hasta) return `El rango de fechas no puede superar ${MAX_RANGE_DAYS} días.`;
  return '';
}

// Sin ningún registro en el gimnasio (FR-013)
function isEmpty(data) {
  return (
    data.clientes.activos + data.clientes.inactivos === 0 &&
    data.pagos.cantidad === 0 &&
    data.accesos.autorizados + data.accesos.rechazados === 0 &&
    data.rechazos_recientes.length === 0
  );
}

// Dashboard administrativo: solo resumen, sin datos sensibles (FR-002 a FR-007, FR-012)
export default function Dashboard() {
  const user = useCurrentUser();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState('mes');
  const [desde, setDesde] = useState(addDays(todayIso(), -29));
  const [hasta, setHasta] = useState(todayIso());

  // Si falla un cambio de periodo, se conservan las cifras anteriores (historia 2, escenario 3)
  const load = useCallback(async (query = {}) => {
    setLoading(true);
    setError('');
    try {
      setData(await getDashboard(query));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const changePeriod = (value) => {
    setPeriodo(value);
    if (value !== 'rango') load({ periodo: value });
  };

  const applyRange = (event) => {
    event.preventDefault();
    const rangeError = validateRange(desde, hasta);
    if (rangeError) {
      setError(rangeError);
      return;
    }
    load({ periodo: 'rango', desde, hasta });
  };

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <p className="state-loading">Cargando el dashboard…</p>;
  if (error && !data) return <Message type="error">{error}</Message>;
  if (!data) return null;

  const resuelto = data.periodo;
  const motivos = Object.entries(data.accesos.rechazos_por_motivo);
  const maxMotivo = Math.max(...motivos.map(([, total]) => total), 0);

  return (
    <section className="dashboard">
      <div className="page-title">
        <div>
          <h1>Dashboard</h1>
          <p>
            {user ? `Hola, ${user.nombre}. ` : ''}Resumen del gimnasio del {formatDay(resuelto.desde)} al{' '}
            {formatDay(resuelto.hasta)}
            {loading && ' · Actualizando…'}
          </p>
        </div>
        <div className="page-actions">
          <form className="filters filters-inline" onSubmit={applyRange}>
            <div className="field">
              <label htmlFor="dash-periodo">Periodo</label>
              <select id="dash-periodo" value={periodo} onChange={(event) => changePeriod(event.target.value)}>
                {PERIODS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            {periodo === 'rango' && (
              <>
                <div className="field">
                  <label htmlFor="dash-desde">Desde</label>
                  <input id="dash-desde" type="date" value={desde} onChange={(event) => setDesde(event.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="dash-hasta">Hasta</label>
                  <input id="dash-hasta" type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} />
                </div>
                <button type="submit" className="btn" disabled={loading}>
                  Aplicar
                </button>
              </>
            )}
          </form>
          <Link to="/reports" className="btn btn-secondary">
            Ver reportes
          </Link>
        </div>
      </div>

      <Message type="error">{error}</Message>
      {isEmpty(data) && (
        <p className="state-empty" role="status">
          Todavía no hay datos para mostrar.
        </p>
      )}

      <h2 className="section-title">Indicadores principales</h2>
      <div className="stat-grid stat-grid-main">
        <StatCard
          title="Clientes activos"
          value={number.format(data.clientes.activos)}
          detail={`${number.format(data.clientes.inactivos)} inactivos`}
        />
        <StatCard
          title="Ingresos"
          value={formatMoney(data.pagos.ingresos)}
          detail={`${number.format(data.pagos.cantidad)} pagos en el periodo`}
          tone="success"
        />
        <StatCard
          title="Clientes con membresía por vencer"
          value={number.format(data.membresias.por_vencer)}
          detail="En los próximos 5 días, sin renovación"
          tone="warning"
        />
        <StatCard
          title="Accesos autorizados"
          value={number.format(data.accesos.autorizados)}
          detail="En el periodo"
        />
      </div>

      <h2 className="section-title">Membresías, adeudos y rechazos</h2>
      <div className="stat-grid">
        <StatCard title="Clientes con membresía vigente" value={number.format(data.membresias.vigentes)} tone="success" />
        <StatCard title="Clientes con membresía vencida" value={number.format(data.membresias.vencidas)} tone="error" />
        <StatCard title="Adeudo total" value={formatMoney(data.adeudo_total)} detail="Saldo pendiente actual" tone="warning" />
        <StatCard
          title="Accesos rechazados"
          value={number.format(data.accesos.rechazados)}
          detail="En el periodo"
          tone="error"
        />
      </div>

      <h2 className="section-title">Evolución diaria</h2>
      <div className="chart-grid">
        <BarChart
          title="Ingresos por día"
          className="bar-chart-wide"
          data={data.tendencia.map((dia) => ({ fecha: dia.fecha, valor: Number(dia.ingresos) }))}
          format={formatMoney}
        />
        <BarChart
          title="Accesos autorizados por día"
          data={data.tendencia.map((dia) => ({ fecha: dia.fecha, valor: dia.autorizados }))}
          format={(valor) => number.format(valor)}
        />
        <BarChart
          title="Accesos rechazados por día"
          data={data.tendencia.map((dia) => ({ fecha: dia.fecha, valor: dia.rechazados }))}
          format={(valor) => number.format(valor)}
        />
      </div>

      <div className="dashboard-panels">
        <section className="card" aria-labelledby="dash-por-vencer">
          <h2 id="dash-por-vencer">Membresías por vencer</h2>
          {data.por_vencer.length === 0 ? (
            <p className="state-empty">No hay membresías por vencer en los próximos 5 días.</p>
          ) : (
            <div className="table-wrap">
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th scope="col">Cliente</th>
                    <th scope="col">Membresía</th>
                    <th scope="col">Termina</th>
                  </tr>
                </thead>
                <tbody>
                  {data.por_vencer.map((fila) => (
                    <tr key={fila.id_cliente}>
                      <td>
                        <Link to={`/clients/${fila.id_cliente}`}>
                          {fila.nombre} {fila.apellido}
                        </Link>
                      </td>
                      <td>{fila.tipo}</td>
                      <td>{formatDay(fila.fecha_fin)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Cada motivo lleva su nombre y su número en texto; la barra solo compara tamaños */}
        <section className="card" aria-labelledby="dash-motivos">
          <h2 id="dash-motivos">Rechazos por motivo</h2>
          <ul className="meter-list">
            {motivos.map(([motivo, total]) => (
              <li key={motivo}>
                <span className="meter-label">{REASON_LABELS[motivo] ?? motivo}</span>
                <span className="meter-value">{number.format(total)}</span>
                <span className="meter-track" aria-hidden="true">
                  <span className="meter-fill" style={{ width: `${maxMotivo === 0 ? 0 : (total / maxMotivo) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card dashboard-recent" aria-labelledby="dash-rechazos">
        <h2 id="dash-rechazos">Rechazos recientes</h2>
        {data.rechazos_recientes.length === 0 ? (
          <p className="state-empty">No hay accesos rechazados.</p>
        ) : (
          <div className="table-wrap">
            <table className="table table-compact">
              <thead>
                <tr>
                  <th scope="col">Fecha y hora</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {data.rechazos_recientes.map((fila) => (
                  <tr key={fila.id_acceso}>
                    <td>{formatDateTime(fila.fecha_hora)}</td>
                    <td>{fila.cliente ? `${fila.cliente.nombre} ${fila.cliente.apellido}` : 'No identificado'}</td>
                    <td>
                      <span className="badge badge-rechazado">{REASON_LABELS[fila.motivo] ?? fila.motivo}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
