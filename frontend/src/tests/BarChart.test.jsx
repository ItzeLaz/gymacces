import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BarChart, { MIN_SLOTS } from '../components/BarChart.jsx';

const DATA = [
  { fecha: '2026-10-10', valor: 3 },
  { fecha: '2026-10-11', valor: 0 },
  { fecha: '2026-10-12', valor: 7 },
];

describe('gráfica de barras', () => {
  it('dibuja_una_barra_por_dia_con_su_valor_en_texto', () => {
    const { container } = render(<BarChart title="Accesos por día" data={DATA} />);
    expect(container.querySelectorAll('rect.bar')).toHaveLength(3);
    const titulos = [...container.querySelectorAll('rect.bar title')].map((node) => node.textContent);
    expect(titulos).toEqual(['10 oct: 3', '11 oct: 0', '12 oct: 7']);
  });

  it('la_tabla_alternativa_muestra_los_mismos_valores', () => {
    render(<BarChart title="Ingresos por día" data={DATA} format={(valor) => `$${valor}`} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver datos' }));
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('$7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ocultar datos' })).toBeInTheDocument();
  });

  it('con_todos_los_valores_en_cero_no_falla', () => {
    const { container } = render(<BarChart title="Vacía" data={DATA.map((d) => ({ ...d, valor: 0 }))} />);
    expect(container.querySelectorAll('rect.bar')).toHaveLength(3);
  });

  it('con_pocos_dias_cada_barra_conserva_un_ancho_limitado', () => {
    const { container } = render(<BarChart title="Ingresos por día" data={DATA} />);
    const ancho = Number(container.querySelector('svg').getAttribute('viewBox').split(' ')[2]);
    const barras = [...container.querySelectorAll('rect.bar')];
    barras.forEach((barra) => {
      const proporcion = Number(barra.getAttribute('width')) / ancho;
      expect(proporcion, 'una barra no debe ocupar más que con el mínimo de días').toBeLessThanOrEqual(1 / MIN_SLOTS);
    });
    // Las barras se reparten a lo ancho: la última queda en el último tramo, centrada en su espacio
    const ultima = barras.at(-1);
    expect(Number(ultima.getAttribute('x')) + Number(ultima.getAttribute('width'))).toBeGreaterThan(ancho * 0.8);
  });
});
