import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { addDays, today } from '../src/utils/dates.js';
import { resetTestDatabase, createUser, createClient, createClientUser, closePool } from './helpers/db.js';
import { createMembership, createMembershipType } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Alertas de membresías por vencer (feature 005, historia 3, FR-008, FR-009 y FR-016)

after(closePool);

const expiring = (token) => request(app).get('/api/memberships/expiring').set(bearer(token));

describe('alertas de membresías por vencer', () => {
  const hoy = today();
  let adminToken;
  let recepcionToken;
  let tipo;
  const ids = {};

  // Crea un cliente con membresías [inicio, fin, estado] relativas a hoy
  async function conMembresias(apellido, membresias, datosCliente = {}) {
    const cliente = await createClient({ nombre: 'Cliente', apellido, ...datosCliente });
    const creadas = [];
    for (const [inicio, fin, estado = 'activa'] of membresias) {
      creadas.push(
        await createMembership({
          id_cliente: cliente.id_cliente,
          id_tipo_membresia: tipo.id_tipo_membresia,
          fecha_inicio: addDays(hoy, inicio),
          fecha_fin: addDays(hoy, fin),
          estado,
        }),
      );
    }
    return { ...cliente, membresias: creadas };
  }

  before(async () => {
    await resetTestDatabase();
    adminToken = tokenFor(await createUser({ rol: 'administrador' }));
    recepcionToken = tokenFor(await createUser({ rol: 'recepcionista' }));
    tipo = await createMembershipType({ nombre: 'Mensual' });

    ids.hoy = await conMembresias('Zamora', [[-29, 0]]);
    ids.cinco = await conMembresias('Beltrán', [[-25, 5]], { telefono: '5511112222' });
    ids.dos = await conMembresias('Durán', [[-28, 2]]);
    ids.dosB = await conMembresias('Alba', [[-28, 2]]);
    // Dos membresías activas por vencer: aparece una vez, con la fecha de fin menor
    ids.doble = await conMembresias('Cortés', [[-20, 1], [-10, 4]]);
    // Excluidas
    ids.seis = await conMembresias('Seis', [[-20, 6]]);
    ids.renovado = await conMembresias('Renovado', [[-27, 3], [4, 33]]);
    await conMembresias('Suspendido', [[-27, 3, 'suspendida']]);
    await conMembresias('Cancelado', [[-27, 3, 'cancelada']]);
    await conMembresias('Vencido', [[-30, -1]]);
    await conMembresias('Inactivo', [[-27, 3]], { estado: 'inactivo' });
  });

  it('lista_membresias_que_vencen_de_hoy_a_5_dias_con_sus_datos', async () => {
    const response = await expiring(recepcionToken);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.meta, { ventana_dias: 5, hoy });
    const porCliente = new Map(response.body.data.map((fila) => [fila.id_cliente, fila]));
    const deHoy = porCliente.get(ids.hoy.id_cliente);
    assert.deepEqual(Object.keys(deHoy).sort(), [
      'apellido',
      'dias_restantes',
      'fecha_fin',
      'id_cliente',
      'id_membresia',
      'nombre',
      'telefono',
      'tipo',
    ]);
    assert.equal(deHoy.dias_restantes, 0, 'la de hoy tiene 0 días restantes');
    assert.equal(deHoy.fecha_fin, hoy);
    assert.equal(deHoy.tipo, 'Mensual');
    const deCinco = porCliente.get(ids.cinco.id_cliente);
    assert.equal(deCinco.dias_restantes, 5);
    assert.equal(deCinco.telefono, '5511112222');
  });

  it('excluye_membresias_a_mas_de_5_dias_renovadas_suspendidas_canceladas_o_de_clientes_inactivos', async () => {
    const apellidos = (await expiring(adminToken)).body.data.map((fila) => fila.apellido);
    for (const excluido of ['Seis', 'Renovado', 'Suspendido', 'Cancelado', 'Vencido', 'Inactivo']) {
      assert.ok(!apellidos.includes(excluido), `${excluido} no debe aparecer en las alertas`);
    }
  });

  it('ordena_por_fecha_de_fin_y_apellido_y_muestra_cada_cliente_una_vez', async () => {
    const { data } = (await expiring(adminToken)).body;
    assert.deepEqual(
      data.map((fila) => fila.apellido),
      ['Zamora', 'Cortés', 'Alba', 'Durán', 'Beltrán'],
      'el orden es por fecha de fin y, con la misma fecha, por apellido',
    );
    const doble = data.filter((fila) => fila.id_cliente === ids.doble.id_cliente);
    assert.equal(doble.length, 1, 'un cliente aparece una sola vez');
    assert.equal(doble[0].id_membresia, ids.doble.membresias[0].id_membresia, 'se elige la de fecha de fin menor');
    assert.equal(doble[0].dias_restantes, 1);
  });

  it('la_membresia_del_cliente_indica_por_vencer_y_dias_restantes', async () => {
    const historial = async (cliente) =>
      (await request(app).get(`/api/clients/${cliente.id_cliente}/memberships`).set(bearer(recepcionToken))).body.data
        .historial;

    const [dos] = await historial(ids.dos);
    assert.equal(dos.por_vencer, true);
    assert.equal(dos.dias_restantes, 2);

    const [seis] = await historial(ids.seis);
    assert.equal(seis.por_vencer, false);
    assert.equal(seis.dias_restantes, null);

    const renovado = await historial(ids.renovado);
    assert.ok(
      renovado.every((membresia) => membresia.por_vencer === false && membresia.dias_restantes === null),
      'una membresía ya renovada no está por vencer',
    );
  });
});

describe('alertas sin membresías por vencer y permisos', () => {
  const tokens = {};

  before(async () => {
    await resetTestDatabase();
    tokens.administrador = tokenFor(await createUser({ rol: 'administrador' }));
    tokens.recepcionista = tokenFor(await createUser({ rol: 'recepcionista' }));
    tokens.entrenador = tokenFor(await createUser({ rol: 'entrenador' }));
    tokens.cliente = tokenFor((await createClientUser()).usuario);
  });

  it('sin_membresias_por_vencer_devuelve_lista_vacia', async () => {
    const response = await expiring(tokens.administrador);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, []);
  });

  it('solo_administrador_y_recepcionista_ven_las_alertas', async () => {
    for (const rol of ['administrador', 'recepcionista']) {
      assert.equal((await expiring(tokens[rol])).status, 200, `${rol} debe ver las alertas`);
    }
    for (const rol of ['entrenador', 'cliente']) {
      const response = await expiring(tokens[rol]);
      assert.equal(response.status, 403, `${rol} debe recibir 403`);
      assert.equal(response.body.error.message, 'No tienes permiso para realizar esta acción.');
    }
    assert.equal((await request(app).get('/api/memberships/expiring')).status, 401);
  });
});

describe('el dashboard usa la misma definición de por vencer', () => {
  const hoy = today();
  let adminToken;
  let tipo;

  const nueva = async (apellido, fin, datosCliente = {}) => {
    const cliente = await createClient({ apellido, ...datosCliente });
    await createMembership({
      id_cliente: cliente.id_cliente,
      id_tipo_membresia: tipo.id_tipo_membresia,
      fecha_inicio: addDays(hoy, -20),
      fecha_fin: addDays(hoy, fin),
    });
    return cliente;
  };

  before(async () => {
    await resetTestDatabase();
    adminToken = tokenFor(await createUser({ rol: 'administrador' }));
    tipo = await createMembershipType({ nombre: 'Mensual' });
  });

  it('el_dashboard_cuenta_los_mismos_clientes_que_las_alertas', async () => {
    await nueva('Hoy', 0);
    await nueva('Cinco', 5);
    await nueva('Seis', 6);
    await nueva('Inactivo', 2, { estado: 'inactivo' });

    const alertas = (await expiring(adminToken)).body.data;
    const dashboard = (await request(app).get('/api/dashboard').set(bearer(adminToken))).body.data;
    assert.equal(alertas.length, 2);
    assert.equal(dashboard.membresias.por_vencer, alertas.length, 'el dashboard y las alertas cuentan lo mismo');
  });

  it('el_dashboard_lista_las_primeras_20_alertas_en_el_mismo_orden', async () => {
    for (let i = 0; i < 20; i += 1) await nueva(`Lista${String(i).padStart(2, '0')}`, i % 6);

    const alertas = (await expiring(adminToken)).body.data;
    const dashboard = (await request(app).get('/api/dashboard').set(bearer(adminToken))).body.data;
    assert.equal(alertas.length, 22, 'hay 22 clientes por vencer');
    assert.equal(dashboard.membresias.por_vencer, 22);
    assert.deepEqual(
      dashboard.por_vencer.map((fila) => fila.id_cliente),
      alertas.slice(0, 20).map((fila) => fila.id_cliente),
      'la lista del dashboard son las primeras 20 alertas, en el mismo orden',
    );
  });
});
