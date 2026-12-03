import { formatMoney } from '../components/Money.jsx';
import { METHOD_LABELS } from '../components/PaymentsSection.jsx';
import { ACCESS_REASON_LABELS } from './accessReasons.js';
import { csvDateTime } from './csv.js';

// PDF de los reportes con jsPDF y jspdf-autotable (feature 005, research R-04 y R-05).
// Las librerías se cargan con import() solo al exportar, para no aumentar la carga inicial.
// Las fuentes estándar (Helvetica, WinAnsi) ya incluyen tildes, eñes, ¿ y ¡.

const number = new Intl.NumberFormat('es-MX');
const MARGIN = 40;
const RESULT_LABELS = { autorizado: 'Autorizado', rechazado: 'Rechazado' };
const HEAD_STYLE = { fillColor: [220, 38, 38], textColor: 255 };

async function loadLibraries() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable };
}

// Escribe líneas de texto y devuelve la nueva posición vertical
function writeLines(doc, lines, y, { size = 10, bold = false } = {}) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  let current = y;
  for (const line of lines) {
    doc.text(line, MARGIN, current);
    current += size + 6;
  }
  return current;
}

function header(doc, titulo, data, meta, filtros) {
  let y = writeLines(doc, ['GymAccess'], 50, { size: 18, bold: true });
  y = writeLines(doc, [titulo], y, { size: 14, bold: true });
  return writeLines(
    doc,
    [
      `Periodo: ${data.periodo.desde} a ${data.periodo.hasta}`,
      ...filtros,
      `Generado el ${new Date(meta.generado_en).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })}`,
      `Generado por: ${meta.generado_por.nombre}`,
    ],
    y + 4,
  );
}

function section(doc, autoTable, titulo, y, head, body) {
  const start = writeLines(doc, [titulo], y + 8, { size: 12, bold: true });
  autoTable(doc, { startY: start - 8, head: [head], body, margin: { left: MARGIN, right: MARGIN }, headStyles: HEAD_STYLE });
  return doc.lastAutoTable.finalY + 12;
}

function detailNote(doc, meta, y) {
  return writeLines(doc, [`El detalle tiene ${meta.total} registros; descárgalo en CSV`], y + 8, { bold: true });
}

function pageNumbers(doc) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Página ${page} de ${pages}`, doc.internal.pageSize.getWidth() - MARGIN, doc.internal.pageSize.getHeight() - 20, {
      align: 'right',
    });
  }
}

const fullName = (cliente) => (cliente ? `${cliente.nombre} ${cliente.apellido}` : 'No identificado');

// Devuelve el documento de jsPDF; las pruebas leen su texto con { compress: false }
export async function renderFinancialPdf(data, meta, { compress = true } = {}) {
  const { jsPDF, autoTable } = await loadLibraries();
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress });
  const metodo = data.filtros.metodo_pago ? METHOD_LABELS[data.filtros.metodo_pago] : 'Todos';
  let y = header(doc, 'Reporte financiero de ingresos', data, meta, [`Método de pago: ${metodo}`]);
  y = writeLines(doc, [`Total de ingresos: ${formatMoney(data.total)}`, `Pagos: ${number.format(data.cantidad)}`], y + 8, {
    size: 12,
    bold: true,
  });
  y = section(
    doc,
    autoTable,
    'Por método de pago',
    y,
    ['Método', 'Pagos', 'Total'],
    data.por_metodo.map((fila) => [METHOD_LABELS[fila.metodo_pago] ?? fila.metodo_pago, number.format(fila.cantidad), formatMoney(fila.total)]),
  );
  y = section(
    doc,
    autoTable,
    'Por tipo de membresía',
    y,
    ['Tipo', 'Pagos', 'Total'],
    data.por_tipo.map((fila) => [fila.tipo, number.format(fila.cantidad), formatMoney(fila.total)]),
  );
  if (meta.incluye_detalle) {
    section(
      doc,
      autoTable,
      'Detalle de pagos',
      y,
      ['Fecha de pago', 'Cliente', 'Tipo', 'Método', 'Monto'],
      data.detalle.map((pago) => [
        csvDateTime(pago.fecha_pago),
        fullName(pago.cliente),
        pago.tipo ?? '—',
        METHOD_LABELS[pago.metodo_pago] ?? pago.metodo_pago,
        formatMoney(pago.monto),
      ]),
    );
  } else {
    detailNote(doc, meta, y);
  }
  pageNumbers(doc);
  return doc;
}

export async function renderAccessPdf(data, meta, { compress = true } = {}) {
  const { jsPDF, autoTable } = await loadLibraries();
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress });
  const filtros = [
    `Cliente: ${data.filtros.id_cliente ? `#${data.filtros.id_cliente}` : 'Todos'}`,
    `Resultado: ${data.filtros.resultado ? RESULT_LABELS[data.filtros.resultado] : 'Todos'}`,
  ];
  let y = header(doc, 'Reporte de accesos', data, meta, filtros);
  y = writeLines(
    doc,
    [
      `Total de accesos: ${number.format(data.totales.total)}`,
      `Autorizados: ${number.format(data.totales.autorizados)}`,
      `Rechazados: ${number.format(data.totales.rechazados)}`,
    ],
    y + 8,
    { size: 12, bold: true },
  );
  y = section(
    doc,
    autoTable,
    'Rechazos por motivo',
    y,
    ['Motivo', 'Rechazos'],
    data.rechazos_por_motivo.map((fila) => [ACCESS_REASON_LABELS[fila.motivo] ?? fila.motivo, number.format(fila.cantidad)]),
  );
  // Guion simple en la franja: la raya no siempre se codifica bien con las fuentes estándar
  y = section(
    doc,
    autoTable,
    'Accesos por hora',
    y,
    ['Franja', 'Accesos', 'Nota'],
    data.por_hora.map((franja) => {
      const hh = String(franja.hora).padStart(2, '0');
      return [`${hh}:00-${hh}:59`, number.format(franja.cantidad), franja.pico ? 'Hora pico' : ''];
    }),
  );
  if (meta.incluye_detalle) {
    section(
      doc,
      autoTable,
      'Detalle de accesos',
      y,
      ['Fecha y hora', 'Cliente', 'Resultado', 'Motivo'],
      data.detalle.map((acceso) => [
        csvDateTime(acceso.fecha_hora),
        fullName(acceso.cliente),
        RESULT_LABELS[acceso.resultado] ?? acceso.resultado,
        acceso.motivo ? ACCESS_REASON_LABELS[acceso.motivo] ?? acceso.motivo : '—',
      ]),
    );
  } else {
    detailNote(doc, meta, y);
  }
  pageNumbers(doc);
  return doc;
}

// Blob listo para descargar
export async function buildFinancialPdf(data, meta, options) {
  return (await renderFinancialPdf(data, meta, options)).output('blob');
}

export async function buildAccessPdf(data, meta, options) {
  return (await renderAccessPdf(data, meta, options)).output('blob');
}
