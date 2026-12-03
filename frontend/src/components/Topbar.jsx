import { forwardRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getMenu, initials, roleLabel } from './Sidebar.jsx';

// Pantallas que no están en el menú pero pertenecen a una sección
const EXTRA_SECTIONS = [
  { to: '/debts', label: 'Adeudos' },
  { to: '/membership-types', label: 'Membresías' },
];

// Nombre de la sección actual: la opción del menú del rol cuya ruta coincide con más precisión
// ("/clients/7/edit" → "Clientes"). Si ninguna coincide, se muestra la marca.
export function sectionTitle(pathname, rol) {
  if (pathname === '/') return 'Inicio';
  const candidatos = [...getMenu(rol), ...EXTRA_SECTIONS].filter(
    (item) => item.to !== '/' && (pathname === item.to || pathname.startsWith(`${item.to}/`)),
  );
  candidatos.sort((a, b) => b.to.length - a.to.length);
  return candidatos[0]?.label ?? 'GymAccess';
}

function MenuIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// Encabezado superior: sección actual y usuario con su rol. En pantallas angostas incluye el
// botón que abre el menú lateral. No lleva buscador ni notificaciones porque no existen en la API.
const Topbar = forwardRef(function Topbar({ menuOpen, onToggleMenu, sidebarId }, menuButtonRef) {
  const { user } = useAuth();
  const { pathname } = useLocation();

  return (
    <header className="topbar">
      <button
        ref={menuButtonRef}
        type="button"
        className="topbar-menu-button"
        aria-controls={sidebarId}
        aria-expanded={menuOpen}
        onClick={onToggleMenu}
      >
        <MenuIcon />
        <span className="visually-hidden">{menuOpen ? 'Cerrar menú' : 'Abrir menú'}</span>
      </button>
      <p className="topbar-title">{sectionTitle(pathname, user.rol)}</p>
      <div className="topbar-user">
        <span className="topbar-user-text">
          <span className="topbar-user-name">{user.nombre}</span>
          <span className="topbar-user-role">{roleLabel(user.rol)}</span>
        </span>
        <span className="avatar" aria-hidden="true">
          {initials(user.nombre)}
        </span>
      </div>
    </header>
  );
});

export default Topbar;
