import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { resetTestDatabase, createUser, createClient, closePool } from './helpers/db.js';
import { createAccess } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Reporte de accesos y horas pico (feature 005, historia 2)

after(closePool);

const PERIODO = { desde: '2026-10-05', hasta: '2026-10-11' };
const MOTIVOS = [
  'rostro_no_identificado',
  'cliente_inactivo',
  'sin_membresia_vigente',
  'membresia_vencida',
  'membresia_suspendida',
  'membresia_cancelada',
];

const accessReport = (token, query) => request(app).get('/api/reports/access').query(query).set(bearer(token));

// Busca de forma recursiva cualquier llave prohibida en la respuesta
function findKeys(value, prohibidas, encontradas = new Set()) {
  if (Array.isArray(value)) value.forEach((item) => findKeys(item, prohibidas, encontradas));
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (prohibidas.includes(key)) encontradas.add(key);
      findKeys(item, prohibidas, encontradas);
    }
  }
  return [...encontradas];
}

describe('reporte de accesos con registros', () => {
  let adminToken;
  let staff;
  let ana;
  let luis;

  before(async () => {
    await resetTestDatabase();
    adminToken = tokenFor(await createUser({ rol: 'administrador' }));
    staff = await createUser({ rol: 'recepcionista' });
    ana = await createClient({ nombre: 'Ana', apellido: 'Pérez' });
    luis = await createClient({ nombre: 'Luis', apellido: 'Gómez' });
    const acceso = (id_cliente, resultado, motivo, fecha_hora) =>
      createAccess({ id_cliente, resultado, motivo, fecha_hora, registrado_por: staff.id_usuario });

    // 5 autorizados y 3 rechazados; la franja de las 7 suma 6 en dos días distintos
    await acceso(ana.id_cliente, 'autorizado', null, '2026-10-06 07:10:00');
    await acceso(ana.id_cliente, 'autorizado', null, '2026-10-06 07:50:00');
    await acceso(luis.id_cliente, 'autorizado', null, '2026-10-06 07:59:59');
    await acceso(luis.id_cliente, 'autorizado', null, '2026-10-07 07:10:00');
    await acceso(luis.id_cliente, 'rechazado', 'membresia_vencida', '2026-10-07 07:50:00');
    await acceso(null, 'rechazado', 'rostro_no_identificado', '2026-10-07 07:59:00');
    await acceso(ana.id_cliente, 'autorizado', null, '2026-10-08 18:30:00');
    await acceso(luis.id_cliente, 'rechazado', 'membresia_vencida', '2026-10-09 20:00:00');
    // Fuera del periodo
    await acceso(ana.id_cliente, 'autorizado', null, '2026-10-12 00:00:00');
    await pool.execute('UPDATE accesos SET similitud = 0.9312 WHERE resultado = ?', ['autorizado']);
  });

  it('calcula_totales_y_rechazos_por_motivo', async () => {
    const response = await accessReport(adminToken, PERIODO);
    assert.equal(response.status, 200);
    const { data } = response.body;
    assert.deepEqual(data.periodo, PERIODO);
    assert.deepEqual(data.filtros, { id_cliente: null, resultado: null });
    assert.deepEqual(data.totales, { total: 8, autorizados: 5, rechazados: 3 });
    assert.deepEqual(
      data.rechazos_por_motivo,
      MOTIVOS.map((motivo) => ({
        motivo,
        cantidad: { membresia_vencida: 2, rostro_no_identificado: 1 }[motivo] ?? 0,
      })),
      'deben aparecer los 6 motivos en orden',
    );
  });

  it('cuenta_accesos_en_24_franjas_y_marca_la_hora_pico', async () => {
    const { data } = (await accessReport(adminToken, PERIODO)).body;
    assert.equal(data.por_hora.length, 24);
    assert.deepEqual(data.por_hora.map((franja) => franja.hora), Array.from({ length: 24 }, (_, hora) => hora));
    assert.deepEqual(data.por_hora[7], { hora: 7, cantidad: 6, pico: true });
    assert.deepEqual(data.por_hora[18], { hora: 18, cantidad: 1, pico: false });
    assert.equal(data.por_hora.filter((franja) => franja.pico).length, 1);

    // Empate: del 8 al 9 de octubre hay un acceso a las 18:30 y otro a las 20:00
    const empate = (await accessReport(adminToken, { desde: '2026-10-08', hasta: '2026-10-09' })).body.data;
    assert.deepEqual(
      empate.por_hora.filter((franja) => franja.pico).map((franja) => franja.hora),
      [18, 20],
      'las franjas empatadas en el máximo son hora pico',
    );
  });

  it('detalle_ordenado_con_cliente_o_no_identificado', async () => {
    const { data, meta } = (await accessReport(adminToken, PERIODO)).body;
    assert.deepEqual(meta, { page: 1, limit: 50, total: 8 });
    assert.deepEqual(Object.keys(data.detalle[0]).sort(), ['cliente', 'fecha_hora', 'id_acceso', 'motivo', 'resultado']);
    const fechas = data.detalle.map((fila) => fila.fecha_hora);
    assert.deepEqual(fechas, [...fechas].sort().reverse(), 'el detalle va del más reciente al más antiguo');
    const sinCliente = data.detalle.find((fila) => fila.motivo === 'rostro_no_identificado');
    assert.equal(sinCliente.cliente, null, 'un rostro no identificado no tiene cliente');
    const conCliente = data.detalle.find((fila) => fila.cliente);
    assert.deepEqual(Object.keys(conCliente.cliente).sort(), ['apellido', 'id_cliente', 'nombre']);
  });

  it('filtra_por_cliente_y_por_resultado_en_totales_franjas_y_detalle', async () => {
    const porCliente = (await accessReport(adminToken, { ...PERIODO, id_cliente: ana.id_cliente })).body.data;
    assert.deepEqual(porCliente.totales, { total: 3, autorizados: 3, rechazados: 0 });
    assert.deepEqual(porCliente.filtros, { id_cliente: ana.id_cliente, resultado: null });
    assert.ok(porCliente.detalle.every((fila) => fila.cliente?.id_cliente === ana.id_cliente));
    assert.equal(porCliente.por_hora[7].cantidad, 2);

    const rechazos = (await accessReport(adminToken, { ...PERIODO, resultado: 'rechazado' })).body.data;
    assert.deepEqual(rechazos.totales, { total: 3, autorizados: 0, rechazados: 3 });
    assert.ok(rechazos.detalle.every((fila) => fila.resultado === 'rechazado'));
    assert.equal(rechazos.por_hora[7].cantidad, 2);

    const inexistente = await accessReport(adminToken, { ...PERIODO, id_cliente: 999999 });
    assert.equal(inexistente.status, 404);
    assert.equal(inexistente.body.error.message, 'El cliente no existe.');

    const invalido = await accessReport(adminToken, { ...PERIODO, resultado: 'otro' });
    assert.equal(invalido.status, 400);
    assert.equal(invalido.body.error.details[0].message, 'El resultado debe ser "autorizado" o "rechazado".');
  });

  it('el_reporte_de_accesos_no_expone_similitud_ni_datos_faciales', async () => {
    const response = await accessReport(adminToken, PERIODO);
    assert.deepEqual(
      findKeys(response.body, ['similitud', 'descriptor_cifrado', 'iv', 'auth_tag', 'muestras']),
      [],
      'la respuesta no debe tener datos faciales ni similitud',
    );
  });
});

describe('reporte de accesos sin registros', () => {
  let adminToken;

  before(async () => {
    await resetTestDatabase();
    adminToken = tokenFor(await createUser({ rol: 'administrador' }));
  });

  it('periodo_sin_accesos_devuelve_ceros_sin_hora_pico', async () => {
    const response = await accessReport(adminToken, PERIODO);
    assert.equal(response.status, 200);
    const { data, meta } = response.body;
    assert.deepEqual(data.totales, { total: 0, autorizados: 0, rechazados: 0 });
    assert.deepEqual(data.rechazos_por_motivo, MOTIVOS.map((motivo) => ({ motivo, cantidad: 0 })));
    assert.equal(data.por_hora.length, 24);
    assert.ok(data.por_hora.every((franja) => franja.cantidad === 0 && franja.pico === false));
    assert.deepEqual(data.detalle, []);
    assert.equal(meta.total, 0);

    const invertido = await accessReport(adminToken, { desde: '2026-11-10', hasta: '2026-11-01' });
    assert.equal(invertido.status, 400);
    assert.equal(invertido.body.error.details[0].message, 'La fecha inicial no puede ser posterior a la fecha final.');
    const largo = await accessReport(adminToken, { desde: '2025-11-01', hasta: '2026-11-03' });
    assert.equal(largo.status, 400);
    assert.equal(largo.body.error.details[0].message, 'El periodo no puede ser mayor a un año.');
  });
});
