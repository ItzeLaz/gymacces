import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getMenu, MenuIcon, roleLabel } from '../components/Sidebar.jsx';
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
      <div className="page-title">
        <div>
          <h1>Hola, {user.nombre}</h1>
          <p>Rol: {roleLabel(user.rol)}</p>
        </div>
      </div>
      {shortcuts.length > 0 && (
        <nav aria-label="Accesos directos">
          <ul className="shortcut-grid">
            {shortcuts.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="shortcut-card">
                  <MenuIcon to={item.to} className="shortcut-icon" />
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
