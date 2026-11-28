import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import FaceRegister from '../pages/FaceRegister.jsx';

vi.mock('../face/faceEngine.js', () => ({
  loadFaceEngine: vi.fn().mockResolvedValue({}),
  analyzeFrame: vi.fn(),
}));

// La cámara se sustituye por un marcador: solo interesa saber si se montó
vi.mock('../components/CameraView.jsx', () => ({
  default: () => <div data-testid="camara" />,
}));

const AVISO = { version: '1.0', vigente_desde: '2026-11-28T06:00:00.000Z', texto: '## Aviso', responsable_configurado: true };

const estado = (valor, version = valor === 'sin_consentimiento' ? null : '1.0') => ({
  estado: valor,
  version,
  aceptado_en: version ? '2026-11-28T16:00:00.000Z' : null,
});

const cliente = (personal, biometrico) => ({
  id_cliente: 4,
  nombre: 'Laura',
  apellido: 'Vega',
  rostro_registrado: false,
  consentimientos: { datos_personales: personal, datos_biometricos: biometrico },
});

const reply = (status, body) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

function mockApi(datosCliente) {
  globalThis.fetch = vi.fn((url, options = {}) => {
    const ruta = String(url);
    if (ruta.endsWith('/privacy-notice')) return reply(200, { data: AVISO });
    if (ruta.endsWith('/consents/biometric') && options.method === 'POST') {
      return reply(201, { data: estado('vigente') });
    }
    return reply(200, { data: datosCliente });
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/clients/4/face']}>
      <Routes>
        <Route path="/clients/:id/face" element={<FaceRegister />} />
      </Routes>
    </MemoryRouter>,
  );
}

const CASILLA = 'El cliente autoriza expresamente el tratamiento de sus datos biométricos';

describe('registro facial con consentimiento biométrico', () => {
  beforeEach(() => vi.clearAllMocks());

  it('la_camara_no_se_activa_sin_registrar_el_consentimiento_biometrico', async () => {
    mockApi(cliente(estado('vigente'), estado('sin_consentimiento')));
    renderPage();
    const casilla = await screen.findByLabelText(CASILLA);
    expect(casilla).not.toBeChecked();
    expect(screen.queryByTestId('camara')).toBeNull();
    expect(screen.getByRole('button', { name: 'Registrar consentimiento y activar cámara' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Leer el aviso de privacidad' })).toHaveAttribute('href', '/privacy');
  });

  it('al_confirmar_la_casilla_registra_el_consentimiento_y_activa_la_camara', async () => {
    mockApi(cliente(estado('vigente'), estado('sin_consentimiento')));
    renderPage();
    fireEvent.click(await screen.findByLabelText(CASILLA));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar consentimiento y activar cámara' }));

    expect(await screen.findByTestId('camara')).toBeInTheDocument();
    const post = globalThis.fetch.mock.calls.find(([url, options]) => String(url).endsWith('/consents/biometric') && options?.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({ version: '1.0' });
  });

  it('con_consentimiento_vigente_muestra_la_casilla_marcada_con_la_fecha', async () => {
    mockApi(cliente(estado('vigente'), estado('vigente')));
    renderPage();
    expect(await screen.findByTestId('camara')).toBeInTheDocument();
    expect(screen.getByLabelText(CASILLA)).toBeChecked();
    expect(screen.getByLabelText(CASILLA)).toBeDisabled();
    expect(screen.getByText(/Consentimiento registrado el 28\/11\/2026/)).toBeInTheDocument();
  });

  it('sin_datos_personales_muestra_el_mensaje_y_el_enlace_a_editar_el_cliente', async () => {
    mockApi(cliente(estado('sin_consentimiento'), estado('sin_consentimiento')));
    renderPage();
    expect(await screen.findByText('El cliente debe aceptar primero el aviso de privacidad.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar el cliente' })).toHaveAttribute('href', '/clients/4/edit');
    expect(screen.queryByTestId('camara')).toBeNull();
    expect(screen.queryByLabelText(CASILLA)).toBeNull();
  });
});
