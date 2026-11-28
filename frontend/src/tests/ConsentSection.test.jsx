import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConsentSection from '../components/ConsentSection.jsx';

const CONSENTIMIENTOS = {
  datos_personales: { estado: 'vigente', version: '1.0', aceptado_en: '2026-11-28T16:00:00.000Z' },
  datos_biometricos: { estado: 'por_actualizar', version: 'previa', aceptado_en: '2026-10-01T16:00:00.000Z' },
};

const reply = (status, body) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

function mockApi(historial = []) {
  globalThis.fetch = vi.fn((url, options = {}) => {
    if (String(url).endsWith('/revocation') && options.method === 'POST') {
      return reply(200, { data: { estado: 'revocado', revocado_en: '2026-11-28T18:00:00.000Z', registros_faciales_eliminados: 1 } });
    }
    return reply(200, { data: historial });
  });
}

function renderSection({ isAdmin = true, onChange = vi.fn() } = {}) {
  render(
    <MemoryRouter>
      <ConsentSection clientId={4} consentimientos={CONSENTIMIENTOS} isAdmin={isAdmin} onChange={onChange} />
    </MemoryRouter>,
  );
  return onChange;
}

describe('sección de consentimientos de la ficha', () => {
  beforeEach(() => vi.clearAllMocks());

  it('el_administrador_ve_revocar_y_debe_confirmar_la_eliminacion_permanente', async () => {
    mockApi();
    renderSection();
    expect(screen.getByText('Previa al aviso')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Revocar consentimiento biométrico' }));
    const dialogo = screen.getByRole('dialog');
    expect(dialogo).toHaveTextContent(
      'La información facial del cliente se eliminará de forma permanente. Sus pagos, membresías y accesos se conservan.',
    );
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const revocaciones = globalThis.fetch.mock.calls.filter(([url]) => String(url).endsWith('/revocation'));
    expect(revocaciones).toHaveLength(0);
  });

  it('la_revocacion_pide_motivo_y_actualiza_el_estado_a_revocado', async () => {
    mockApi();
    const onChange = renderSection();
    fireEvent.click(screen.getByRole('button', { name: 'Revocar consentimiento biométrico' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar' }));

    const motivo = await screen.findByLabelText('Motivo');
    fireEvent.change(motivo, { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revocar' }));
    expect(screen.getByText('Escribe un motivo de entre 3 y 255 caracteres.')).toBeInTheDocument();

    fireEvent.change(motivo, { target: { value: 'El cliente lo solicitó.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revocar' }));

    expect(await screen.findByText('Consentimiento revocado e información facial eliminada.')).toBeInTheDocument();
    const [, opciones] = globalThis.fetch.mock.calls.find(([url]) => String(url).endsWith('/revocation'));
    expect(JSON.parse(opciones.body)).toEqual({ motivo: 'El cliente lo solicitó.' });
    expect(onChange).toHaveBeenCalled();
  });

  it('el_recepcionista_no_ve_el_boton_de_revocar', () => {
    mockApi();
    renderSection({ isAdmin: false });
    expect(screen.getByText('Datos biométricos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revocar consentimiento biométrico' })).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  // Feature 006 (US6-2): historial completo, solo para el administrador
  it('el_administrador_ve_el_historial_con_revocaciones', async () => {
    mockApi([
      {
        id_consentimiento: 7,
        tipo: 'datos_biometricos',
        version: '1.0',
        estado: 'revocado',
        aceptado_en: '2026-11-28T16:00:00.000Z',
        registrado_por: { id_usuario: 2, nombre: 'Recepción' },
        reemplazado_en: null,
        revocado_en: '2026-11-28T18:00:00.000Z',
        revocado_por: { id_usuario: 1, nombre: 'Administración' },
        motivo_revocacion: 'El cliente lo solicitó.',
      },
      {
        id_consentimiento: 3,
        tipo: 'datos_personales',
        version: '1.0',
        estado: 'vigente',
        aceptado_en: '2026-11-28T15:00:00.000Z',
        registrado_por: { id_usuario: 2, nombre: 'Recepción' },
        reemplazado_en: null,
        revocado_en: null,
        revocado_por: null,
        motivo_revocacion: null,
      },
    ]);
    renderSection();
    const tabla = await screen.findByRole('table', { name: 'Historial de consentimientos' });
    const filas = within(tabla).getAllByRole('row');
    expect(filas).toHaveLength(3);
    expect(filas[1]).toHaveTextContent('Datos biométricos');
    expect(filas[1]).toHaveTextContent('Revocado');
    expect(filas[1]).toHaveTextContent('Administración');
    expect(filas[1]).toHaveTextContent('El cliente lo solicitó.');
    expect(filas[2]).toHaveTextContent('Datos personales');
  });
});
