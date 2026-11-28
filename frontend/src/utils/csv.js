import { METHOD_LABELS } from '../components/PaymentsSection.jsx';
import { ACCESS_REASON_LABELS } from './accessReasons.js';

// CSV de los reportes, generado en el navegador sin dependencias (feature 005, research R-04)

const BOM = '﻿';
// Campos que una hoja de cálculo interpretaría como fórmula (inyección de fórmulas)
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

function cell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// BOM UTF-8 para que Excel muestre tildes y eñes; separador coma y fin de línea CRLF
export function toCsv(headers, rows) {
  return BOM + [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

// Fecha y hora ISO → "AAAA-MM-DD HH:MM" en la hora local, que es la del gimnasio
export function csvDateTime(value) {
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const fullName = (cliente) => (cliente ? `${cliente.nombre} ${cliente.apellido}` : 'No identificado');
const RESULT_LABELS = { autorizado: 'Autorizado', rechazado: 'Rechazado' };

// Una fila por pago, sin totales (data-model 4). El monto va con punto decimal y sin símbolo.
export function financialCsv(data) {
  return toCsv(
    ['Fecha de pago', 'Cliente', 'Tipo de membresía', 'Método de pago', 'Monto'],
    data.detalle.map((pago) => [
      csvDateTime(pago.fecha_pago),
      fullName(pago.cliente),
      pago.tipo ?? '',
      METHOD_LABELS[pago.metodo_pago] ?? pago.metodo_pago,
      pago.monto,
    ]),
  );
}

// Una fila por acceso; el motivo queda vacío en los autorizados (data-model 4)
export function accessCsv(data) {
  return toCsv(
    ['Fecha y hora', 'Cliente', 'Resultado', 'Motivo de rechazo'],
    data.detalle.map((acceso) => [
      csvDateTime(acceso.fecha_hora),
      fullName(acceso.cliente),
      RESULT_LABELS[acceso.resultado] ?? acceso.resultado,
      acceso.motivo ? ACCESS_REASON_LABELS[acceso.motivo] ?? acceso.motivo : '',
    ]),
  );
}

export function csvBlob(text) {
  return new Blob([text], { type: 'text/csv;charset=utf-8' });
}
