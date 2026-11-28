import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { resetTestDatabase, createUser, createClient, closePool } from './helpers/db.js';
import { createMembership, createMembershipType, createPayment } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Reporte financiero de ingresos (feature 005, historia 1)

after(closePool);

const PERIODO = { desde: '2026-10-01', hasta: '2026-10-31' };

const financial = (token, query) => request(app).get('/api/reports/financial').query(query).set(bearer(token));

describe('reporte financiero: validación del periodo', () => {
  let adminToken;

  before(async () => {
    await resetTestDatabase();
    adminToken = tokenFor(await createUser({ rol: 'administrador' }));
  });

  it('rechaza_periodo_incompleto_invertido_o_mayor_a_un_anio', async () => {
    const sinDesde = await financial(adminToken, { hasta: '2026-10-31' });
    assert.equal(sinDesde.status, 400);
    assert.deepEqual(
      sinDesde.body.error.details.find((d) => d.field === 'desde'),
      { field: 'desde', message: 'La fecha inicial es obligatoria.' },
    );

    const invertido = await financial(adminToken, { desde: '2026-11-10', hasta: '2026-11-01' });
    assert.equal(invertido.status, 400);
    assert.equal(invertido.body.error.details[0].message, 'La fecha inicial no puede ser posterior a la fecha final.');

    const largo = await financial(adminToken, { desde: '2025-11-01', hasta: '2026-11-03' });
    assert.equal(largo.status, 400);
    assert.equal(largo.body.error.details[0].message, 'El periodo no puede ser mayor a un año.');

    const unDia = await financial(adminToken, { desde: '2026-10-15', hasta: '2026-10-15' });
    assert.equal(unDia.status, 200, 'un periodo de un solo día es válido');
  });
});

describe('reporte financiero con pagos', () => {
  let admin;
  let adminToken;
  let mensual;
  let semanal;
  let cliente;
  let membresiaMensual;
  let membresiaSemanal;

  before(async () => {
    await resetTestDatabase();
    admin = await createUser({ rol: 'administrador', nombre: 'Admin Reportes' });
    adminToken = tokenFor(admin);
    mensual = await createMembershipType({ nombre: 'Mensual' });
    semanal = await createMembershipType({ nombre: 'Semanal', duracion_dias: 7, precio: '200.00' });
    cliente = await createClient({ nombre: 'José', apellido: 'Muñoz' });
    membresiaMensual = await createMembership({ id_cliente: cliente.id_cliente, id_tipo_membresia: mensual.id_tipo_membresia });
    membresiaSemanal = await createMembership({ id_cliente: cliente.id_cliente, id_tipo_membresia: semanal.id_tipo_membresia });

    const pagar = (membresia, monto, metodo_pago, fecha_pago, estado = 'pagado') =>
      createPayment({ id_cliente: cliente.id_cliente, id_membresia: membresia.id_membresia, monto, metodo_pago, fecha_pago, estado });

    await pagar(membresiaMensual, '300.00', 'efectivo', '2026-10-05 09:00:00');
    await pagar(membresiaMensual, '450.50', 'tarjeta', '2026-10-10 10:00:00');
    await pagar(membresiaSemanal, '200.00', 'transferencia', '2026-10-20 11:00:00');
    await pagar(membresiaMensual, '999.00', 'efectivo', '2026-10-21 12:00:00', 'cancelado');
  });

  it('calcula_total_y_desgloses_solo_con_pagos_no_anulados', async () => {
    const response = await financial(adminToken, PERIODO);
    assert.equal(response.status, 200);
    const { data } = response.body;
    assert.equal(data.total, '950.50', 'el total no incluye el pago anulado');
    assert.equal(data.cantidad, 3);
    assert.deepEqual(data.periodo, PERIODO);
    assert.deepEqual(data.filtros, { metodo_pago: null });
    assert.deepEqual(data.por_metodo, [
      { metodo_pago: 'efectivo', cantidad: 1, total: '300.00' },
      { metodo_pago: 'tarjeta', cantidad: 1, total: '450.50' },
      { metodo_pago: 'transferencia', cantidad: 1, total: '200.00' },
    ]);
    assert.deepEqual(
      data.por_tipo.map(({ tipo, cantidad, total }) => ({ tipo, cantidad, total })),
      [
        { tipo: 'Mensual', cantidad: 2, total: '750.50' },
        { tipo: 'Semanal', cantidad: 1, total: '200.00' },
      ],
      'los tipos se ordenan por total descendente',
    );
    assert.ok(
      data.detalle.every((pago) => pago.monto !== '999.00'),
      'el pago anulado no debe aparecer en el detalle',
    );
  });

  it('filtra_por_metodo_de_pago', async () => {
    const response = await financial(adminToken, { ...PERIODO, metodo_pago: 'tarjeta' });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.total, '450.50');
    assert.deepEqual(response.body.data.filtros, { metodo_pago: 'tarjeta' });
    assert.deepEqual(response.body.data.por_metodo, [{ metodo_pago: 'tarjeta', cantidad: 1, total: '450.50' }]);
    assert.ok(response.body.data.detalle.every((pago) => pago.metodo_pago === 'tarjeta'));

    const invalido = await financial(adminToken, { ...PERIODO, metodo_pago: 'cheque' });
    assert.equal(invalido.status, 400);
    assert.equal(invalido.body.error.details[0].message, 'El método de pago no es válido.');
  });

  it('respeta_los_limites_del_dia_del_periodo', async () => {
    const otro = await createClient();
    const membresia = await createMembership({ id_cliente: otro.id_cliente, id_tipo_membresia: mensual.id_tipo_membresia });
    const pagar = (fecha_pago) =>
      createPayment({ id_cliente: otro.id_cliente, id_membresia: membresia.id_membresia, monto: '10.00', fecha_pago });
    await pagar('2026-09-30 23:59:59');
    await pagar('2026-11-30 23:59:59');
    await pagar('2026-12-01 00:00:00');

    const response = await financial(adminToken, { desde: '2026-10-01', hasta: '2026-11-30' });
    assert.equal(response.body.data.cantidad, 4, 'cuenta el pago de las 23:59:59 del último día');
    assert.equal(response.body.data.total, '960.50', 'no cuenta los pagos fuera del periodo');
  });
});

describe('reporte financiero: detalle paginado', () => {
  let adminToken;

  before(async () => {
    await resetTestDatabase();
    adminToken = tokenFor(await createUser({ rol: 'administrador' }));
    const tipo = await createMembershipType({ nombre: 'Mensual' });
    const cliente = await createClient({ nombre: 'Ana', apellido: 'Pérez' });
    const membresia = await createMembership({ id_cliente: cliente.id_cliente, id_tipo_membresia: tipo.id_tipo_membresia });
    const filas = Array.from({ length: 60 }, (_, i) => [
      cliente.id_cliente,
      membresia.id_membresia,
      '10.00',
      'efectivo',
      'pagado',
      `2026-10-${String((i % 28) + 1).padStart(2, '0')} 08:${String(i % 60).padStart(2, '0')}:00`,
    ]);
    await pool.query('INSERT INTO pagos (id_cliente, id_membresia, monto, metodo_pago, estado, fecha_pago) VALUES ?', [filas]);
  });

  it('detalle_ordenado_y_paginado_con_totales_del_periodo_completo', async () => {
    const primera = await financial(adminToken, PERIODO);
    assert.equal(primera.status, 200);
    assert.equal(primera.body.data.detalle.length, 50, 'la página tiene 50 registros por defecto');
    assert.deepEqual(primera.body.meta, { page: 1, limit: 50, total: 60 });
    assert.equal(primera.body.data.total, '600.00');
    assert.deepEqual(Object.keys(primera.body.data.detalle[0]).sort(), [
      'cliente',
      'fecha_pago',
      'id_pago',
      'metodo_pago',
      'monto',
      'tipo',
    ]);
    assert.deepEqual(Object.keys(primera.body.data.detalle[0].cliente).sort(), ['apellido', 'id_cliente', 'nombre']);
    const fechas = primera.body.data.detalle.map((pago) => pago.fecha_pago);
    assert.deepEqual(fechas, [...fechas].sort().reverse(), 'el detalle va del más reciente al más antiguo');

    const segunda = await financial(adminToken, { ...PERIODO, page: 2 });
    assert.equal(segunda.body.data.detalle.length, 10);
    assert.equal(segunda.body.data.total, '600.00', 'los totales no dependen de la página');
  });
});

describe('reporte financiero sin ingresos y auditoría', () => {
  let admin;
  let adminToken;

  before(async () => {
    await resetTestDatabase();
    admin = await createUser({ rol: 'administrador' });
    adminToken = tokenFor(admin);
  });

  it('periodo_sin_ingresos_devuelve_totales_en_cero', async () => {
    const response = await financial(adminToken, PERIODO);
    assert.equal(response.status, 200);
    const { data, meta } = response.body;
    assert.equal(data.total, '0.00');
    assert.equal(data.cantidad, 0);
    assert.deepEqual(data.por_metodo, [
      { metodo_pago: 'efectivo', cantidad: 0, total: '0.00' },
      { metodo_pago: 'tarjeta', cantidad: 0, total: '0.00' },
      { metodo_pago: 'transferencia', cantidad: 0, total: '0.00' },
    ]);
    assert.deepEqual(data.por_tipo, []);
    assert.deepEqual(data.detalle, []);
    assert.equal(meta.total, 0);
  });

  it('registra_auditoria_solo_al_generar_la_primera_pagina', async () => {
    await pool.execute('DELETE FROM auditoria');
    await financial(adminToken, PERIODO);
    await financial(adminToken, { ...PERIODO, page: 2 });
    const [rows] = await pool.execute('SELECT * FROM auditoria');
    assert.equal(rows.length, 1, 'solo la primera página se audita');
    assert.equal(rows[0].accion, 'reporte.financiero.consultar');
    assert.equal(rows[0].entidad, 'reportes');
    assert.equal(Number(rows[0].id_registro), 0);
    assert.equal(rows[0].id_usuario, admin.id_usuario);
    assert.equal(rows[0].descripcion, 'Ingresos 2026-10-01 a 2026-10-31; método: todos');
  });
});
