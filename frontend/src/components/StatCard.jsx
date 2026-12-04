// Indicador del dashboard: el valor siempre se muestra en texto (FR-011).
// `tone` (warning, error, success) solo cambia el color de la franja superior; el título del
// indicador es el que dice qué significa la cifra.
export default function StatCard({ title, value, detail, tone }) {
  return (
    <div className={`stat-card${tone ? ` stat-card-${tone}` : ''}`}>
      <p className="stat-title">{title}</p>
      <p className="stat-value">{value}</p>
      {detail && <p className="stat-detail">{detail}</p>}
    </div>
  );
}
