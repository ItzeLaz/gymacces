import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Reports from '../pages/Reports.jsx';

// Página de reportes (feature 005, historias 1, 2 y 4)

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id_usuario: 1, nombre: 'Administrador', rol: 'administrador' } }),
}));

const FINANCIAL = {
  periodo: { desde: '2026-11-01', hasta: '2026-11-27' },
  filtros: { metodo_pago: null },
  total: '950.50',
  cantidad: 3,
  por_metodo: [
    { metodo_pago: 'efectivo', cantidad: 1, total: '300.00' },
    { metodo_pago: 'tarjeta', cantidad: 1, total: '450.50' },
    { metodo_pago: 'transferencia', cantidad: 1, total: '200.00' },
  ],
  por_tipo: [
    { id_tipo_membresia: 1, tipo: 'Mensual', cantidad: 2, total: '750.50' },
    { id_tipo_membresia: 2, tipo: 'Semanal', cantidad: 1, total: '200.00' },
  ],
  detalle: [
    {
      id_pago: 9,
      fecha_pago: '2026-11-20T17:00:00.000Z',
      cliente: { id_cliente: 4, nombre: 'José', apellido: 'Muñoz' },
      tipo: 'Semanal',
      metodo_pago: 'transferencia',
      monto: '200.00',
    },
  ],
};

const EMPTY = {
  ...FINANCIAL,
  total: '0.00',
  cantidad: 0,
  por_metodo: FINANCIAL.por_metodo.map((fila) => ({ ...fila, cantidad: 0, total: '0.00' })),
  por_tipo: [],
  detalle: [],
};

function mockApi(status, body) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

function renderReports() {
  return render(
    <MemoryRouter>
      <Reports />
    </MemoryRouter>,
  );
}

const generate = () => fireEvent.click(screen.getByRole('button', { name: 'Generar reporte financiero' }));

describe('reporte financiero en pantalla', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 27, 12, 0, 0));
  });

  it('propone_el_mes_actual_como_periodo', () => {
    mockApi(200, { data: FINANCIAL, meta: { page: 1, limit: 50, total: 3 } });
    renderReports();
    expect(screen.getByLabelText('Desde')).toHaveValue('2026-11-01');
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-11-27');
    vi.useRealTimers();
  });

  it('muestra_total_y_desgloses_del_reporte_financiero', async () => {
    vi.useRealTimers();
    mockApi(200, { data: FINANCIAL, meta: { page: 1, limit: 50, total: 3 } });
    renderReports();
    generate();

    expect(await screen.findByText('$950.50')).toBeInTheDocument();
    expect(screen.getByText('3 pagos')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Mensual' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '$750.50' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'José Muñoz' })).toBeInTheDocument();
    const url = new URL(globalThis.fetch.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/reports/financial');
    expect(url.searchParams.get('page')).toBe('1');
  });

  it('muestra_no_hay_registros_para_este_periodo_cuando_no_hay_pagos', async () => {
    vi.useRealTimers();
    mockApi(200, { data: EMPTY, meta: { page: 1, limit: 50, total: 0 } });
    renderReports();
    generate();

    expect(await screen.findByText('No hay registros para este periodo.')).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reportes' })).toBeInTheDocument();
  });

  it('muestra_el_mensaje_del_servidor_cuando_el_periodo_es_invalido', async () => {
    vi.useRealTimers();
    mockApi(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son válidos.',
        details: [{ field: 'hasta', message: 'La fecha inicial no puede ser posterior a la fecha final.' }],
      },
    });
    renderReports();
    generate();

    expect(await screen.findByRole('alert')).toHaveTextContent('La fecha inicial no puede ser posterior a la fecha final.');
  });

  it('si_el_servidor_falla_muestra_un_mensaje_claro_y_ningun_total', async () => {
    vi.useRealTimers();
    mockApi(500, { error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado. Intenta de nuevo más tarde.' } });
    renderReports();
    generate();

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error inesperado. Intenta de nuevo más tarde.');
    expect(screen.queryByText('Total de ingresos')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

const MOTIVOS = [
  'rostro_no_identificado',
  'cliente_inactivo',
  'sin_membresia_vigente',
  'membresia_vencida',
  'membresia_suspendida',
  'membresia_cancelada',
];

const horas = (pico) =>
  Array.from({ length: 24 }, (_, hora) => ({ hora, cantidad: hora === pico ? 6 : 0, pico: hora === pico }));

const ACCESS = {
  periodo: { desde: '2026-11-01', hasta: '2026-11-27' },
  filtros: { id_cliente: null, resultado: null },
  totales: { total: 8, autorizados: 5, rechazados: 3 },
  rechazos_por_motivo: MOTIVOS.map((motivo) => ({ motivo, cantidad: motivo === 'membresia_vencida' ? 2 : 0 })),
  por_hora: horas(7),
  detalle: [
    { id_acceso: 3, fecha_hora: '2026-11-20T14:00:00.000Z', cliente: null, resultado: 'rechazado', motivo: 'rostro_no_identificado' },
    {
      id_acceso: 2,
      fecha_hora: '2026-11-20T13:00:00.000Z',
      cliente: { id_cliente: 4, nombre: 'Ana', apellido: 'Pérez' },
      resultado: 'autorizado',
      motivo: null,
    },
  ],
};

const ACCESS_EMPTY = {
  ...ACCESS,
  totales: { total: 0, autorizados: 0, rechazados: 0 },
  rechazos_por_motivo: MOTIVOS.map((motivo) => ({ motivo, cantidad: 0 })),
  por_hora: horas(-1),
  detalle: [],
};

async function openAccessTab() {
  renderReports();
  fireEvent.click(screen.getByRole('tab', { name: 'Accesos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Generar reporte de accesos' }));
}

describe('reporte de accesos en pantalla', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('muestra_totales_motivos_y_24_franjas_con_la_hora_pico', async () => {
    mockApi(200, { data: ACCESS, meta: { page: 1, limit: 50, total: 8 } });
    await openAccessTab();

    expect(await screen.findByText('Accesos autorizados')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Membresía vencida' })).toBeInTheDocument();
    const franjas = screen.getByRole('table', { name: 'Accesos por hora' });
    expect(franjas.querySelectorAll('tbody tr')).toHaveLength(24);
    const pico = screen.getByRole('row', { name: /07:00–07:59/ });
    expect(pico).toHaveTextContent('Hora pico');
    expect(screen.getByRole('row', { name: /08:00–08:59/ })).not.toHaveTextContent('Hora pico');
    expect(new URL(globalThis.fetch.mock.calls[0][0]).pathname).toBe('/api/reports/access');
  });

  it('muestra_no_identificado_en_el_detalle_sin_cliente', async () => {
    mockApi(200, { data: ACCESS, meta: { page: 1, limit: 50, total: 8 } });
    await openAccessTab();

    expect(await screen.findByRole('cell', { name: 'No identificado' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Ana Pérez' })).toBeInTheDocument();
  });

  it('muestra_no_hay_registros_para_este_periodo_en_accesos', async () => {
    mockApi(200, { data: ACCESS_EMPTY, meta: { page: 1, limit: 50, total: 0 } });
    await openAccessTab();

    expect(await screen.findByText('No hay registros para este periodo.')).toBeInTheDocument();
    expect(screen.queryByText('Hora pico')).not.toBeInTheDocument();
  });
});
