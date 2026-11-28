import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { loadEnvFile } from './lib/envFile.js';
import { assertOutsideRepo, defaultBackupDir } from './lib/safePath.js';

// Respaldo de la base en Node con mysql2, sin mysqldump (feature 007, historia 4, research R-07).
// El archivo es SQL comprimido con gzip; cada sentencia termina en una línea "-- @gymaccess-fin"
// para que la restauración la ejecute por separado.

export const HEADER = '-- GymAccess respaldo v1';
export const STATEMENT_END = '\n-- @gymaccess-fin\n';
export const ROWS_MARKER = '-- @gymaccess-filas ';
const BATCH_SIZE = 500;

const pad = (n) => String(n).padStart(2, '0');

function timestamp(date) {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

// Los identificadores vienen de SHOW TABLES e information_schema, nunca del usuario
const quoteId = (name) => `\`${String(name).replaceAll('`', '``')}\``;

const statement = (sql) => `${sql};${STATEMENT_END}`;

async function* dumpStatements({ connection, databaseName, now, totals }) {
  const [[{ version }]] = await connection.query('SELECT VERSION() AS version');
  yield `${HEADER}\n-- Base de origen: ${databaseName}\n-- Servidor: ${version}\n-- Fecha: ${now.toISOString()}\n\n`;
  yield statement('SET NAMES utf8mb4');
  yield statement('SET FOREIGN_KEY_CHECKS = 0');

  const [tables] = await connection.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
  const names = tables.map((row) => Object.values(row)[0]).sort();

  for (const table of names) {
    const [[create]] = await connection.query(`SHOW CREATE TABLE ${quoteId(table)}`);
    yield statement(`DROP TABLE IF EXISTS ${quoteId(table)}`);
    yield statement(create['Create Table']);

    // Las columnas generadas no se insertan: la base las vuelve a calcular
    const [columns] = await connection.query(
      `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
          AND COALESCE(GENERATION_EXPRESSION, '') = '' AND EXTRA NOT LIKE '%GENERATED%'
        ORDER BY ORDINAL_POSITION`,
      [databaseName, table],
    );
    const list = columns.map((column) => quoteId(column.name)).join(', ');

    let count = 0;
    for (let offset = 0; ; offset += BATCH_SIZE) {
      const [rows] = await connection.query(
        `SELECT ${list} FROM ${quoteId(table)} ORDER BY 1 LIMIT ${BATCH_SIZE} OFFSET ${offset}`,
      );
      if (rows.length === 0) break;
      const values = rows
        .map((row) => `(${columns.map((column) => connection.escape(row[column.name])).join(', ')})`)
        .join(',\n');
      yield statement(`INSERT INTO ${quoteId(table)} (${list}) VALUES\n${values}`);
      count += rows.length;
      if (rows.length < BATCH_SIZE) break;
    }
    totals[table] = count;
  }

  yield statement('SET FOREIGN_KEY_CHECKS = 1');
  yield `${ROWS_MARKER}${JSON.stringify(totals)}\n`;
}

// Escribe el respaldo en outDir. connection debe abrirse con dateStrings: true para que las fechas
// se copien tal cual, sin pasar por la zona horaria de Node. Devuelve { file, tables, rows }.
export async function createBackup({ connection, databaseName, outDir, now = new Date() }) {
  const file = path.join(outDir, `${databaseName}_${timestamp(now)}.sql.gz`);
  const partial = `${file}.parcial`;
  const totals = {};
  try {
    await pipeline(
      Readable.from(dumpStatements({ connection, databaseName, now, totals })),
      zlib.createGzip(),
      fs.createWriteStream(partial),
    );
    await fs.promises.rename(partial, file);
  } catch (error) {
    await fs.promises.rm(partial, { force: true });
    throw error;
  }
  const rows = Object.values(totals).reduce((sum, n) => sum + n, 0);
  return { file, tables: Object.keys(totals).length, rows };
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const envFile = argValue('--env');
  if (envFile) {
    const { warnings } = loadEnvFile(envFile);
    for (const warning of warnings) console.warn(warning);
  }
  const outDir = assertOutsideRepo(argValue('--out') ?? defaultBackupDir());

  // Se importa después de cargar --env, para que database/.env no complete la conexión
  const { createConnection, getDatabaseName } = await import('./connection.js');
  const databaseName = envFile ? process.env.DB_NAME : getDatabaseName();

  let connection;
  try {
    connection = await createConnection({ database: databaseName, dateStrings: true });
  } catch (error) {
    console.error(`No se pudo conectar a la base de datos: ${error.code ?? error.message}.`);
    return 1;
  }

  try {
    await fs.promises.mkdir(outDir, { recursive: true });
    const { file, tables, rows } = await createBackup({ connection, databaseName, outDir });
    console.log(`Respaldo guardado: ${file} (${tables} tablas, ${rows} filas).`);
    return 0;
  } catch (error) {
    console.error(`El respaldo no se completó; no se guardó ningún archivo. (${error.code ?? error.message})`);
    return 1;
  } finally {
    await connection.end();
  }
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
