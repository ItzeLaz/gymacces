import { query } from 'express-validator';
import { daysBetween, isValidDate } from '../utils/dates.js';
import { paginationQuery } from './common.js';

// Validadores de los reportes (feature 005, FR-004, research R-06). Usan los mensajes exactos del
// spec, por eso no reutilizan dateRangeQuery() de common.js, cuyos textos usan otras pantallas.

export const EXPORT_FORMATS = Object.freeze(['pdf', 'csv']);
export const PAYMENT_METHODS = Object.freeze(['efectivo', 'tarjeta', 'transferencia']);
export const ACCESS_RESULTS = Object.freeze(['autorizado', 'rechazado']);

const MAX_PERIOD_DAYS = 366;

const requiredDate = (field, label) =>
  query(field)
    .exists({ values: 'falsy' })
    .withMessage(`${label} es obligatoria.`)
    .bail()
    .custom((value) => isValidDate(value))
    .withMessage(`${label} debe ser una fecha válida con formato AAAA-MM-DD.`);

// Periodo obligatorio: inicial no posterior a la final y como máximo 366 días
export const reportPeriodQuery = () => [
  requiredDate('desde', 'La fecha inicial'),
  requiredDate('hasta', 'La fecha final')
    .bail()
    .custom((hasta, { req }) => {
      const { desde } = req.query;
      if (!isValidDate(desde)) return true;
      if (desde > hasta) throw new Error('La fecha inicial no puede ser posterior a la fecha final.');
      if (daysBetween(desde, hasta) > MAX_PERIOD_DAYS) throw new Error('El periodo no puede ser mayor a un año.');
      return true;
    }),
];

export const formatQuery = () =>
  query('formato').isIn(EXPORT_FORMATS).withMessage('El formato debe ser "pdf" o "csv".');

export const paymentMethodQuery = () =>
  query('metodo_pago')
    .optional({ values: 'falsy' })
    .isIn(PAYMENT_METHODS)
    .withMessage('El método de pago no es válido.');

export const accessFiltersQuery = () => [
  query('id_cliente').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('El cliente no es válido.').toInt(),
  query('resultado')
    .optional({ values: 'falsy' })
    .isIn(ACCESS_RESULTS)
    .withMessage('El resultado debe ser "autorizado" o "rechazado".'),
];

export const reportPagination = () => paginationQuery();

export const financialReportRules = [...reportPeriodQuery(), paymentMethodQuery(), ...reportPagination()];
export const financialExportRules = [...reportPeriodQuery(), paymentMethodQuery(), formatQuery()];
export const accessReportRules = [...reportPeriodQuery(), ...accessFiltersQuery(), ...reportPagination()];
export const accessExportRules = [...reportPeriodQuery(), ...accessFiltersQuery(), formatQuery()];
