import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { env } from '../src/config/env.js';
import { pool } from '../src/config/db.js';
import { createBackup, HEADER, STATEMENT_END } from '../../database/scripts/backup.js';
import { restoreBackup } from '../../database/scripts/restore.js';
import { findDamagedText } from '../../database/scripts/check-encoding.js';
import { createConnection } from '../../database/scripts/connection.js';
import { resetTestDatabase, createClient, createUser, grantFaceConsents, closePool } from './helpers/db.js';
import { createMembershipType, createMembership, createPayment } from './helpers/factories.js';

// Respaldo y restauración en Node (feature 007, historia 4, research R-07 y R-08)

const DESTINO = 'gym_access_test_restore';

const abrirServidor = ({ database } = {}) =>
  database ? createConnection({ database }) : createConnection({ withoutDatabase: true });

function restaurar(opciones) {
  return restoreBackup({
    target: DESTINO,
    createServerConnection: abrirServidor,
    protectedNames: [process.env.DB_NAME, env.db.name],
    findDamagedText,
    ...opciones,
  });
}

const leer = (archivo) => zlib.gunzipSync(fs.readFileSync(archivo)).toString('utf8');

async function borrarDestino() {
  const server = await abrirServidor();
  try {
    await server.query(`DROP DATABASE IF EXISTS \`${DESTINO}\``);
  } finally {
    await server.end();
  }
}

describe('respaldo y restauración', () => {
  let carpeta;
  let respaldo;
  let cliente;
  let descriptor;
  let conexion;

  before(async () => {
    await resetTestDatabase();
    await borrarDestino();
    carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'gymaccess-respaldo-'));

    const admin = await createUser({ rol: 'administrador' });
    cliente = await createClient({ nombre: 'José', apellido: 'Peña Núñez' });
    await grantFaceConsents(cliente.id_cliente);
    descriptor = crypto.randomBytes(4096);
    await pool.execute(
      `INSERT INTO rostros (id_cliente, descriptor_cifrado, iv, auth_tag, version_modelo, consentimiento, registrado_por)
       VALUES (?, ?, ?, ?, 'prueba', 1, ?)`,
      [cliente.id_cliente, descriptor, crypto.randomBytes(12), crypto.randomBytes(16), admin.id_usuario],
    );
    const tipo = await createMembershipType({ nombre: 'Mensual ñandú' });
    const membresia = await createMembership({ id_cliente: cliente.id_cliente, id_tipo_membresia: tipo.id_tipo_membresia });
    await createPayment({ id_cliente: cliente.id_cliente, id_membresia: membresia.id_membresia });

    conexion = await createConnection({ database: env.db.name, dateStrings: true });
  });

  after(async () => {
    await conexion?.end();
    await borrarDestino();
    fs.rmSync(carpeta, { recursive: true, force: true });
    await closePool();
  });

  it('el_respaldo_genera_un_archivo_comprimido_con_fecha_en_el_nombre', async () => {
    const resultado = await createBackup({ connection: conexion, databaseName: env.db.name, outDir: carpeta });
    respaldo = resultado.file;
    assert.match(path.basename(respaldo), new RegExp(`^${env.db.name}_\\d{8}-\\d{6}\\.sql\\.gz$`));
    assert.ok(resultado.tables >= 12, 'debe respaldar todas las tablas');
    const texto = leer(respaldo);
    assert.ok(texto.startsWith(HEADER), 'debe empezar con el encabezado de GymAccess');
    for (const nombre of ['DB_PASSWORD', 'DB_HOST']) {
      const valor = process.env[nombre];
      if (valor && valor.length > 3) assert.ok(!texto.includes(valor), `el respaldo no debe contener ${nombre}`);
    }
    assert.deepEqual(
      fs.readdirSync(carpeta).filter((f) => f.endsWith('.parcial')),
      [],
      'no debe quedar ningún archivo parcial',
    );
  });

  it('el_respaldo_omite_las_columnas_generadas_en_los_insert', () => {
    const inserts = leer(respaldo)
      .split(STATEMENT_END)
      .filter((sql) => sql.startsWith('INSERT INTO `consentimientos`') || sql.startsWith('INSERT INTO `rostros`'));
    assert.ok(inserts.length >= 2, 'debe haber filas de consentimientos y rostros');
    for (const sql of inserts) {
      const columnas = sql.slice(0, sql.indexOf('VALUES'));
      assert.ok(!/id_cliente_vigente|id_usuario_vigente|id_cliente_activo/.test(columnas), 'no debe insertar columnas generadas');
    }
  });

  it('restaurar_reproduce_tablas_filas_tildes_y_columnas_generadas', async () => {
    const { tables } = await restaurar({ file: respaldo });
    const destino = await createConnection({ database: DESTINO });
    try {
      const [origen] = await pool.query(
        "SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' ORDER BY 1",
        [env.db.name],
      );
      const [copia] = await destino.query(
        "SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' ORDER BY 1",
        [DESTINO],
      );
      assert.deepEqual(copia.map((r) => r.t), origen.map((r) => r.t), 'mismas tablas, incluida schema_migrations');
      assert.equal(tables, origen.length);

      for (const { t } of origen) {
        const [[a]] = await pool.query(`SELECT COUNT(*) AS n FROM \`${t}\``);
        const [[b]] = await destino.query(`SELECT COUNT(*) AS n FROM \`${t}\``);
        assert.equal(Number(b.n), Number(a.n), `misma cantidad de filas en ${t}`);
      }

      const [[restaurado]] = await destino.query('SELECT nombre, apellido FROM clientes WHERE id_cliente = ?', [cliente.id_cliente]);
      assert.deepEqual(restaurado, { nombre: 'José', apellido: 'Peña Núñez' }, 'las tildes deben llegar intactas');

      const [[rostro]] = await destino.query('SELECT descriptor_cifrado, id_cliente_activo FROM rostros WHERE id_cliente = ?', [cliente.id_cliente]);
      assert.ok(Buffer.compare(rostro.descriptor_cifrado, descriptor) === 0, 'el descriptor cifrado debe ser idéntico');
      assert.equal(rostro.id_cliente_activo, cliente.id_cliente, 'la columna generada se recalcula');

      const [vigentes] = await destino.query('SELECT id_cliente_vigente FROM consentimientos WHERE id_cliente = ?', [cliente.id_cliente]);
      assert.ok(vigentes.every((r) => r.id_cliente_vigente === cliente.id_cliente), 'id_cliente_vigente se recalcula');
    } finally {
      await destino.end();
    }
    assert.deepEqual(await findDamagedText(DESTINO), [], 'no debe haber texto dañado');
  });

  it('restaurar_se_niega_sin_replace_si_hay_tablas', async () => {
    await assert.rejects(restaurar({ file: respaldo }), new RegExp(`La base ${DESTINO} ya tiene \\d+ tablas\\. Agrega --replace`));
    await assert.doesNotReject(restaurar({ file: respaldo, replace: true }));
  });

  it('restaurar_se_niega_sobre_la_base_de_la_aplicacion_o_la_de_pruebas', async () => {
    for (const target of [process.env.DB_NAME, env.db.name].filter(Boolean)) {
      await assert.rejects(
        restaurar({ file: respaldo, target }),
        /No se puede restaurar sobre la base de la aplicación ni la de pruebas/,
        `debe negarse con ${target}`,
      );
    }
  });

  it('restaurar_rechaza_un_nombre_de_base_invalido', async () => {
    await assert.rejects(restaurar({ file: respaldo, target: 'gym-access;drop' }), /solo puede tener letras, números y guiones bajos/);
  });

  it('restaurar_rechaza_un_archivo_que_no_es_respaldo', async () => {
    const falso = path.join(carpeta, 'falso.sql.gz');
    fs.writeFileSync(falso, zlib.gzipSync('SELECT 1;'));
    await assert.rejects(restaurar({ file: falso, replace: true }), /El archivo no es un respaldo de GymAccess/);
    const sinComprimir = path.join(carpeta, 'plano.sql.gz');
    fs.writeFileSync(sinComprimir, 'texto plano');
    await assert.rejects(restaurar({ file: sinComprimir, replace: true }), /El archivo no es un respaldo de GymAccess/);
  });

  it('restaurar_convierte_la_intercalacion_0900_de_mysql', async () => {
    const sentencias = [
      'SET NAMES utf8mb4',
      'DROP TABLE IF EXISTS `prueba_mysql8`',
      "CREATE TABLE `prueba_mysql8` (`id` int NOT NULL, `texto` varchar(40) COLLATE utf8mb4_0900_ai_ci NOT NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci /*!80016 DEFAULT ENCRYPTION='N' */",
      "INSERT INTO `prueba_mysql8` (`id`, `texto`) VALUES (1, 'Señora Muñoz')",
    ];
    const contenido = `${HEADER}\n-- Base de origen: mysql8\n\n${sentencias.map((s) => `${s};${STATEMENT_END}`).join('')}-- @gymaccess-filas {"prueba_mysql8":1}\n`;
    const archivo = path.join(carpeta, 'mysql8.sql.gz');
    fs.writeFileSync(archivo, zlib.gzipSync(contenido));

    await restaurar({ file: archivo, replace: true });
    const destino = await createConnection({ database: DESTINO });
    try {
      const [[tabla]] = await destino.query(
        "SELECT TABLE_COLLATION AS c FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'prueba_mysql8'",
        [DESTINO],
      );
      assert.equal(tabla.c, 'utf8mb4_unicode_ci');
      const [[fila]] = await destino.query('SELECT texto FROM prueba_mysql8');
      assert.equal(fila.texto, 'Señora Muñoz');
    } finally {
      await destino.end();
    }
  });

  it('si_el_respaldo_falla_a_la_mitad_no_queda_archivo', async () => {
    const vacia = fs.mkdtempSync(path.join(carpeta, 'falla-'));
    let llamadas = 0;
    const rota = {
      escape: (v) => conexion.escape(v),
      query: async (...args) => {
        llamadas += 1;
        if (llamadas === 2) throw new Error('conexión perdida');
        return conexion.query(...args);
      },
    };
    await assert.rejects(createBackup({ connection: rota, databaseName: env.db.name, outDir: vacia }), /conexión perdida/);
    assert.deepEqual(fs.readdirSync(vacia), [], 'no debe quedar .sql.gz ni .parcial');
  });

  it('si_faltan_filas_la_restauracion_lo_reporta', async () => {
    const texto = leer(respaldo).replace(/"clientes":(\d+)/, (_, n) => `"clientes":${Number(n) + 5}`);
    const alterado = path.join(carpeta, 'alterado.sql.gz');
    fs.writeFileSync(alterado, zlib.gzipSync(texto));
    await assert.rejects(restaurar({ file: alterado, replace: true }), /La tabla clientes tiene \d+ filas y el respaldo indicaba \d+\./);
  });
});
