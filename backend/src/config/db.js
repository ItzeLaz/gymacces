import mysql from 'mysql2/promise';
import { env } from './env.js';
import { offsetFor } from '../utils/timezone.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  connectionLimit: 10,
  charset: 'utf8mb4',
  dateStrings: false,
});

// XAMPP trae MariaDB en modo no estricto: un ENUM inválido se guardaría como '' sin error.
// El modo estricto hace que la base rechace valores fuera de sus restricciones.
//
// Railway corre en UTC: cada conexión fija la hora del gimnasio para que NOW(), CURRENT_TIMESTAMP y
// las agrupaciones por día coincidan con las del desarrollo local (FR-021, research R-05). Se usa
// el desfase ±HH:MM y no el nombre de la zona porque MySQL de Railway puede no tener cargadas las
// tablas de zonas horarias. El valor sale de offsetFor, que valida el formato; nunca del usuario.
// El desfase se calcula al abrir la conexión, así que sigue los cambios de horario de verano.
pool.pool.on('connection', (connection) => {
  connection.query("SET SESSION sql_mode = CONCAT(@@SESSION.sql_mode, ',STRICT_TRANS_TABLES')");
  connection.query(`SET time_zone = '${offsetFor(env.timezone)}'`);
});

// Ejecuta el callback dentro de una transacción con una conexión propia
export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
