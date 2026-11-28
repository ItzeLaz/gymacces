import { describe, it, expect } from 'vitest';
import { renderAccessPdf, renderFinancialPdf } from '../utils/reportPdf.js';

// PDF de los reportes generado en el navegador con jsPDF (feature 005, historia 4, research R-05).
// Se genera sin compresión para poder buscar el texto dentro del archivo.

const META = {
  total: 1,
  formato: 'pdf',
  generado_en: '2026-11-27T18:05:11.000Z',
  generado_por: { id_usuario: 1, nombre: 'Administradora Núñez' },
  incluye_detalle: true,
};

const FINANCIAL = {
  periodo: { desde: '2026-11-01', hasta: '2026-11-30' },
  filtros: { metodo_pago: 'tarjeta' },
  total: '950.50',
  cantidad: 1,
  por_metodo: [{ metodo_pago: 'tarjeta', cantidad: 1, total: '950.50' }],
  por_tipo: [{ id_tipo_membresia: 1, tipo: 'Mensual', cantidad: 1, total: '950.50' }],
  detalle: [
    {
      id_pago: 9,
      fecha_pago: '2026-11-20T17:00:00.000Z',
      cliente: { id_cliente: 4, nombre: 'José', apellido: 'Muñoz' },
      tipo: 'Mensual',
      metodo_pago: 'tarjeta',
      monto: '950.50',
    },
  ],
};

const MOTIVOS = [
  'rostro_no_identificado',
  'cliente_inactivo',
  'sin_membresia_vigente',
  'membresia_vencida',
  'membresia_suspendida',
  'membresia_cancelada',
];

const ACCESS = {
  periodo: { desde: '2026-11-01', hasta: '2026-11-30' },
  filtros: { id_cliente: null, resultado: null },
  totales: { total: 5001, autorizados: 5000, rechazados: 1 },
  rechazos_por_motivo: MOTIVOS.map((motivo) => ({ motivo, cantidad: motivo === 'membresia_vencida' ? 1 : 0 })),
  por_hora: Array.from({ length: 24 }, (_, hora) => ({ hora, cantidad: hora === 7 ? 9 : 0, pico: hora === 7 })),
  detalle: [],
};

const text = (doc) => doc.output();

describe('PDF de los reportes', () => {
  it('incluye_encabezado_gymaccess_periodo_filtros_fecha_y_usuario', async () => {
    const pdf = text(await renderFinancialPdf(FINANCIAL, META, { compress: false }));
    expect(pdf).toContain('GymAccess');
    expect(pdf).toContain('Reporte financiero de ingresos');
    expect(pdf).toContain('Periodo: 2026-11-01 a 2026-11-30');
    expect(pdf).toContain('Método de pago: Tarjeta');
    expect(pdf).toContain('Generado el');
    expect(pdf).toContain('Generado por: Administradora Núñez');
  });

  it('incluye_total_y_desgloses_del_reporte_de_ingresos', async () => {
    const pdf = text(await renderFinancialPdf(FINANCIAL, META, { compress: false }));
    expect(pdf).toContain('Total de ingresos: $950.50');
    expect(pdf).toContain('Por método de pago');
    expect(pdf).toContain('Por tipo de membresía');
    expect(pdf).toContain('Mensual');
  });

  it('incluye_totales_motivos_y_franjas_con_hora_pico_del_reporte_de_accesos', async () => {
    const pdf = text(await renderAccessPdf(ACCESS, { ...META, total: 5001, incluye_detalle: false }, { compress: false }));
    expect(pdf).toContain('Reporte de accesos');
    expect(pdf).toContain('Autorizados: 5,000');
    expect(pdf).toContain('Membresía vencida');
    // En el PDF la franja usa guion simple: la raya no siempre se codifica bien en WinAnsi
    expect(pdf).toContain('07:00-07:59');
    expect(pdf).toContain('Hora pico');
  });

  it('conserva_tildes_y_enies', async () => {
    const pdf = text(await renderFinancialPdf(FINANCIAL, META, { compress: false }));
    expect(pdf).toContain('Muñoz');
    expect(pdf).toContain('José');
  });

  it('con_mas_de_5000_registros_agrega_la_nota_y_omite_el_detalle', async () => {
    const pdf = text(await renderAccessPdf(ACCESS, { ...META, total: 5001, incluye_detalle: false }, { compress: false }));
    expect(pdf).toContain('El detalle tiene 5001 registros; descárgalo en CSV');
    expect(pdf).not.toContain('Detalle de accesos');
  });
});
