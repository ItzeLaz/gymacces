import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { AuthProvider } from '../context/AuthContext.jsx';
import Login from '../pages/Login.jsx';

// Vitest se ejecuta desde frontend/
const leer = (archivo) => readFileSync(path.resolve(process.cwd(), archivo), 'utf8');

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('marca GymAccess', () => {
  beforeEach(() => {
    sessionStorage.clear();
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({}) });
  });

  it('el_login_usa_el_nombre_oficial_gymaccess', () => {
    renderLogin();
    expect(screen.getByRole('heading', { name: 'Iniciar sesión en GymAccess', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText('GymAccess').length, 'la marca debe aparecer junto al formulario').toBeGreaterThan(0);
  });

  it('el_login_ya_no_dice_access_gym', () => {
    const { container } = renderLogin();
    expect(container).not.toHaveTextContent(/access gym/i);
  });

  it('el_login_no_ofrece_funciones_que_no_existen', () => {
    renderLogin();
    expect(screen.queryByText(/recordar/i), 'no existe "Recordar sesión" en la API').not.toBeInTheDocument();
    expect(screen.queryByText(/olvidaste/i), 'no existe la recuperación de contraseña').not.toBeInTheDocument();
  });

  it('la_frase_del_login_no_tiene_espacios_antes_de_la_coma_ni_del_punto', () => {
    const { container } = renderLogin();
    const frase = container.querySelector('.login-hero-title');
    expect(frase.textContent).toBe('Tu gimnasio, bajo control. Tu acceso, inteligente.');
    expect(frase.textContent, 'no debe haber espacio antes de un signo').not.toMatch(/\s[,.]/);
    // Cada signo se acerca a la palabra para compensar el margen propio de la tipografía
    expect(frase.querySelectorAll('.tight-punct')).toHaveLength(4);
  });

  it('los_titulos_de_seccion_dejan_espacio_despues_de_una_tabla', () => {
    const css = leer('src/styles/global.css').replace(/\r\n/g, '\n');
    expect(css).toMatch(/h2:not\(:first-child\) \{\s*margin-top: var\(--space-8\);/);
    expect(css).toMatch(/\.tight-punct \{\s*margin-left: -0\.1em;/);
  });

  it('el_titulo_del_navegador_y_el_favicon_son_los_de_gymaccess', () => {
    const html = leer('index.html');
    expect(html).toContain('<title>GymAccess — Control de acceso y gestión</title>');
    expect(html).toMatch(/<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/);
  });

  it('el_favicon_es_la_mancuerna_sobre_rojo', () => {
    const svg = leer('public/favicon.svg');
    expect(svg).toMatch(/fill="#dc2626"/);
    // Mismo trazo de mancuerna que el menú lateral: barras verticales unidas por una horizontal
    expect(svg).toMatch(/M12 16h8/);
  });
});
