import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { HEADER, ROWS_MARKER, STATEMENT_END } from './backup.js';
import { loadEnvFile } from './lib/envFile.js';

// Restauración de un respaldo de db:backup en una base nueva (feature 007, historia 4,
// research R-08). Convierte la intercalación de MySQL 8 a una que MariaDB 10.4 entiende.

const TARGET_PATTERN = /^[A-Za-z0-9_]{1,64}$/;

// utf8mb4_0900_ai_ci y sus variantes solo existen en MySQL 8; MariaDB 10.4 no las reconoce
export function convertForMariaDb(sql) {
  return sql
    .replace(/utf8mb4_0900_[a-z_]+/g, 'utf8mb4_unicode_ci')
    .replace(/\s*\/\*!80016 DEFAULT ENCRYPTION='N' \*\//g, '');
}

export function splitStatements(text) {
  const body = text.slice(0, text.lastIndexOf(STATEMENT_END) + STATEMENT_END.length);
  return body
    .split(STATEMENT_END)
    .map((sql) => sql.replace(/^(--[^\n]*\n|\s)+/, '').replace(/;\s*$/, ''))
    .filter(Boolean);
}

function expectedRows(text) {
  const line = text.split('\n').find((row) => row.startsWith(ROWS_MARKER));
  if (!line) throw new Error('El archivo no es un respaldo de GymAccess.');
  return JSON.parse(line.slice(ROWS_MARKER.length));
}

const tableOf = (sql) => sql.match(/`([^`]+)`/)?.[1] ?? 'desconocida';

// createServerConnection({ database }) abre una conexión al servidor (sin base si no se indica).
// protectedNames son las bases sobre las que nunca se restaura. Devuelve { tables, rows }.
export async function restoreBackup({
  file,
  target,
  replace = false,
  createServerConnection,
  protectedNames,
  findDamagedText,
}) {
  if (!TARGET_PATTERN.test(target ?? '')) {
    throw new Error('El nombre de la base solo puede tener letras, números y guiones bajos (máximo 64).');
  }
  if (protectedNames.filter(Boolean).some((name) => name.toLowerCase() === target.toLowerCase())) {
    throw new Error(
      'No se puede restaurar sobre la base de la aplicación ni la de pruebas. Usa una base nueva, por ejemplo gym_access_restore.',
    );
  }

  let text;
  try {
    text = zlib.gunzipSync(await fs.promises.readFile(file)).toString('utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`No existe el archivo: ${file}.`);
    throw new Error('El archivo no es un respaldo de GymAccess.');
  }
  if (!text.startsWith(HEADER)) throw new Error('El archivo no es un respaldo de GymAccess.');
  const expected = expectedRows(text);
  const statements = splitStatements(convertForMariaDb(text));

  // El nombre ya se validó con TARGET_PATTERN: los identificadores no se pueden parametrizar
  const server = await createServerConnection();
  try {
    await server.query(
      `CREATE DATABASE IF NOT EXISTS \`${target}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    const [[{ total }]] = await server.query(
      'SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?',
      [target],
    );
    if (Number(total) > 0 && !replace) {
      throw new Error(`La base ${target} ya tiene ${total} tablas. Agrega --replace para reemplazarlas.`);
    }
  } finally {
    await server.end();
  }

  const connection = await createServerConnection({ database: target });
  try {
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    if (replace) {
      const [tables] = await connection.query(
        "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'",
        [target],
      );
      for (const { name } of tables) await connection.query(`DROP TABLE IF EXISTS \`${name}\``);
    }
    for (const [index, sql] of statements.entries()) {
      try {
        await connection.query(sql);
      } catch (error) {
        throw new Error(`Falló la sentencia ${index + 1} (tabla ${tableOf(sql)}): ${error.message}.`);
      }
    }
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    let rows = 0;
    for (const [table, count] of Object.entries(expected)) {
      const [[{ total }]] = await connection.query(`SELECT COUNT(*) AS total FROM \`${table.replaceAll('`', '``')}\``);
      if (Number(total) !== count) {
        throw new Error(`La tabla ${table} tiene ${total} filas y el respaldo indicaba ${count}.`);
      }
      rows += count;
    }

    const damaged = await findDamagedText(target);
    if (damaged.length > 0) {
      const detail = damaged.map((d) => `${d.tabla}.${d.columna} (id ${d.id})`).join(', ');
      throw new Error(`Hay texto dañado en la base restaurada: ${detail}.`);
    }
    return { tables: Object.keys(expected).length, rows };
  } finally {
    await connection.end();
  }
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const file = argValue('--file');
  const target = argValue('--target');
  if (!file || !target) {
    console.error(
      'Uso: npm run db:restore -- --file <respaldo.sql.gz> --target <base nueva> [--replace] [--env <archivo>]',
    );
    return 1;
  }
  const envFile = argValue('--env');
  if (envFile) {
    const { warnings } = loadEnvFile(envFile);
    for (const warning of warnings) console.warn(warning);
  }

  const { createConnection } = await import('./connection.js');
  const { findDamagedText } = await import('./check-encoding.js');
  const appName = process.env.DB_NAME;
  const { tables, rows } = await restoreBackup({
    file: path.resolve(file),
    target,
    replace: process.argv.includes('--replace'),
    createServerConnection: ({ database } = {}) =>
      database ? createConnection({ database }) : createConnection({ withoutDatabase: true }),
    protectedNames: [appName, process.env.DB_NAME_TEST, appName && `${appName}_test`],
    findDamagedText,
  });
  console.log(`Restauración completa en ${target}: ${tables} tablas, ${rows} filas, sin texto dañado.`);
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
