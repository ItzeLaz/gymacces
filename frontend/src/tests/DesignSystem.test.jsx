import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import Message from '../components/Message.jsx';

// Vitest no procesa CSS y se ejecuta desde frontend/: la hoja se lee como texto para revisar sus reglas
const css = readFileSync(path.resolve(process.cwd(), 'src/styles/global.css'), 'utf8').replace(/\r\n/g, '\n');
const rootBlock = css.match(/^:root \{([\s\S]*?)\n\}/m)[1];

function variable(nombre) {
  const valor = rootBlock.match(new RegExp(`${nombre}:\\s*([^;]+);`));
  return valor?.[1].trim().toLowerCase();
}

// Resuelve var(--otra) dentro de :root
function color(nombre) {
  const valor = variable(nombre);
  const referencia = valor?.match(/^var\((--[\w-]+)\)$/);
  return referencia ? color(referencia[1]) : valor;
}

function luminancia(hex) {
  const canales = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = canales.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

function bloque(selector) {
  const escapado = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`^${escapado} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';
}

describe('sistema de diseño GymAccess 2.0', () => {
  it('define_la_paleta_nueva_y_las_variables_de_texto_del_complemento', () => {
    expect(variable('--bg-dark')).toBe('#111318');
    expect(variable('--bg-sidebar')).toBe('#191c23');
    expect(variable('--bg-card')).toBe('#222630');
    expect(variable('--bg-elevated')).toBe('#292e39');
    expect(variable('--accent')).toBe('#dc2626');
    expect(variable('--accent-text')).toBe('#f87171');
    expect(variable('--color-error-text')).toBe('#fca5a5');
    expect(variable('--color-info-text')).toBe('#93c5fd');
    expect(variable('--color-success-text')).toBe('#86efac');
    expect(variable('--color-warning-text')).toBe('#fcd34d');
  });

  it('todo_color_de_texto_cumple_4_5_a_1_sobre_tarjetas_y_superficies_elevadas', () => {
    const textos = [
      '--text-primary',
      '--text-secondary',
      '--accent-text',
      '--color-error-text',
      '--color-info-text',
      '--color-success-text',
      '--color-warning-text',
      '--color-inactive-text',
    ];
    for (const fondo of ['--bg-dark', '--bg-sidebar', '--bg-card', '--bg-elevated']) {
      for (const texto of textos) {
        const valor = contraste(color(texto), color(fondo));
        expect(valor, `${texto} sobre ${fondo} da ${valor.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('el_texto_blanco_sobre_el_boton_rojo_cumple_4_5_a_1', () => {
    expect(contraste(color('--text-on-accent'), color('--accent'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(color('--text-on-accent'), color('--accent-hover'))).toBeGreaterThanOrEqual(4.5);
  });

  it('el_rojo_de_acento_no_se_usa_como_color_de_texto', () => {
    expect(css, 'el rojo #dc2626 no sirve como texto sobre las tarjetas').not.toMatch(/(^|[^-])color:\s*var\(--accent\)/m);
  });

  it('el_foco_y_el_borde_de_los_campos_se_distinguen_al_menos_3_a_1', () => {
    for (const fondo of ['--bg-card', '--bg-elevated']) {
      expect(contraste(color('--focus-ring'), color(fondo)), `foco sobre ${fondo}`).toBeGreaterThanOrEqual(3);
    }
    expect(contraste(color('--border-input'), color('--bg-card'))).toBeGreaterThanOrEqual(3);
  });

  it('tarjetas_botones_y_dialogos_no_usan_desenfoque_ni_forma_de_capsula', () => {
    for (const selector of ['.card', '.stat-card,\n.bar-chart', '.dialog-backdrop', '.dialog', '.login-showcase']) {
      expect(bloque(selector), `${selector} no debe usar desenfoque`).not.toMatch(/backdrop-filter/);
    }
    expect(bloque('.btn')).toMatch(/border-radius:\s*var\(--radius-btn\)/);
    expect(variable('--radius-btn')).toBe('8px');
    expect(variable('--radius-input')).toBe('8px');
    expect(variable('--radius-card')).toBe('14px');
  });

  it('el_boton_de_peligro_se_distingue_por_contorno_e_icono_y_no_solo_por_color', () => {
    expect(bloque('.btn-danger')).toMatch(/background:\s*transparent/);
    expect(bloque('.btn-danger')).toMatch(/border-color:\s*var\(--color-error-text\)/);
    expect(bloque('.btn-danger::before')).toMatch(/mask:/);
  });

  it('los_controles_crecen_a_44_px_en_pantallas_tactiles', () => {
    expect(css).toMatch(/@media \(max-width: 768px\), \(pointer: coarse\) \{\s*:root \{\s*--control-height: 2\.75rem;/);
  });
});

describe('mensajes', () => {
  it('el_error_se_anuncia_como_alerta', () => {
    render(<Message type="error">No se pudo guardar.</Message>);
    expect(screen.getByRole('alert')).toHaveClass('message', 'message-error');
  });

  it('aviso_e_informacion_se_muestran_con_su_propio_estilo_y_rol_status', () => {
    const { rerender } = render(<Message type="warning">Revisa los datos.</Message>);
    expect(screen.getByRole('status')).toHaveClass('message-warning');
    rerender(<Message type="info">Dato informativo.</Message>);
    expect(screen.getByRole('status')).toHaveClass('message-info');
  });

  it('un_tipo_desconocido_se_muestra_como_exito', () => {
    render(<Message type="otro">Listo.</Message>);
    expect(screen.getByRole('status')).toHaveClass('message-success');
  });

  it('sin_texto_no_muestra_nada', () => {
    const { container } = render(<Message type="error">{''}</Message>);
    expect(container).toBeEmptyDOMElement();
  });
});
