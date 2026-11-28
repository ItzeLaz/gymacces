import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Clients from '../pages/Clients.jsx';

const auth = { user: { nombre: 'Recepción', rol: 'recepcionista' } };

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: auth.user }),
}));

describe('listado de clientes', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ data: [], meta: { page: 1, limit: 20, total: 0 } }),
      }),
    );
  });

  const consultas = () => globalThis.fetch.mock.calls.map(([url]) => new URL(String(url)));

  it('el_filtro_consentimiento_pendiente_envia_el_parametro', async () => {
    auth.user = { nombre: 'Recepción', rol: 'recepcionista' };
    render(
      <MemoryRouter>
        <Clients />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Consentimiento'), { target: { value: 'pendiente' } });

    await waitFor(() =>
      expect(consultas().some((url) => url.searchParams.get('consentimiento') === 'pendiente')).toBe(true),
    );
    expect(consultas()[0].searchParams.has('consentimiento')).toBe(false);
  });

  it('el_entrenador_no_ve_el_filtro_de_consentimiento', () => {
    auth.user = { nombre: 'Entrenador', rol: 'entrenador' };
    render(
      <MemoryRouter>
        <Clients />
      </MemoryRouter>,
    );
    expect(screen.queryByLabelText('Consentimiento')).toBeNull();
  });
});
