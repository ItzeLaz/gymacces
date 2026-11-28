import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const databaseDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const REQUIRED = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];

// Carga un archivo de conexión aparte (por ejemplo database/.env.production) y deja
// NODE_ENV=production. Debe llamarse ANTES del import() dinámico de connection.js: connection.js
// carga database/.env sin sobrescribir, así que las claves de este archivo tienen prioridad y nunca
// se completan con valores de desarrollo. Nunca copia ADMIN_PASSWORD (research R-09).
export function loadEnvFile(file, { target = process.env, cwd = databaseDir } = {}) {
  const ruta = path.resolve(cwd, file);
  if (!fs.existsSync(ruta)) {
    throw new Error(`No existe el archivo de conexión: ${file}.`);
  }
  const valores = dotenv.parse(fs.readFileSync(ruta));

  const faltantes = REQUIRED.filter((nombre) => !valores[nombre]);
  if (faltantes.length > 0) {
    throw new Error(`Faltan variables de conexión en ${file}: ${faltantes.join(', ')}.`);
  }

  const warnings = [];
  for (const [nombre, valor] of Object.entries(valores)) {
    if (nombre === 'ADMIN_PASSWORD') {
      warnings.push(
        `El archivo ${file} contiene ADMIN_PASSWORD. Se ignora: bórrala del archivo, la contraseña se pide al ejecutar el comando.`,
      );
      continue;
    }
    target[nombre] = valor;
  }
  target.NODE_ENV = 'production';
  return { warnings };
}
