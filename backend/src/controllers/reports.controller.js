import * as reportsService from '../services/reports.service.js';
import { getPagination, sendList } from '../utils/response.js';

// Controladores de los reportes financiero y de accesos (feature 005, contracts/api.md)

const reportPagination = (query) =>
  getPagination({ page: query.page, limit: query.limit ?? reportsService.DEFAULT_REPORT_LIMIT });

export async function financial(req, res) {
  const { desde, hasta, metodo_pago } = req.validatedQuery;
  const { data, meta } = await reportsService.getFinancialReport(
    { desde, hasta, metodo_pago: metodo_pago || null, ...reportPagination(req.validatedQuery) },
    req.user,
  );
  sendList(res, data, meta);
}

export async function access(req, res) {
  const { desde, hasta, id_cliente, resultado } = req.validatedQuery;
  const { data, meta } = await reportsService.getAccessReport({
    desde,
    hasta,
    id_cliente: id_cliente || null,
    resultado: resultado || null,
    ...reportPagination(req.validatedQuery),
  });
  sendList(res, data, meta);
}

// Exportación: respuesta { data, meta } con el detalle completo; el archivo se arma en el navegador
export async function financialExport(req, res) {
  const { desde, hasta, metodo_pago, formato } = req.validatedQuery;
  const { data, meta } = await reportsService.exportFinancialReport(
    { desde, hasta, metodo_pago: metodo_pago || null },
    formato,
    req.user,
  );
  res.status(200).json({ data, meta });
}

export async function accessExport(req, res) {
  const { desde, hasta, id_cliente, resultado, formato } = req.validatedQuery;
  const { data, meta } = await reportsService.exportAccessReport(
    { desde, hasta, id_cliente: id_cliente || null, resultado: resultado || null },
    formato,
    req.user,
  );
  res.status(200).json({ data, meta });
}
