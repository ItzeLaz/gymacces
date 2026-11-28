import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Raíz del repositorio: database/..
export function repoRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
}

// Carpeta por omisión de los respaldos, siempre fuera del repositorio (research R-07)
export function defaultBackupDir({ homedir = os.homedir } = {}) {
  return path.join(homedir(), 'gymaccess-respaldos');
}

// Ruta real de una carpeta que puede no existir todavía: resuelve el primer ancestro existente
// (siguiendo enlaces) y le agrega el resto
function realPath(dir) {
  let actual = path.resolve(dir);
  const resto = [];
  while (!fs.existsSync(actual)) {
    const padre = path.dirname(actual);
    if (padre === actual) break;
    resto.unshift(path.basename(actual));
    actual = padre;
  }
  return path.join(fs.realpathSync.native(actual), ...resto);
}

// Lanza un error si la carpeta queda dentro del repositorio (FR-010)
export function assertOutsideRepo(dir, { repoRoot: root = repoRoot() } = {}) {
  const destino = realPath(dir);
  const relativa = path.relative(realPath(root), destino);
  const dentro = relativa === '' || (!relativa.startsWith('..') && !path.isAbsolute(relativa));
  if (dentro) {
    throw new Error(
      `No se puede guardar el respaldo dentro del repositorio: ${destino}. Usa una carpeta fuera, por ejemplo ~/gymaccess-respaldos.`,
    );
  }
  return destino;
}
