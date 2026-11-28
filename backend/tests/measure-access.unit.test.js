import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { measureIdentification, summarize } from '../scripts/measure-access.js';

// Medición del percentil 95 de la identificación facial (feature 007, SC-005, research R-11)

describe('medición del acceso facial', () => {
  it('calcula_la_mediana_y_el_percentil_95_por_rango_mas_cercano', () => {
    const duraciones = Array.from({ length: 100 }, (_, i) => 100 - i);
    assert.deepEqual(summarize(duraciones), { median: 50.5, p95: 95 });
    assert.deepEqual(summarize([7]), { median: 7, p95: 7 });
  });

  it('ejecuta_exactamente_los_intentos_indicados', async () => {
    let llamadas = 0;
    const identify = async (descriptor) => {
      llamadas += 1;
      assert.equal(descriptor.length, 1024, 'debe usar descriptores de 1024 valores');
      return { id_cliente: null, similitud: 0.1 };
    };
    const { durations } = await measureIdentification({ identify, faceCount: 3, attempts: 25 });
    assert.equal(llamadas, 25);
    assert.equal(durations.length, 25);
  });

  it('sin_rostros_activos_no_mide', async () => {
    await assert.rejects(
      measureIdentification({ identify: async () => ({}), faceCount: 0 }),
      /No hay rostros activos para medir\./,
    );
  });
});
