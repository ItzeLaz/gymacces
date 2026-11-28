import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from '../pages/Home.jsx';

// Página principal: el panel de alertas solo para administrador y recepción (feature 005, historia 3)

const auth = { user: null };

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: auth.user }),
}));

vi.mock('../pages/Dashboard.jsx', () => ({ default: () => <p>Dashboard simulado</p> }));

function renderHome(rol) {
  auth.user = { nombre: 'Persona', rol };
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
}

describe('página principal por rol', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ data: [], meta: { ventana_dias: 5, hoy: '2026-11-27' } }),
    });
  });

  it('el_panel_de_alertas_solo_aparece_para_administrador_y_recepcion', async () => {
    for (const rol of ['administrador', 'recepcionista']) {
      const { unmount } = renderHome(rol);
      expect(
        await screen.findByRole('heading', { name: 'Alertas de vencimiento próximo' }),
        `${rol} debe ver el panel`,
      ).toBeInTheDocument();
      if (rol === 'administrador') expect(screen.getByText('Dashboard simulado')).toBeInTheDocument();
      unmount();
    }
    for (const rol of ['entrenador', 'cliente']) {
      const { unmount } = renderHome(rol);
      expect(screen.queryByRole('heading', { name: 'Alertas de vencimiento próximo' }), `${rol} no debe verlo`).toBeNull();
      unmount();
    }
    const llamadas = globalThis.fetch.mock.calls.map(([url]) => new URL(url).pathname);
    expect(llamadas.filter((path) => path === '/api/memberships/expiring')).toHaveLength(2);
  });
});
