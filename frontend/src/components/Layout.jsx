import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import PrivacyLink from './PrivacyLink.jsx';

const GAP_BELOW_NAVBAR = 16;

// Estructura de las páginas autenticadas: menú flotante y contenido debajo
export default function Layout() {
  // El menú es fijo y puede ocupar dos líneas: el contenido empieza debajo de su altura real
  useEffect(() => {
    const navbar = document.querySelector('.navbar');
    if (!navbar || typeof ResizeObserver === 'undefined') return undefined;
    const root = document.documentElement;
    const update = () => {
      const { bottom } = navbar.getBoundingClientRect();
      root.style.setProperty('--navbar-offset', `${Math.ceil(bottom) + GAP_BELOW_NAVBAR}px`);
    };
    // El tamaño cambia cuando el menú pasa a dos líneas; la posición puede cambiar sin que cambie el
    // tamaño (otro punto de corte), por eso también se recalcula al redimensionar la ventana
    const observer = new ResizeObserver(update);
    observer.observe(navbar);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty('--navbar-offset');
    };
  }, []);

  return (
    <>
      <Navbar />
      <main className="main-content">
        <Outlet />
      </main>
      <footer className="app-footer">
        <PrivacyLink />
      </footer>
    </>
  );
}
