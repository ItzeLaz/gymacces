import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ExpiringAlerts from '../components/ExpiringAlerts.jsx';

// Panel de alertas de vencimiento próximo (feature 005, historia 3)

const ALERTAS = [
  {
    id_cliente: 15,
    id_membresia: 40,
    nombre: 'Luis',
    apellido: 'Pérez',
    telefono: '5512345678',
    tipo: 'Mensual',
    fecha_fin: '2026-11-27',
    dias_restantes: 0,
  },
  {
    id_cliente: 16,
    id_membresia: 41,
    nombre: 'Ana',
    apellido: 'Núñez',
    telefono: null,
    tipo: 'Semanal',
    fecha_fin: '2026-11-30',
    dias_restantes: 3,
  },
];

function mockApi(status, body) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

function renderAlerts() {
  return render(
    <MemoryRouter>
      <ExpiringAlerts />
    </MemoryRouter>,
  );
}

const META = { ventana_dias: 5, hoy: '2026-11-27' };

describe('alertas de vencimiento próximo', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('muestra_vence_hoy_o_los_dias_restantes', async () => {
    mockApi(200, { data: ALERTAS, meta: META });
    renderAlerts();

    expect(await screen.findByRole('heading', { name: 'Alertas de vencimiento próximo' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Vence hoy' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '3 días' })).toBeInTheDocument();
    expect(new URL(globalThis.fetch.mock.calls[0][0]).pathname).toBe('/api/memberships/expiring');
  });

  it('muestra_sin_telefono_cuando_no_hay', async () => {
    mockApi(200, { data: ALERTAS, meta: META });
    renderAlerts();

    expect(await screen.findByRole('cell', { name: 'Sin teléfono' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '5512345678' })).toBeInTheDocument();
  });

  it('muestra_la_leyenda_cuando_no_hay_membresias_por_vencer', async () => {
    mockApi(200, { data: [], meta: META });
    renderAlerts();

    expect(await screen.findByText('No hay membresías por vencer en los próximos 5 días')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('cada_alerta_enlaza_a_la_ficha_del_cliente', async () => {
    mockApi(200, { data: ALERTAS, meta: META });
    renderAlerts();

    expect(await screen.findByRole('link', { name: 'Luis Pérez' })).toHaveAttribute('href', '/clients/15');
    expect(screen.getByRole('link', { name: 'Ana Núñez' })).toHaveAttribute('href', '/clients/16');
    const filas = screen.getAllByRole('row').slice(1);
    filas.forEach((fila) => expect(fila).toHaveClass('row-warning'));
  });

  it('si_el_servidor_falla_muestra_un_mensaje_claro_y_ninguna_alerta', async () => {
    mockApi(500, { error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado. Intenta de nuevo más tarde.' } });
    renderAlerts();

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error inesperado. Intenta de nuevo más tarde.');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('No hay membresías por vencer en los próximos 5 días')).not.toBeInTheDocument();
  });
});
