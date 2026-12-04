import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import Sidebar, { getMenu, getMenuSections, initials } from '../components/Sidebar.jsx';
import { sectionTitle } from '../components/Topbar.jsx';
import Layout from '../components/Layout.jsx';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Vitest no procesa CSS y se ejecuta desde frontend/: la hoja se lee como texto para revisar sus reglas
const css = readFileSync(path.resolve(process.cwd(), 'src/styles/global.css'), 'utf8').replace(/\r\n/g, '\n');

// Cuerpo de la primera regla que empieza exactamente con el selector dado
function bloque(selector) {
  const inicio = css.indexOf(`\n${selector} {`);
  if (inicio < 0) return '';
  return css.slice(inicio, css.indexOf('}', inicio));
}

// Cuerpo de un @media completo, hasta la llave que lo cierra en la columna 0
function media(condicion) {
  const inicio = css.indexOf(`@media ${condicion} {`);
  if (inicio < 0) return '';
  return css.slice(inicio, css.indexOf('\n}', inicio));
}

function renderLayout(path = '/clients') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Layout />
    </MemoryRouter>,
  );
}

const auth = { user: null };

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: auth.user, loading: false, logout: vi.fn() }),
}));

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('navegación por módulos', () => {
  beforeEach(() => {
    auth.user = { nombre: 'Admin', rol: 'administrador' };
    globalThis.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ data: [], meta: { page: 1, limit: 10, total: 0 } }),
      }),
    );
  });

  it('el_menu_del_administrador_tiene_una_ruta_por_modulo', () => {
    expect(getMenu('administrador').map((item) => item.to)).toEqual([
      '/dashboard',
      '/reports',
      '/users',
      '/clients',
      '/memberships',
      '/payments',
      '/access',
      '/classes',
      '/schedule',
      '/training',
    ]);
  });

  it('el_menu_reportes_solo_aparece_para_el_administrador', () => {
    expect(getMenu('administrador'), 'el administrador debe ver Reportes').toContainEqual({
      to: '/reports',
      label: 'Reportes',
    });
    for (const rol of ['recepcionista', 'entrenador', 'cliente']) {
      expect(getMenu(rol).map((item) => item.to), `${rol} no debe ver Reportes`).not.toContain('/reports');
    }
  });

  it('el_recepcionista_no_abre_la_pagina_de_reportes', () => {
    auth.user = { nombre: 'Recepción', rol: 'recepcionista' };
    renderAt('/reports');
    expect(screen.getByText('Acceso restringido')).toBeInTheDocument();
  });

  it('administrador_y_recepcionista_ven_horario_y_los_demas_no', () => {
    for (const rol of ['administrador', 'recepcionista']) {
      expect(getMenu(rol), `${rol} debe ver Horario`).toContainEqual({ to: '/schedule', label: 'Horario' });
    }
    for (const rol of ['entrenador', 'cliente']) {
      expect(getMenu(rol).map((item) => item.to), `${rol} no debe ver Horario`).not.toContain('/schedule');
    }
  });

  it('recepcionista_abre_el_horario_y_entrenador_ve_acceso_restringido', async () => {
    auth.user = { nombre: 'Recepción', rol: 'recepcionista' };
    const { unmount } = renderAt('/schedule');
    expect(await screen.findByRole('heading', { name: 'Horario' })).toBeInTheDocument();
    unmount();

    auth.user = { nombre: 'Entrenador', rol: 'entrenador' };
    renderAt('/schedule/7/2026-10-20');
    expect(screen.getByText('Acceso restringido')).toBeInTheDocument();
  });

  it('solo_el_administrador_ve_la_opcion_clases', () => {
    expect(getMenu('administrador')).toContainEqual({ to: '/classes', label: 'Clases' });
    for (const rol of ['recepcionista', 'entrenador', 'cliente']) {
      expect(getMenu(rol).map((item) => item.to), `${rol} no debe ver Clases`).not.toContain('/classes');
    }
  });

  it('recepcionista_que_abre_classes_ve_acceso_restringido', () => {
    auth.user = { nombre: 'Recepción', rol: 'recepcionista' };
    renderAt('/classes');
    expect(screen.getByText('Acceso restringido')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Clases' })).not.toBeInTheDocument();
  });

  it('el_administrador_abre_el_catalogo_de_clases', async () => {
    renderAt('/classes');
    expect(await screen.findByRole('heading', { name: 'Clases' })).toBeInTheDocument();
  });

  it('ningun_rol_que_no_sea_administrador_ve_usuarios_pagos_ni_dashboard', () => {
    for (const rol of ['recepcionista', 'entrenador', 'cliente']) {
      const rutas = getMenu(rol).map((item) => item.to);
      for (const restringida of ['/users', '/payments', '/dashboard']) {
        expect(rutas, `${rol} no debe ver ${restringida}`).not.toContain(restringida);
      }
    }
  });

  it('el_menu_lateral_marca_el_modulo_activo_y_ofrece_cerrar_sesion', () => {
    render(
      <MemoryRouter initialEntries={['/clients']}>
        <Sidebar />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Clientes' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Pagos' })).not.toHaveClass('active');
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });

  it('la_ruta_anterior_de_tipos_de_membresia_redirige_a_memberships', async () => {
    renderAt('/membership-types');
    expect(await screen.findByRole('heading', { name: 'Membresías', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Membresías' })).toHaveClass('active');
  });

  it('training_muestra_que_el_modulo_aun_no_esta_disponible', () => {
    renderAt('/training');
    expect(screen.getByRole('heading', { name: 'Entrenamiento' })).toBeInTheDocument();
    expect(screen.getByText('Módulo en preparación')).toBeInTheDocument();
  });

  it('recepcionista_que_abre_training_ve_acceso_restringido', () => {
    auth.user = { nombre: 'Ana', rol: 'recepcionista' };
    renderAt('/training');
    expect(screen.getByText('Acceso restringido')).toBeInTheDocument();
  });

  it('sin_sesion_no_se_muestra_el_menu_lateral', () => {
    auth.user = null;
    renderAt('/login');
    expect(screen.queryByRole('navigation', { name: 'Menú principal' })).not.toBeInTheDocument();
  });

  // Hallazgo de T104 (captura 11): con el menú superior, las opciones que no cabían se ocultaban.
  // En el menú lateral todas las opciones se muestran; si no caben en la altura, el menú se
  // desplaza en vertical, pero ninguna se oculta.
  it('el_menu_lateral_muestra_las_10_opciones_del_administrador_sin_ocultar_ninguna', () => {
    renderLayout();
    const menu = screen.getByRole('navigation', { name: 'Menú principal' });
    const enlaces = within(menu).getAllByRole('link').map((enlace) => enlace.textContent);
    expect(enlaces).toEqual(getMenu('administrador').map((item) => item.label));
    expect(enlaces).toHaveLength(10);
    expect(bloque('.sidebar-nav')).toMatch(/overflow-y:\s*auto/);
    expect(bloque('.sidebar-link'), 'las opciones no deben ocultarse').not.toMatch(/display:\s*none/);
  });

  it('el_menu_del_administrador_se_agrupa_por_categorias_en_el_orden_del_plan', () => {
    expect(getMenuSections('administrador').map((seccion) => [seccion.title, seccion.items.map((i) => i.label)])).toEqual([
      ['General', ['Dashboard', 'Reportes']],
      ['Administración', ['Usuarios', 'Clientes']],
      ['Servicios', ['Membresías', 'Pagos']],
      ['Operaciones', ['Acceso', 'Clases', 'Horario']],
      ['Entrenamiento', ['Entrenamiento']],
    ]);
  });

  it('agrupar_por_categorias_no_agrega_ni_quita_opciones_de_ningun_rol', () => {
    for (const rol of ['administrador', 'recepcionista', 'entrenador', 'cliente']) {
      const agrupadas = getMenuSections(rol).flatMap((seccion) => seccion.items);
      expect(agrupadas, `${rol} debe ver exactamente su menú`).toHaveLength(getMenu(rol).length);
      expect(new Set(agrupadas.map((item) => item.to)), `${rol}`).toEqual(new Set(getMenu(rol).map((item) => item.to)));
    }
  });

  it('el_menu_lateral_muestra_el_nombre_y_el_rol_del_usuario', () => {
    auth.user = { nombre: 'Ana López', rol: 'recepcionista' };
    renderLayout('/clients');
    const barra = screen.getByRole('complementary', { name: 'Barra lateral' });
    expect(within(barra).getByText('Ana López')).toBeInTheDocument();
    expect(within(barra).getByText('Recepcionista')).toBeInTheDocument();
    expect(initials('Ana López')).toBe('AL');
  });

  it('el_encabezado_muestra_la_seccion_actual_segun_la_ruta', () => {
    expect(sectionTitle('/', 'recepcionista')).toBe('Inicio');
    expect(sectionTitle('/clients', 'administrador')).toBe('Clientes');
    expect(sectionTitle('/clients/7/edit', 'administrador')).toBe('Clientes');
    expect(sectionTitle('/debts', 'administrador')).toBe('Adeudos');
    expect(sectionTitle('/ruta-inexistente', 'cliente')).toBe('GymAccess');
    renderLayout('/memberships');
    expect(screen.getByRole('banner')).toHaveTextContent('Membresías');
  });

  it('el_boton_de_menu_abre_y_cierra_el_panel_lateral', () => {
    renderLayout();
    const boton = screen.getByRole('button', { name: 'Abrir menú' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    expect(boton).toHaveAttribute('aria-controls', 'sidebar');

    fireEvent.click(boton);
    expect(boton).toHaveAttribute('aria-expanded', 'true');
    expect(boton).toHaveAccessibleName('Cerrar menú');
    expect(document.getElementById('sidebar')).toHaveClass('sidebar-open');

    fireEvent.click(boton);
    expect(document.getElementById('sidebar')).not.toHaveClass('sidebar-open');
  });

  it('esc_cierra_el_panel_y_devuelve_el_foco_al_boton_de_menu', () => {
    renderLayout();
    const boton = screen.getByRole('button', { name: 'Abrir menú' });
    fireEvent.click(boton);
    // Al abrirse, el foco pasa al primer enlace del panel (la marca)
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'GymAccess' }));

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('sidebar')).not.toHaveClass('sidebar-open');
    expect(document.activeElement).toBe(boton);
  });

  it('al_elegir_una_opcion_el_panel_se_cierra', () => {
    renderLayout('/clients');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    fireEvent.click(screen.getByRole('link', { name: 'Pagos' }));
    expect(document.getElementById('sidebar')).not.toHaveClass('sidebar-open');
    expect(screen.getByRole('link', { name: 'Pagos' })).toHaveClass('active');
  });

  it('el_contenido_empieza_a_la_derecha_del_menu_y_en_pantallas_angostas_el_menu_se_oculta', () => {
    // Escritorio: la columna principal deja el ancho del menú fijo
    expect(bloque('.app-main')).toMatch(/margin-left:\s*var\(--sidebar-width\)/);
    expect(bloque('.sidebar')).toMatch(/position:\s*fixed/);
    // Tablet y celular: el menú sale de la pantalla, no se puede enfocar y aparece el botón de menú
    const angosta = media('(max-width: 1023px)');
    expect(angosta).toMatch(/\.app-main \{\s*margin-left: 0;/);
    expect(angosta).toMatch(/\.sidebar \{[^}]*visibility: hidden;/);
    expect(angosta).toMatch(/\.sidebar-open \{[^}]*visibility: visible;/);
    expect(angosta).toMatch(/\.topbar-menu-button \{\s*display: grid;/);
  });

  // Revisión de la usuaria antes de la fase 4: la opción activa debe verse claramente en rojo,
  // en computadora y en celular (el menú usa las mismas reglas en ambos tamaños)
  it('la_opcion_activa_se_resalta_con_fondo_rojo_y_barra_roja_a_la_izquierda', () => {
    expect(bloque('.sidebar-link.active')).toMatch(/background:\s*var\(--sidebar-active-bg\)/);
    const alfa = Number(css.match(/--sidebar-active-bg:\s*rgba\(220, 38, 38, ([\d.]+)\)/)[1]);
    expect(alfa, 'el fondo rojo debe ser más intenso que el tenue de 0.12').toBeGreaterThanOrEqual(0.2);
    const barra = bloque('.sidebar-link.active::before');
    expect(barra).toMatch(/width:\s*4px/);
    expect(barra).toMatch(/background:\s*var\(--accent\)/);
    expect(media('(max-width: 1023px)'), 'en celular no se debe quitar el resaltado').not.toMatch(/\.sidebar-link\.active/);
  });

  it('el_enlace_para_saltar_al_contenido_lleva_al_main', () => {
    renderLayout();
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('href', '#contenido');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido');
  });
});
