import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ClientForm from '../pages/ClientForm.jsx';

function renderForm(path = '/clients/new') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/clients/new" element={<ClientForm />} />
        <Route path="/clients/:id/edit" element={<ClientForm />} />
        <Route path="/clients/:id" element={<p>Detalle del cliente</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const AVISO = { version: '1.0', vigente_desde: '2026-11-28T06:00:00.000Z', texto: '## Aviso', responsable_configurado: true };

const reply = (status, body) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

// El aviso vigente siempre responde; las demás solicitudes usan la respuesta indicada o la de "cliente"
function mockFetch(status, body, { cliente } = {}) {
  globalThis.fetch = vi.fn((url, options = {}) => {
    const ruta = String(url);
    if (ruta.endsWith('/privacy-notice')) return reply(200, { data: AVISO });
    if (cliente && (options.method ?? 'GET') === 'GET') return reply(200, { data: cliente });
    return reply(status, body);
  });
}

// Solicitudes que modifican datos (POST o PATCH)
const writes = () => globalThis.fetch.mock.calls.filter(([, options = {}]) => options.method && options.method !== 'GET');

const CASILLA = /El cliente leyó y acepta el aviso de privacidad \(versión 1\.0\)/;

async function aceptarAviso() {
  fireEvent.click(await screen.findByLabelText(CASILLA));
}

function fill(values) {
  Object.entries(values).forEach(([label, value]) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } }),
  );
}

describe('formulario de clientes', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('marca_los_campos_obligatorios_vacios_sin_llamar_a_la_api', async () => {
    mockFetch(201, {});
    renderForm();
    await aceptarAviso();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('El nombre es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('El apellido es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('El teléfono es obligatorio.')).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it('muestra_los_errores_por_campo_devueltos_por_el_servidor', async () => {
    mockFetch(409, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos marcados.',
        details: [{ field: 'correo', message: 'Ya existe un cliente con ese correo.' }],
      },
    });
    renderForm();
    await aceptarAviso();
    fill({ Nombre: 'Luis', Apellido: 'Pérez', Teléfono: '5512345678', 'Correo (opcional)': 'luis@correo.com' });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Ya existe un cliente con ese correo.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
  });

  it('redirige_al_detalle_tras_guardar_correctamente', async () => {
    mockFetch(201, { data: { id_cliente: 7, nombre: 'Luis', apellido: 'Pérez', estado: 'activo' } });
    renderForm();
    await aceptarAviso();
    fill({ Nombre: 'Luis', Apellido: 'Pérez', Teléfono: '5512345678' });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Detalle del cliente')).toBeInTheDocument();
    const [[, options]] = writes();
    expect(JSON.parse(options.body)).toEqual({
      nombre: 'Luis',
      apellido: 'Pérez',
      telefono: '5512345678',
      acepta_aviso: true,
      version_aviso: '1.0',
    });
  });

  // Feature 006: aceptación del aviso de privacidad (US2)
  it('el_alta_mantiene_deshabilitado_guardar_sin_la_casilla_del_aviso', async () => {
    mockFetch(201, {});
    renderForm();
    const guardar = screen.getByRole('button', { name: 'Guardar' });
    expect(guardar).toBeDisabled();
    await aceptarAviso();
    expect(guardar).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Leer el aviso de privacidad' })).toHaveAttribute('href', '/privacy');
  });

  it('el_alta_envia_la_aceptacion_con_la_version_vigente', async () => {
    mockFetch(201, { data: { id_cliente: 8 } });
    renderForm();
    await aceptarAviso();
    fill({ Nombre: 'Ana', Apellido: 'Ruiz', Teléfono: '5512345678' });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await screen.findByText('Detalle del cliente');
    const body = JSON.parse(writes()[0][1].body);
    expect(body.acepta_aviso).toBe(true);
    expect(body.version_aviso).toBe('1.0');
  });

  const PENDIENTE = {
    id_cliente: 5,
    nombre: 'Rosa',
    apellido: 'Luna',
    telefono: '5533334444',
    correo: null,
    direccion: null,
    consentimientos: {
      datos_personales: { estado: 'sin_consentimiento', version: null, aceptado_en: null },
      datos_biometricos: { estado: 'sin_consentimiento', version: null, aceptado_en: null },
    },
  };

  it('la_modificacion_de_un_cliente_pendiente_muestra_el_aviso_y_la_casilla', async () => {
    mockFetch(200, { data: PENDIENTE }, { cliente: PENDIENTE });
    renderForm('/clients/5/edit');
    expect(await screen.findByText('Este cliente no ha aceptado el aviso de privacidad vigente.')).toBeInTheDocument();
    expect(await screen.findByLabelText(CASILLA)).not.toBeChecked();
  });

  it('la_modificacion_se_guarda_sin_marcar_la_casilla', async () => {
    mockFetch(200, { data: PENDIENTE }, { cliente: PENDIENTE });
    renderForm('/clients/5/edit');
    await screen.findByLabelText(CASILLA);
    await screen.findByDisplayValue('Rosa');
    fill({ Nombre: 'Rosario' });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Cliente actualizado correctamente.')).toBeInTheDocument();
    const body = JSON.parse(writes()[0][1].body);
    expect(body.nombre).toBe('Rosario');
    expect(body).not.toHaveProperty('acepta_aviso');
  });
});
