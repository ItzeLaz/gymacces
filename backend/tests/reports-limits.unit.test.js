import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CSV_DETAIL_LIMIT, PDF_DETAIL_LIMIT, checkExportLimit } from '../src/services/reports.service.js';

// Límites de exportación sin insertar 100 001 filas (feature 005, FR-007, T058)

describe('límites de exportación', () => {
  it('decide_el_contenido_de_la_exportacion_segun_el_numero_de_registros', () => {
    assert.equal(PDF_DETAIL_LIMIT, 5000);
    assert.equal(CSV_DETAIL_LIMIT, 100000);
    assert.deepEqual(checkExportLimit(5000, 'pdf'), { incluye_detalle: true });
    assert.deepEqual(checkExportLimit(5001, 'pdf'), { incluye_detalle: false }, 'el PDF omite el detalle');
    assert.deepEqual(checkExportLimit(100001, 'pdf'), { incluye_detalle: false }, 'el PDF nunca se rechaza');
    assert.deepEqual(checkExportLimit(100000, 'csv'), { incluye_detalle: true });
    assert.throws(
      () => checkExportLimit(100001, 'csv'),
      (error) => {
        assert.equal(error.name, 'AppError');
        assert.equal(error.status, 422);
        assert.equal(error.message, 'El reporte tiene demasiados registros para exportar. Reduce el periodo.');
        return true;
      },
    );
  });
});
