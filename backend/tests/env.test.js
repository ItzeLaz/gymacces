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

// Arranque en producción (feature 007, historia 1, FR-001 a FR-004)
describe('arranque en producción', () => {
  const PRODUCCION = {
    NODE_ENV: 'production',
    CORS_ORIGIN: 'https://gymaccess.vercel.app/',
    PRIVACY_CONTROLLER_NAME: 'Gimnasio de Prueba',
    PRIVACY_CONTROLLER_ADDRESS: 'Calle Falsa 123, Ciudad de México',
    DB_PASSWORD: 'contrasena-de-prueba-produccion',
  };
  const SCRIPT = "import('./src/config/env.js').then(({ env }) => console.log(env.corsOrigin, env.isProduction))";

  // Las variables vacías no las rellena backend/.env (dotenv no sobrescribe las que existen)
  function arrancar(cambios = {}, base = PRODUCCION) {
    return spawnSync(process.execPath, ['-e', SCRIPT], {
      cwd: backendDir,
      env: { ...process.env, ...base, ...cambios },
      encoding: 'utf8',
    });
  }

  for (const nombre of ['DB_PASSWORD', 'PRIVACY_CONTROLLER_NAME', 'PRIVACY_CONTROLLER_ADDRESS']) {
    it(`en_produccion_no_arranca_sin_${nombre}`, () => {
      const resultado = arrancar({ [nombre]: '' });
      assert.equal(resultado.status, 1, 'el proceso debe terminar con código 1');
      assert.match(resultado.stderr, new RegExp(`Faltan variables de entorno obligatorias: .*${nombre}`));
      for (const valor of Object.values(PRODUCCION)) {
        assert.ok(!resultado.stderr.includes(valor), 'el mensaje no debe mostrar valores del entorno');
      }
    });
  }

  it('en_produccion_no_arranca_con_cors_http_o_localhost', () => {
    for (const origen of ['http://gymaccess.vercel.app', 'https://localhost:5173', 'no-es-url']) {
      const resultado = arrancar({ CORS_ORIGIN: origen });
      assert.equal(resultado.status, 1, `debe rechazar ${origen}`);
      assert.match(resultado.stderr, /CORS_ORIGIN debe ser la URL HTTPS del frontend desplegado/);
      assert.ok(!resultado.stderr.includes(origen), 'el mensaje no debe mostrar el valor');
    }
  });

  it('en_produccion_arranca_con_la_configuracion_completa', () => {
    const resultado = arrancar();
    assert.equal(resultado.status, 0, `debe arrancar: ${resultado.stderr}`);
    assert.equal(resultado.stdout.trim(), 'https://gymaccess.vercel.app true', 'origen sin barra final');
  });

  it('fuera_de_produccion_no_exige_las_variables_nuevas', () => {
    const resultado = arrancar(
      { NODE_ENV: 'development', PRIVACY_CONTROLLER_NAME: '', PRIVACY_CONTROLLER_ADDRESS: '', CORS_ORIGIN: 'http://localhost:5173' },
      {},
    );
    assert.equal(resultado.status, 0, `debe arrancar: ${resultado.stderr}`);
    assert.equal(resultado.stdout.trim(), 'http://localhost:5173 false');
  });
});
