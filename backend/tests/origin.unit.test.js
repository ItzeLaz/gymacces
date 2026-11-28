import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isValidProductionOrigin, normalizeOrigin } from '../src/utils/origin.js';

// Origen permitido del frontend en producción (feature 007, historia 1, FR-002)

describe('origen del frontend', () => {
  it('quita_la_barra_final', () => {
    assert.equal(normalizeOrigin('https://gymaccess.vercel.app/'), 'https://gymaccess.vercel.app');
    assert.equal(normalizeOrigin('https://gymaccess.vercel.app'), 'https://gymaccess.vercel.app');
  });

  it('acepta_una_url_https_publica', () => {
    assert.equal(isValidProductionOrigin('https://gymaccess.vercel.app'), true);
    assert.equal(isValidProductionOrigin('https://gymaccess.vercel.app/'), true);
  });

  it('rechaza_http_localhost_y_textos_que_no_son_url', () => {
    for (const origen of [
      'http://gymaccess.vercel.app',
      'https://localhost:5173',
      'https://127.0.0.1',
      'https://[::1]',
      'no-es-url',
      '',
    ]) {
      assert.equal(isValidProductionOrigin(origen), false, `debe rechazar ${origen || '(vacío)'}`);
    }
  });
});
