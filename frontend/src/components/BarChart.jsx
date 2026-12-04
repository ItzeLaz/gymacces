import { useState } from 'react';

const BAR_WIDTH = 10;
const HEIGHT = 100;
// Con pocos días, cada barra conserva el ancho que tendría con MIN_SLOTS días: así no se estira
// hasta parecer un bloque. Las barras se reparten a lo ancho, centradas en su espacio.
export const MIN_SLOTS = 20;

// "2026-10-12" → "12 oct"
function shortDay(fecha) {
  const [year, month, day] = fecha.split('-').map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
    .replace('.', '');
}

// Gráfica de barras por día en SVG, sin dependencias (research R-01). Cada barra lleva su valor
// en texto y la tabla alternativa repite los datos para no depender del color (FR-011).
export default function BarChart({ title, data, format = (valor) => String(valor), className = '' }) {
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(...data.map((dia) => dia.valor), 0);
  const width = Math.max(data.length, MIN_SLOTS) * BAR_WIDTH;
  const slot = width / Math.max(data.length, 1);
  const barWidth = BAR_WIDTH - 2;
  const offset = (slot - barWidth) / 2;
  // Las fechas del eje quedan bajo la primera y la última barra
  const axisPadding = `0 ${((offset / width) * 100).toFixed(2)}%`;

  return (
    <figure className={`bar-chart ${className}`.trim()}>
      <figcaption>
        <span>{title}</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowTable((value) => !value)}>
          {showTable ? 'Ocultar datos' : 'Ver datos'}
        </button>
      </figcaption>
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={title}>
        {data.map((dia, index) => {
          const height = max === 0 ? 0 : (dia.valor / max) * (HEIGHT - 4);
          return (
            <rect
              key={dia.fecha}
              className="bar"
              x={index * slot + offset}
              y={HEIGHT - height}
              width={barWidth}
              height={height}
            >
              <title>{`${shortDay(dia.fecha)}: ${format(dia.valor)}`}</title>
            </rect>
          );
        })}
      </svg>
      {data.length > 0 && (
        <div className="bar-chart-axis" style={{ padding: axisPadding }}>
          <span>{shortDay(data[0].fecha)}</span>
          <span>{shortDay(data.at(-1).fecha)}</span>
        </div>
      )}
      {data.length === 0 && <p className="bar-chart-empty">Sin datos en este periodo.</p>}
      {showTable && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="col">Valor</th>
            </tr>
          </thead>
          <tbody>
            {data.map((dia) => (
              <tr key={dia.fecha}>
                <td>{shortDay(dia.fecha)}</td>
                <td>{format(dia.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
