import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { addDays, today } from '../src/utils/dates.js';
import { resetTestDatabase, createUser, closePool } from './helpers/db.js';
import { createMembershipType } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Rendimiento de los reportes con el volumen de referencia (feature 005, SC-001, historia 5).
// Solo mide la API; el tiempo en pantalla desde "Generar" se mide a mano (T087).

after(closePool);

const LIMITE_MS = 2000;

// Lotes de 1 000 filas para no superar max_allowed_packet de MariaDB
async function bulkInsert(sql, rows) {
  for (let i = 0; i < rows.length; i += 1000) {
    await pool.query(sql, [rows.slice(i, i + 1000)]);
  }
}

describe('reportes con el volumen de referencia', () => {
  let adminToken;
  let periodo;

  before(async () => {
    await resetTestDatabase();
    const admin = await createUser({ rol: 'administrador' });
    adminToken = tokenFor(admin);
    const hoy = today();
    periodo = { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
    const tipo = await createMembershipType();

    await bulkInsert(
      'INSERT INTO clientes (nombre, apellido, telefono, estado) VALUES ?',
      Array.from({ length: 1000 }, (_, i) => ['Cliente', `Volumen${i}`, '5512345678', 'activo']),
    );
    const [clientes] = await pool.query('SELECT id_cliente FROM clientes ORDER BY id_cliente');
    const ids = clientes.map((fila) => fila.id_cliente);

    await bulkInsert(
      'INSERT INTO membresias (id_cliente, id_tipo_membresia, fecha_inicio, fecha_fin, monto, estado) VALUES ?',
      Array.from({ length: 3000 }, (_, i) => {
        const inicio = addDays(hoy, -120 * (i % 3) - (i % 30));
        return [ids[i % ids.length], tipo.id_tipo_membresia, inicio, addDays(inicio, 29), '450.00', 'activa'];
      }),
    );
    const [membresias] = await pool.query('SELECT id_membresia, id_cliente FROM membresias ORDER BY id_membresia');

    const metodos = ['efectivo', 'tarjeta', 'transferencia'];
    await bulkInsert(
      'INSERT INTO pagos (id_cliente, id_membresia, monto, metodo_pago, estado, fecha_pago) VALUES ?',
      Array.from({ length: 10000 }, (_, i) => {
        const membresia = membresias[i % membresias.length];
        return [membresia.id_cliente, membresia.id_membresia, '450.00', metodos[i % 3], i % 20 === 0 ? 'cancelado' : 'pagado', `${addDays(hoy, -(i % 365))} 09:00:00`];
      }),
    );

    await bulkInsert(
      'INSERT INTO accesos (id_cliente, resultado, motivo, registrado_por, fecha_hora) VALUES ?',
      Array.from({ length: 100000 }, (_, i) => {
        const rechazado = i % 10 === 0;
        return [
          rechazado ? null : ids[i % ids.length],
          rechazado ? 'rechazado' : 'autorizado',
          rechazado ? 'rostro_no_identificado' : null,
          admin.id_usuario,
          `${addDays(hoy, -(i % 365))} ${String(6 + (i % 16)).padStart(2, '0')}:00:00.000`,
        ];
      }),
    );
  });

  async function timed(path) {
    const inicio = Date.now();
    const response = await request(app).get(path).query(periodo).set(bearer(adminToken));
    return { response, ms: Date.now() - inicio };
  }

  it('el_reporte_financiero_del_mes_responde_en_menos_de_2_segundos', async () => {
    const { response, ms } = await timed('/api/reports/financial');
    assert.equal(response.status, 200);
    assert.ok(response.body.data.cantidad > 0, 'el mes tiene pagos');
    assert.ok(ms < LIMITE_MS, `tardó ${ms} ms (SC-001)`);
  });

  it('el_reporte_de_accesos_del_mes_responde_en_menos_de_2_segundos', async () => {
    const { response, ms } = await timed('/api/reports/access');
    assert.equal(response.status, 200);
    assert.ok(response.body.data.totales.total > 0, 'el mes tiene accesos');
    assert.ok(ms < LIMITE_MS, `tardó ${ms} ms (SC-001)`);
  });
});
