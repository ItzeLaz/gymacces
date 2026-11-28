import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { visibleState } from '../src/services/consents.service.js';

// Estado que ve la persona según el consentimiento vigente y el más reciente (data-model 2)
describe('estado visible de un consentimiento', () => {
  it('el_estado_visible_distingue_vigente_por_actualizar_revocado_y_sin_consentimiento', () => {
    const vigenteActual = { estado: 'vigente', version: '1.0' };
    const vigenteAnterior = { estado: 'vigente', version: 'previa' };
    const revocado = { estado: 'revocado', version: '1.0' };

    assert.equal(visibleState(vigenteActual, vigenteActual, '1.0'), 'vigente', 'vigente de la versión actual');
    assert.equal(visibleState(vigenteAnterior, vigenteAnterior, '1.0'), 'por_actualizar', 'vigente de otra versión');
    assert.equal(visibleState(null, revocado, '1.0'), 'revocado', 'sin vigente y el último revocado');
    assert.equal(visibleState(null, null, '1.0'), 'sin_consentimiento', 'sin ningún consentimiento');
  });
});
