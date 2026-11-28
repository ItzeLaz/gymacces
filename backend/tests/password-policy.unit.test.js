import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkProductionPassword } from '../../database/scripts/lib/passwordPolicy.js';

// Regla de la contraseña del administrador de producción (feature 007, historia 2, FR-005)

const LONGITUD = 'La contraseña debe tener al menos 12 caracteres y no más de 72 bytes.';
const COMPOSICION = 'La contraseña debe incluir una mayúscula, una minúscula y un número.';
const DESARROLLO = 'Esa contraseña es la de desarrollo y no se permite en producción.';

describe('contraseña de producción', () => {
  it('rechaza_la_contrasena_de_desarrollo_sin_distinguir_mayusculas', () => {
    for (const password of ['Admin1234', 'admin1234', 'ADMIN1234']) {
      assert.equal(checkProductionPassword(password), DESARROLLO, `debe rechazar ${password}`);
    }
  });

  it('rechaza_contrasenas_cortas_o_de_mas_de_72_bytes', () => {
    assert.equal(checkProductionPassword('Corta1Aa'), LONGITUD);
    assert.equal(checkProductionPassword(`Aa1${'x'.repeat(70)}`), LONGITUD, '73 caracteres');
    const conTildes = `Contraseña1Ñ${'ñ'.repeat(30)}`;
    assert.ok(conTildes.length < 72 && Buffer.byteLength(conTildes) > 72);
    assert.equal(checkProductionPassword(conTildes), LONGITUD, 'más de 72 bytes en UTF-8');
  });

  it('exige_mayuscula_minuscula_y_numero', () => {
    for (const password of ['sinmayusculas123', 'SINMINUSCULAS123', 'SinNumerosAqui']) {
      assert.equal(checkProductionPassword(password), COMPOSICION, `debe rechazar ${password}`);
    }
  });

  it('acepta_una_contrasena_fuerte', () => {
    assert.equal(checkProductionPassword('Gimnasio2026Seguro'), null);
  });
});
