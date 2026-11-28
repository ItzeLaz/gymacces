import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadEnvFile } from '../../database/scripts/lib/envFile.js';

// Carga aislada del archivo de conexión de producción (feature 007, research R-09)

const COMPLETO = 'DB_HOST=host.ejemplo\nDB_PORT=3306\nDB_USER=root\nDB_PASSWORD=secreta\nDB_NAME=railway\n';

describe('carga del archivo de conexión', () => {
  let dir;
  const escribir = (nombre, contenido) => {
    const ruta = path.join(dir, nombre);
    fs.writeFileSync(ruta, contenido);
    return ruta;
  };

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gymaccess-env-'));
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('carga_solo_el_archivo_indicado_y_fija_produccion', () => {
    const target = {};
    const { warnings } = loadEnvFile(escribir('completo.env', COMPLETO), { target });
    assert.equal(target.DB_HOST, 'host.ejemplo');
    assert.equal(target.DB_NAME, 'railway');
    assert.equal(target.NODE_ENV, 'production', 'debe fijar NODE_ENV=production');
    assert.deepEqual(warnings, []);
    assert.notEqual(process.env.NODE_ENV, 'production', 'no debe tocar el entorno de la prueba');
  });

  it('rechaza_si_falta_o_esta_vacia_una_variable_de_conexion', () => {
    const sinPassword = escribir('sin.env', COMPLETO.replace('DB_PASSWORD=secreta\n', ''));
    const vacia = escribir('vacia.env', COMPLETO.replace('DB_PASSWORD=secreta', 'DB_PASSWORD='));
    for (const archivo of [sinPassword, vacia]) {
      assert.throws(
        () => loadEnvFile(archivo, { target: {} }),
        (error) => {
          assert.match(error.message, /Faltan variables de conexión en .*: DB_PASSWORD/);
          assert.ok(!error.message.includes('host.ejemplo'), 'el mensaje no debe mostrar valores');
          return true;
        },
      );
    }
  });

  it('no_completa_con_valores_de_desarrollo', () => {
    const archivo = escribir('sin2.env', COMPLETO.replace('DB_PASSWORD=secreta\n', ''));
    assert.throws(() => loadEnvFile(archivo, { target: { DB_PASSWORD: 'dev' } }), /DB_PASSWORD/);
  });

  it('rechaza_un_archivo_inexistente', () => {
    assert.throws(() => loadEnvFile(path.join(dir, 'no-existe.env'), { target: {} }), /No existe el archivo/);
  });

  it('advierte_si_el_archivo_trae_ADMIN_PASSWORD', () => {
    const target = {};
    const { warnings } = loadEnvFile(escribir('admin.env', `${COMPLETO}ADMIN_PASSWORD=Algo2026\n`), { target });
    assert.equal(target.ADMIN_PASSWORD, undefined, 'no debe copiar ADMIN_PASSWORD');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /ADMIN_PASSWORD/);
  });
});
