import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import Clients from '../pages/Clients.jsx';
import Users from '../pages/Users.jsx';

// Vitest no procesa CSS y se ejecuta desde frontend/: la hoja se lee como texto para revisar sus reglas
const css = readFileSync(path.resolve(process.cwd(), 'src/styles/global.css'), 'utf8').replace(/\r\n/g, '\n');

function bloque(selector) {
  const inicio = css.indexOf(`\n${selector} {`);
  if (inicio < 0) return '';
  return css.slice(inicio, css.indexOf('}', inicio));
}

const auth = { user: { id_usuario: 1, nombre: 'Admin', rol: 'administrador' } };

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: auth.user }),
}));

function mockApi(data) {
  globalThis.fetch = vi.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ data, meta: { page: 1, limit: 20, total: data.length } }),
    }),
  );
}

function renderPage(Page) {
  return render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

describe('módulos administrativos (fase 5)', () => {
  beforeEach(() => {
    auth.user = { id_usuario: 1, nombre: 'Admin', rol: 'administrador' };
  });

  it('la_tabla_de_clientes_se_desplaza_en_horizontal_en_pantallas_angostas', async () => {
    mockApi([{ id_cliente: 3, nombre: 'Ana', apellido: 'Núñez', correo: null, telefono: '5512345678', estado: 'activo' }]);
    renderPage(Clients);
    const tabla = await screen.findByRole('table');
    expect(tabla.parentElement).toHaveClass('table-wrap');
    expect(bloque('.table-wrap')).toMatch(/overflow-x:\s*auto/);
  });

  it('el_listado_vacio_y_la_carga_usan_los_estados_unificados', async () => {
    mockApi([]);
    renderPage(Clients);
    expect(screen.getByText('Cargando clientes…')).toHaveClass('state-loading');
    expect(await screen.findByText('No se encontraron clientes con esa búsqueda.')).toHaveClass('state-empty');
  });

  it('cada_listado_explica_que_contiene_bajo_su_titulo', async () => {
    mockApi([]);
    renderPage(Clients);
    expect(screen.getByText('Socios del gimnasio, su estado y su membresía actual.')).toBeInTheDocument();
  });

  it('usuarios_muestra_las_iniciales_como_decoracion_y_el_nombre_en_texto', async () => {
    mockApi([{ id_usuario: 7, nombre: 'Carla Ruiz', correo: 'carla@gym.local', rol: 'entrenador', estado: 'activo' }]);
    renderPage(Users);
    const celda = await screen.findByRole('cell', { name: 'Carla Ruiz' });
    const iniciales = celda.querySelector('.avatar');
    expect(iniciales).toHaveTextContent('CR');
    expect(iniciales).toHaveAttribute('aria-hidden', 'true');
  });

  it('las_acciones_de_una_fila_conservan_el_formato_de_celda', () => {
    expect(bloque('.table td.actions')).toMatch(/display:\s*table-cell/);
    expect(bloque('.table .btn')).toMatch(/min-height/);
  });

  it('las_secciones_del_detalle_se_presentan_como_tarjetas', () => {
    const tarjeta = bloque('.detail-sections > section');
    expect(tarjeta).toMatch(/background:\s*var\(--bg-card\)/);
    expect(tarjeta).toMatch(/border-radius:\s*var\(--radius-card\)/);
    // Sin esto, una tabla ancha agrandaba la tarjeta y toda la página en celular
    expect(tarjeta).toMatch(/min-width:\s*0/);
  });

  it('las_tarjetas_de_formulario_no_se_estiran_a_todo_el_ancho', () => {
    expect(css).toMatch(/section\.card:has\(> \.form\) \{\s*max-width: 640px;/);
  });
});
