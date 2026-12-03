import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getMenu, roleLabel } from '../components/Sidebar.jsx';
import Dashboard from './Dashboard.jsx';
import ExpiringAlerts from '../components/ExpiringAlerts.jsx';

// Roles que ven las alertas de vencimiento próximo (feature 005, FR-008)
const SEES_ALERTS = ['administrador', 'recepcionista'];

export default function Home() {
  const { user } = useAuth();
  // El administrador inicia en el dashboard (FR-014), con las alertas arriba (feature 005)
  if (user.rol === 'administrador') {
    return (
      <>
        <ExpiringAlerts />
        <Dashboard />
      </>
    );
  }
  const shortcuts = getMenu(user.rol).filter((item) => item.to !== '/');

  return (
    <>
      {SEES_ALERTS.includes(user.rol) && <ExpiringAlerts />}
      <div className="card">
        <h1>Hola, {user.nombre}</h1>
        <p>Rol: {roleLabel(user.rol)}</p>
        {shortcuts.length > 0 && (
          <div className="actions">
            {shortcuts.map((item) => (
              <Link key={item.to} to={item.to} className="btn">
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
