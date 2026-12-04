import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import NotFound from '../pages/NotFound.jsx';
import Home from '../pages/Home.jsx';

// Vitest no procesa CSS y se ejecuta desde frontend/: la hoja se lee como texto para revisar sus reglas
const css = readFileSync(path.resolve(process.cwd(), 'src/styles/global.css'), 'utf8').replace(/\r\n/g, '\n');

const auth = { user: { nombre: 'Carla Ruiz', rol: 'entrenador' } };

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: auth.user }),
}));

vi.mock('../pages/Dashboard.jsx', () => ({ default: () => <p>Dashboard simulado</p> }));

describe('operación diaria (fase 6)', () => {
  it('la_pagina_no_encontrada_ofrece_volver_al_inicio_con_un_boton', () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    const enlace = screen.getByRole('link', { name: 'Volver al inicio' });
    expect(enlace).toHaveAttribute('href', '/');
    expect(enlace).toHaveClass('btn');
  });

  it('el_inicio_sin_dashboard_muestra_los_accesos_directos_del_rol', () => {
    auth.user = { nombre: 'Carla Ruiz', rol: 'entrenador' };
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    const accesos = screen.getByRole('navigation', { name: 'Accesos directos' });
    const enlaces = within(accesos).getAllByRole('link');
    expect(enlaces.map((enlace) => enlace.textContent)).not.toContain('Inicio');
    expect(enlaces.length, 'el entrenador debe tener al menos un acceso directo').toBeGreaterThan(0);
    enlaces.forEach((enlace) => expect(enlace).toHaveClass('shortcut-card'));
  });

  it('el_marco_de_la_camara_se_adapta_al_ancho_disponible', () => {
    const marco = css.slice(css.indexOf('\n.scan-frame {'), css.indexOf('}', css.indexOf('\n.scan-frame {')));
    expect(marco).toMatch(/width:\s*100%/);
    expect(marco).toMatch(/max-width:\s*640px/);
  });

  it('el_registro_facial_pasa_a_una_columna_en_pantallas_angostas', () => {
    expect(css).toMatch(/@media \(max-width: 900px\) \{\s*\.face-layout \{\s*grid-template-columns: 1fr;/);
  });
});

describe('ajustes de la fase 7', () => {
  it('el_enlace_al_aviso_queda_en_su_propia_linea_bajo_el_boton_del_consentimiento', () => {
    expect(css).toMatch(/\.consent-box > a \{\s*display: block;/);
    expect(css).toMatch(/\.consent-box > \.btn \{\s*margin-bottom: var\(--space-3\);/);
  });
});
