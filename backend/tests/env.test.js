import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Arranque con la configuración incompleta (feature 005, historia 6, FR-014)

const backendDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('variables de entorno obligatorias', () => {
  it('el_backend_no_arranca_si_falta_una_variable_obligatoria', () => {
    // JWT_SECRET vacío en lugar de borrado: dotenv no sobrescribe una variable que ya existe, aunque
    // esté vacía, así que backend/.env no la vuelve a rellenar en el proceso hijo
    const env = { ...process.env, JWT_SECRET: '' };
    const resultado = spawnSync(process.execPath, ['-e', "import('./src/config/env.js')"], {
      cwd: backendDir,
      env,
      encoding: 'utf8',
    });

    assert.equal(resultado.status, 1, 'el proceso debe terminar con código 1');
    assert.match(resultado.stderr, /Faltan variables de entorno obligatorias: JWT_SECRET/);
    // Solo se revisan los valores no vacíos: includes('') siempre sería verdadero
    for (const nombre of ['DB_PASSWORD', 'FACE_DATA_KEY', 'DB_USER']) {
      const valor = process.env[nombre];
      if (valor) assert.ok(!resultado.stderr.includes(valor), `el mensaje no debe mostrar el valor de ${nombre}`);
    }
  });
});
