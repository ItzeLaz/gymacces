import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { assertOutsideRepo, defaultBackupDir, repoRoot } from '../../database/scripts/lib/safePath.js';

// Los respaldos nunca se guardan dentro del repositorio (feature 007, historia 4, FR-010)

const MENSAJE = /No se puede guardar el respaldo dentro del repositorio: .*Usa una carpeta fuera/;

describe('carpeta de respaldos', () => {
  it('rechaza_la_raiz_del_repositorio_y_sus_subcarpetas', () => {
    const raiz = repoRoot();
    assert.throws(() => assertOutsideRepo(raiz), MENSAJE);
    assert.throws(() => assertOutsideRepo(path.join(raiz, 'database', 'respaldos')), MENSAJE);
    assert.throws(() => assertOutsideRepo(path.join(raiz, 'no-existe', 'tampoco')), MENSAJE, 'carpeta que aún no existe');
  });

  it('rechaza_una_ruta_relativa_que_resuelve_dentro', () => {
    const relativa = path.relative(process.cwd(), path.join(repoRoot(), 'respaldos'));
    assert.throws(() => assertOutsideRepo(relativa), MENSAJE);
  });

  it('acepta_carpetas_fuera_del_repositorio', () => {
    assert.doesNotThrow(() => assertOutsideRepo(os.tmpdir()));
    assert.doesNotThrow(() => assertOutsideRepo(path.join(os.tmpdir(), 'gymaccess-no-existe', 'sub')));
    assert.doesNotThrow(() => assertOutsideRepo(defaultBackupDir()));
  });

  it('la_carpeta_por_omision_esta_en_el_directorio_personal', () => {
    assert.equal(defaultBackupDir({ homedir: () => '/home/autora' }), path.join('/home/autora', 'gymaccess-respaldos'));
  });
});
