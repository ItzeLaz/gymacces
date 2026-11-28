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
