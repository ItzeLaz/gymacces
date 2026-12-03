import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import PrivacyLink from './PrivacyLink.jsx';

const SIDEBAR_ID = 'sidebar';

// Estructura de las páginas autenticadas: menú lateral fijo a la izquierda y, a la derecha,
// encabezado superior, contenido y pie. En pantallas angostas el menú se abre como panel.
export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const { pathname } = useLocation();

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Al cambiar de página el panel se cierra
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Con el panel abierto: Esc lo cierra y devuelve el foco al botón de menú
  useEffect(() => {
    if (!menuOpen) return undefined;
    document.querySelector(`#${SIDEBAR_ID} a`)?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <Sidebar id={SIDEBAR_ID} open={menuOpen} onNavigate={closeMenu} />
      {menuOpen && <div className="sidebar-backdrop" onClick={closeMenu} aria-hidden="true" />}
      <div className="app-main">
        <Topbar
          ref={menuButtonRef}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((value) => !value)}
          sidebarId={SIDEBAR_ID}
        />
        <main className="main-content" id="contenido" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <PrivacyLink />
        </footer>
      </div>
    </div>
  );
}
