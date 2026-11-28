import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import PrivacyAcceptance from '../pages/PrivacyAcceptance.jsx';

const AVISO = {
  version: '1.0',
  vigente_desde: '2026-11-28T06:00:00.000Z',
  texto: '## Responsable del tratamiento\n\nGimnasio Ejemplo.',
  responsable_configurado: true,
};

const reply = (status, body) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

// /auth/me responde con el usuario indicado; tras aceptar el aviso, ya sin pendiente
function mockApi(usuario) {
  let aceptado = false;
  globalThis.fetch = vi.fn((url, options = {}) => {
    const ruta = String(url);
    if (ruta.endsWith('/auth/me')) return reply(200, { data: { ...usuario, aviso_pendiente: usuario.aviso_pendiente && !aceptado } });
    if (ruta.endsWith('/privacy-notice')) return reply(200, { data: AVISO });
    if (ruta.endsWith('/privacy-notice/acceptance') && options.method === 'POST') {
      aceptado = true;
      return reply(201, { data: { version: '1.0', aceptado_en: '2026-11-28T18:00:00.000Z' } });
    }
    return reply(200, { data: [] });
  });
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p>Pantalla de login</p>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<p>Página principal</p>} />
            <Route path="/privacy/accept" element={<PrivacyAcceptance />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('aceptación del aviso por el personal', () => {
  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('gym_token', 'token');
    vi.restoreAllMocks();
  });

  it('el_personal_con_aviso_pendiente_solo_ve_la_pantalla_de_aceptacion', async () => {
    mockApi({ id_usuario: 3, nombre: 'Recepción', rol: 'recepcionista', aviso_pendiente: true });
    renderAt('/');
    expect(await screen.findByRole('button', { name: 'Acepto el aviso de privacidad' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Responsable del tratamiento' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(screen.queryByText('Página principal')).toBeNull();
  });

  it('al_aceptar_se_actualiza_la_sesion_y_entra_a_la_pagina_principal', async () => {
    mockApi({ id_usuario: 3, nombre: 'Recepción', rol: 'recepcionista', aviso_pendiente: true });
    renderAt('/');
    const aceptar = await screen.findByRole('button', { name: 'Acepto el aviso de privacidad' });
    await screen.findByText(/Versión 1\.0/);
    fireEvent.click(aceptar);

    expect(await screen.findByText('Página principal')).toBeInTheDocument();
    const [, opciones] = globalThis.fetch.mock.calls.find(([url]) => String(url).endsWith('/privacy-notice/acceptance'));
    expect(JSON.parse(opciones.body)).toEqual({ version: '1.0' });
  });

  it('cerrar_sesion_desde_la_pantalla_de_aceptacion_vuelve_al_login', async () => {
    mockApi({ id_usuario: 3, nombre: 'Recepción', rol: 'recepcionista', aviso_pendiente: true });
    renderAt('/privacy/accept');
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
  });

  it('el_cliente_no_ve_la_pantalla_de_aceptacion', async () => {
    mockApi({ id_usuario: 9, nombre: 'Cliente', rol: 'cliente', aviso_pendiente: false });
    renderAt('/privacy/accept');
    expect(await screen.findByText('Página principal')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Acepto el aviso de privacidad' })).toBeNull();
  });
});
