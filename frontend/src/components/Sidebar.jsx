import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const ROLE_LABELS = {
  administrador: 'Administrador',
  recepcionista: 'Recepcionista',
  entrenador: 'Entrenador',
  cliente: 'Cliente',
};

// Menú por rol (FR-004): cada módulo tiene su propia ruta. Adeudos vive dentro de Pagos y la
// estación de acceso dentro de Acceso, para no saturar el menú. Estas listas definen los permisos
// visibles: el rediseño solo cambia cómo se agrupan, no qué opciones ve cada rol.
const MENU = {
  administrador: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/reports', label: 'Reportes' },
    { to: '/users', label: 'Usuarios' },
    { to: '/clients', label: 'Clientes' },
    { to: '/memberships', label: 'Membresías' },
    { to: '/payments', label: 'Pagos' },
    { to: '/access', label: 'Acceso' },
    { to: '/classes', label: 'Clases' },
    { to: '/schedule', label: 'Horario' },
    { to: '/training', label: 'Entrenamiento' },
  ],
  recepcionista: [
    { to: '/', label: 'Inicio' },
    { to: '/clients', label: 'Clientes' },
    { to: '/memberships', label: 'Membresías' },
    { to: '/access', label: 'Acceso' },
    { to: '/schedule', label: 'Horario' },
  ],
  entrenador: [
    { to: '/', label: 'Inicio' },
    { to: '/clients', label: 'Clientes' },
    { to: '/access', label: 'Acceso' },
    { to: '/training', label: 'Entrenamiento' },
  ],
  cliente: [
    { to: '/', label: 'Inicio' },
    { to: '/profile', label: 'Mi información' },
  ],
};

// Categoría de cada ruta en el menú lateral. Solo se muestran las categorías con opciones del rol
const SECTIONS = [
  { title: 'General', routes: ['/', '/dashboard', '/reports', '/profile'] },
  { title: 'Administración', routes: ['/users', '/clients'] },
  { title: 'Servicios', routes: ['/memberships', '/payments'] },
  { title: 'Operaciones', routes: ['/access', '/classes', '/schedule'] },
  { title: 'Entrenamiento', routes: ['/training'] },
];

export function getMenu(rol) {
  return MENU[rol] ?? [];
}

// Agrupa el menú del rol por categorías, sin agregar ni quitar opciones
export function getMenuSections(rol) {
  const menu = getMenu(rol);
  return SECTIONS.map((section) => ({
    title: section.title,
    items: menu.filter((item) => section.routes.includes(item.to)),
  })).filter((section) => section.items.length > 0);
}

export function roleLabel(rol) {
  return ROLE_LABELS[rol] ?? rol;
}

// "Administración" → "administracion", para usarlo en un id
function slug(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

// Iniciales para el avatar: "Ana López" → "AL"
export function initials(nombre = '') {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return partes
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
}

// Trazos de los íconos lineales del menú, de 24 × 24
const ICONS = {
  '/': 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  '/dashboard': 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  '/reports': 'M5 20V10M12 20V4M19 20v-7M3 20h18',
  '/users': 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6',
  '/clients': 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  '/memberships': 'M3 7h18v10H3zM3 11h18M7 15h3',
  '/payments': 'M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.6 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3',
  '/access': 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 10h.01M15 10h.01M9.5 15a3.5 3.5 0 0 0 5 0',
  '/classes': 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  '/schedule': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  '/training': 'M2 10v4M5 7v10M8 9v6M16 9v6M19 7v10M22 10v4M8 12h8',
  '/profile': 'M4 5h16v14H4zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 16a3 3 0 0 1 6 0M14 9h4M14 13h4',
};

export function MenuIcon({ to, className = 'sidebar-icon' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d={ICONS[to] ?? ICONS['/']}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Icono de mancuerna; es decorativo porque el texto de la marca ya la nombra
// Logotipo con nombre, para pantallas sin menú lateral (estación, aviso de privacidad)
export function BrandMark() {
  return (
    <span className="brand-inline">
      <span className="sidebar-brand-mark">
        <DumbbellIcon />
      </span>
      <span>GymAccess</span>
    </span>
  );
}

export function DumbbellIcon({ className = 'sidebar-brand-icon' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M2 10v4M5 7v10M8 9v6M16 9v6M19 7v10M22 10v4M8 12h8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg className="btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Menú lateral fijo; solo se monta dentro de las rutas protegidas (usuario autenticado).
// En pantallas angostas se abre como panel deslizable desde el botón de menú del encabezado.
export default function Sidebar({ id = 'sidebar', open = false, onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <aside id={id} className={`sidebar${open ? ' sidebar-open' : ''}`} aria-label="Barra lateral">
      <Link to="/" className="sidebar-brand" onClick={onNavigate}>
        <span className="sidebar-brand-mark">
          <DumbbellIcon />
        </span>
        <span>GymAccess</span>
      </Link>

      <nav className="sidebar-nav" aria-label="Menú principal">
        {getMenuSections(user.rol).map((section) => (
          <div key={section.title} className="sidebar-section">
            <p className="sidebar-section-title" id={`menu-${slug(section.title)}`}>
              {section.title}
            </p>
            <ul aria-labelledby={`menu-${slug(section.title)}`}>
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.to === '/'} className="sidebar-link" onClick={onNavigate}>
                    <MenuIcon to={item.to} />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="sidebar-user">
        <span className="avatar" aria-hidden="true">
          {initials(user.nombre)}
        </span>
        <span className="sidebar-user-text">
          <span className="sidebar-user-name">{user.nombre}</span>
          <span className="sidebar-user-role">{roleLabel(user.rol)}</span>
        </span>
      </div>
      <button type="button" className="btn btn-secondary sidebar-logout" onClick={handleLogout}>
        <LogoutIcon />
        Cerrar sesión
      </button>
    </aside>
  );
}
