import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MembershipsSection from '../components/MembershipsSection.jsx';

// Sección de membresías de la ficha del cliente: resaltado "Por vencer" (feature 005, FR-009)

const membresia = (datos) => ({
  id_membresia: 1,
  id_cliente: 7,
  tipo: { id_tipo_membresia: 1, nombre: 'Mensual' },
  fecha_inicio: '2026-11-01',
  fecha_fin: '2026-11-30',
  estado: 'activa',
  estado_efectivo: 'activa',
  vigente: true,
  por_iniciar: false,
  motivo_estado: null,
  monto: '450.00',
  pagado: '450.00',
  saldo: '0.00',
  estado_pago: 'pagada',
  por_vencer: false,
  dias_restantes: null,
  ...datos,
});

function mockMemberships(actual) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ data: { actual, historial: [actual] } }),
  });
}

function renderSection() {
  return render(
    <MemoryRouter>
      <MembershipsSection clientId={7} rol="recepcionista" clientActive />
    </MemoryRouter>,
  );
}

describe('membresías por vencer en la ficha del cliente', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('destaca_en_amarillo_con_texto_por_vencer_la_membresia_que_vence_pronto', async () => {
    mockMemberships(membresia({ por_vencer: true, dias_restantes: 3 }));
    renderSection();

    const fila = (await screen.findByRole('cell', { name: 'Mensual' })).closest('tr');
    expect(fila).toHaveClass('row-warning');
    expect(fila).toHaveTextContent('Por vencer');
    expect(fila).toHaveTextContent('3 días');
  });

  it('no_destaca_una_membresia_que_no_esta_por_vencer', async () => {
    mockMemberships(membresia({}));
    renderSection();

    const fila = (await screen.findByRole('cell', { name: 'Mensual' })).closest('tr');
    expect(fila).not.toHaveClass('row-warning');
    expect(screen.queryByText('Por vencer')).not.toBeInTheDocument();
  });
});
