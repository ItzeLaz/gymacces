import { useState } from 'react';
import { exportAccessReport, exportFinancialReport } from '../api/reports.js';
import Message from './Message.jsx';
import { accessCsv, csvBlob, financialCsv } from '../utils/csv.js';
import { downloadBlob, reportFilename } from '../utils/download.js';
import { reportErrorMessage } from '../utils/reportErrors.js';

// Mismo límite que el servidor (FR-007): por encima, el CSV se rechaza
export const CSV_DETAIL_LIMIT = 100000;
const TOO_MANY_ROWS = 'El reporte tiene demasiados registros para exportar. Reduce el periodo.';

const REPORTS = {
  ingresos: {
    request: exportFinancialReport,
    csv: financialCsv,
    pdf: async (data, meta) => (await import('../utils/reportPdf.js')).buildFinancialPdf(data, meta),
  },
  accesos: {
    request: exportAccessReport,
    csv: accessCsv,
    pdf: async (data, meta) => (await import('../utils/reportPdf.js')).buildAccessPdf(data, meta),
  },
};

// Ícono de descarga; es decorativo porque el texto del botón ya dice qué hace
function DownloadIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Botones "Exportar PDF" y "Exportar CSV" de un reporte ya generado (feature 005, historia 4).
// Si la sesión expira (401), apiRequest avisa a AuthContext y aquí no se descarga nada.
export default function ExportButtons({ tipo, filtros, meta }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const sinRegistros = meta.total === 0;
  const csvDemasiado = meta.total > CSV_DETAIL_LIMIT;

  const exportar = async (formato) => {
    const report = REPORTS[tipo];
    setBusy(formato);
    setError('');
    try {
      const { data, meta: exportMeta } = await report.request({ ...filtros, formato });
      const blob = formato === 'pdf' ? await report.pdf(data, exportMeta) : csvBlob(report.csv(data));
      downloadBlob(blob, reportFilename(tipo, filtros.desde, filtros.hasta, formato));
    } catch (err) {
      setError(reportErrorMessage(err));
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <button type="button" className="btn btn-secondary" disabled={sinRegistros || Boolean(busy)} onClick={() => exportar('pdf')}>
        <DownloadIcon />
        {busy === 'pdf' ? 'Generando PDF…' : 'Exportar PDF'}
      </button>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={sinRegistros || csvDemasiado || Boolean(busy)}
        onClick={() => exportar('csv')}
      >
        <DownloadIcon />
        {busy === 'csv' ? 'Generando CSV…' : 'Exportar CSV'}
      </button>
      {csvDemasiado && <p className="field-hint">{TOO_MANY_ROWS}</p>}
      <Message type="error">{error}</Message>
    </>
  );
}
