import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PrivacyNotice from '../pages/PrivacyNotice.jsx';
import Layout from '../components/Layout.jsx';
import Login from '../pages/Login.jsx';

const auth = { user: null };

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: auth.user, loading: false, login: vi.fn(), logout: vi.fn() }),
}));

const AVISO = {
  version: '1.0',
  vigente_desde: '2026-11-28T06:00:00.000Z',
  texto: '## Responsable del tratamiento\n\nGimnasio Ejemplo es responsable.\n\n## Datos biométricos\n\n<b>no es HTML</b>',
  responsable_configurado: true,
};

describe('aviso de privacidad público', () => {
  beforeEach(() => {
    auth.user = null;
    globalThis.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ data: AVISO }) }),
    );
  });

  it('muestra_version_fecha_y_secciones_del_aviso', async () => {
    render(
      <MemoryRouter>
        <PrivacyNotice />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { level: 2, name: 'Responsable del tratamiento' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Datos biométricos' })).toBeInTheDocument();
    expect(screen.getByText('Gimnasio Ejemplo es responsable.').tagName).toBe('P');
    expect(screen.getByText(/Versión 1\.0/)).toBeInTheDocument();
    expect(screen.getByText(/Vigente desde 28\/11\/2026/)).toBeInTheDocument();
    // El texto se pinta como texto, nunca como HTML interpretado
    expect(screen.getByText('<b>no es HTML</b>')).toBeInTheDocument();
    expect(document.querySelector('main b')).toBeNull();
  });

  it('el_pie_y_el_inicio_de_sesion_enlazan_al_aviso', () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Aviso de privacidad' })).toHaveAttribute('href', '/privacy');

    cleanup();
    auth.user = { nombre: 'Recepción', rol: 'recepcionista' };
    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    );
    const enlace = screen.getByRole('contentinfo').querySelector('a');
    expect(enlace).toHaveAttribute('href', '/privacy');
    expect(enlace).toHaveTextContent('Aviso de privacidad');
  });
});
