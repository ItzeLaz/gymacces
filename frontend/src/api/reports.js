import { apiRequest } from './client.js';

// Reportes financiero y de accesos (feature 005, contracts/api.md). Devuelven { data, meta }.

export function getFinancialReport(params) {
  return apiRequest('/reports/financial', { query: params });
}

export function getAccessReport(params) {
  return apiRequest('/reports/access', { query: params });
}

// Datos completos para exportar a PDF o CSV (historia 4)
export function exportFinancialReport(params) {
  return apiRequest('/reports/financial/export', { query: params });
}

export function exportAccessReport(params) {
  return apiRequest('/reports/access/export', { query: params });
}
