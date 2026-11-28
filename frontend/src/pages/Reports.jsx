import { useState } from 'react';
import AccessReport from '../components/AccessReport.jsx';
import ExportButtons from '../components/ExportButtons.jsx';
import FinancialReport from '../components/FinancialReport.jsx';

const TABS = [
  { value: 'ingresos', label: 'Ingresos' },
  { value: 'accesos', label: 'Accesos' },
];

// Reportes del administrador (feature 005): ingresos y accesos de un periodo, con exportación
export default function Reports() {
  const [tab, setTab] = useState('ingresos');

  return (
    <section>
      <div className="page-title">
        <h1>Reportes</h1>
        <p>Consulta los ingresos y los accesos de un periodo y expórtalos a PDF o CSV.</p>
      </div>

      <div className="tabs" role="tablist" aria-label="Tipo de reporte">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={`tab-${item.value}`}
            aria-selected={tab === item.value}
            aria-controls={`panel-${item.value}`}
            className={`tab ${tab === item.value ? 'tab-active' : ''}`}
            onClick={() => setTab(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'ingresos' && (
          <FinancialReport renderActions={({ filtros, meta }) => <ExportButtons tipo="ingresos" filtros={filtros} meta={meta} />} />
        )}
        {tab === 'accesos' && (
          <AccessReport renderActions={({ filtros, meta }) => <ExportButtons tipo="accesos" filtros={filtros} meta={meta} />} />
        )}
      </div>
    </section>
  );
}
