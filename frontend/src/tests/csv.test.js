import { describe, it, expect } from 'vitest';
import { accessCsv, financialCsv, toCsv } from '../utils/csv.js';

// CSV de los reportes generado en el navegador (feature 005, historia 4, research R-04)

const BOM = '﻿';
// Fechas construidas en hora local para que la prueba no dependa de la zona de la máquina
const local = (y, m, d, h, min) => new Date(y, m - 1, d, h, min).toISOString();

const lines = (csv) => csv.slice(BOM.length).split('\r\n');

const FINANCIAL = {
  total: '950.50',
  detalle: [
    {
      id_pago: 1,
      fecha_pago: local(2026, 11, 20, 9, 5),
      cliente: { id_cliente: 4, nombre: 'José', apellido: 'Muñoz' },
      tipo: 'Mensual',
      metodo_pago: 'transferencia',
      monto: '450.50',
    },
  ],
};

const ACCESS = {
  totales: { total: 2, autorizados: 1, rechazados: 1 },
  detalle: [
    { id_acceso: 2, fecha_hora: local(2026, 11, 20, 7, 30), cliente: null, resultado: 'rechazado', motivo: 'rostro_no_identificado' },
    {
      id_acceso: 1,
      fecha_hora: local(2026, 11, 20, 7, 0),
      cliente: { id_cliente: 4, nombre: 'Ana', apellido: 'Pérez' },
      resultado: 'autorizado',
      motivo: null,
    },
  ],
};

describe('generación de CSV', () => {
  it('agrega_bom_utf8_y_fin_de_linea_crlf', () => {
    const csv = toCsv(['A', 'B'], [['1', '2']]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toBe(`${BOM}A,B\r\n1,2`);
  });

  it('escapa_comillas_comas_y_saltos_de_linea', () => {
    const csv = toCsv(['Campo'], [['Pérez, Ana'], ['Dijo "hola"'], ['línea\nnueva']]);
    expect(csv).toBe(`${BOM}Campo\r\n"Pérez, Ana"\r\n"Dijo ""hola"""\r\n"línea\nnueva"`);
  });

  it('neutraliza_campos_que_empiezan_con_igual_mas_menos_arroba_tab_o_retorno', () => {
    const peligrosos = ['=SUMA(A1)', '+1', '-2', '@cmd', '\tx', '\rx'];
    const csv = toCsv(['Campo'], peligrosos.map((valor) => [valor]));
    // El retorno de carro obliga además a usar comillas
    expect(csv).toBe(`${BOM}Campo\r\n'=SUMA(A1)\r\n'+1\r\n'-2\r\n'@cmd\r\n'\tx\r\n"'\rx"`);
    expect(toCsv(['Monto'], [['450.50']]), 'un número normal no cambia').toBe(`${BOM}Monto\r\n450.50`);
  });

  it('genera_encabezados_en_espanol_del_reporte_de_ingresos', () => {
    const [encabezado, fila] = lines(financialCsv(FINANCIAL));
    expect(encabezado).toBe('Fecha de pago,Cliente,Tipo de membresía,Método de pago,Monto');
    expect(fila).toBe('2026-11-20 09:05,José Muñoz,Mensual,Transferencia,450.50');
  });

  it('genera_encabezados_en_espanol_del_reporte_de_accesos', () => {
    const [encabezado] = lines(accessCsv(ACCESS));
    expect(encabezado).toBe('Fecha y hora,Cliente,Resultado,Motivo de rechazo');
  });

  it('usa_no_identificado_y_etiquetas_en_espanol_en_accesos', () => {
    const [, rechazo, autorizado] = lines(accessCsv(ACCESS));
    expect(rechazo).toBe('2026-11-20 07:30,No identificado,Rechazado,Rostro no identificado');
    expect(autorizado).toBe('2026-11-20 07:00,Ana Pérez,Autorizado,');
  });

  it('no_incluye_filas_de_totales', () => {
    expect(lines(financialCsv(FINANCIAL))).toHaveLength(2);
    expect(financialCsv(FINANCIAL)).not.toContain('950.50');
    expect(lines(accessCsv(ACCESS))).toHaveLength(3);
  });
});
