import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import * as clientsService from '../src/services/clients.service.js';
import { resetTestDatabase, createUser, createClient, closePool, publishNoticeVersion } from './helpers/db.js';
import { tokenFor, bearer } from './helpers/auth.js';

const ACEPTA = { acepta_aviso: true, version_aviso: '1.0' };

async function contar(tabla) {
  const [rows] = await pool.execute(`SELECT COUNT(*) AS total FROM ${tabla}`);
  return Number(rows[0].total);
}

async function consentimientosDe(idCliente) {
  const [rows] = await pool.execute(
    "SELECT * FROM consentimientos WHERE id_cliente = ? AND tipo = 'datos_personales' ORDER BY id_consentimiento",
    [idCliente],
  );
  return rows;
}

describe('consentimiento de datos personales en el alta y la modificación de clientes', () => {
  let recepcion;
  let token;
  let unpublish = null;

  before(async () => {
    await resetTestDatabase();
    recepcion = await createUser({ rol: 'recepcionista' });
    token = tokenFor(recepcion);
  });

  after(closePool);

  afterEach(async () => {
    if (unpublish) await unpublish();
    unpublish = null;
  });

  const post = (body) => request(app).post('/api/clients').set(bearer(token)).send(body);
  const patch = (id, body) => request(app).patch(`/api/clients/${id}`).set(bearer(token)).send(body);
  const datos = (extra = {}) => ({ nombre: 'Elena', apellido: 'Robles', telefono: '5512345678', ...extra });

  it('el_alta_con_aceptacion_registra_el_consentimiento_de_datos_personales', async () => {
    const response = await post(datos(ACEPTA));
    assert.equal(response.status, 201, 'el alta con aceptación debe responder 201');

    const id = response.body.data.id_cliente;
    const [consentimiento] = await consentimientosDe(id);
    assert.equal(consentimiento.version, '1.0');
    assert.equal(consentimiento.estado, 'vigente');
    assert.equal(consentimiento.registrado_por, recepcion.id_usuario, 'debe guardar quién lo registró');

    const [auditoria] = await pool.execute(
      "SELECT COUNT(*) AS total FROM auditoria WHERE accion = 'consentimiento.datos_personales.aceptar' AND id_registro = ?",
      [consentimiento.id_consentimiento],
    );
    assert.equal(Number(auditoria[0].total), 1, 'debe quedar una entrada de auditoría');
  });

  it('el_alta_sin_aceptacion_responde_400_y_no_crea_el_cliente', async () => {
    const antes = await contar('clientes');
    for (const body of [datos(), datos({ acepta_aviso: false, version_aviso: '1.0' })]) {
      const response = await post(body);
      assert.equal(response.status, 400);
      assert.equal(response.body.error.code, 'CONSENT_REQUIRED');
      assert.equal(response.body.error.message, 'El cliente debe aceptar el aviso de privacidad.');
    }
    assert.equal(await contar('clientes'), antes, 'no debe crearse ningún cliente');

    const invalido = await post(datos({ acepta_aviso: 'si', version_aviso: '1.0' }));
    assert.equal(invalido.status, 400);
    assert.equal(invalido.body.error.code, 'VALIDATION_ERROR', 'un valor no booleano es un error de validación');
  });

  it('el_alta_con_version_anterior_responde_400_aviso_cambio', async () => {
    unpublish = await publishNoticeVersion('2.0');
    // La recepcionista también debe aceptar la versión nueva para seguir usando el sistema (US5)
    const aceptacion = await request(app)
      .post('/api/privacy-notice/acceptance')
      .set(bearer(token))
      .send({ version: '2.0' });
    assert.equal(aceptacion.status, 201);
    const antes = await contar('clientes');
    const response = await post(datos(ACEPTA));
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'PRIVACY_NOTICE_OUTDATED');
    assert.equal(await contar('clientes'), antes, 'no debe crearse el cliente');
  });

  it('si_falla_el_consentimiento_no_queda_el_cliente', async () => {
    const correo = 'reversion.alta@prueba.com';
    const [clientesAntes, consentimientosAntes] = [await contar('clientes'), await contar('consentimientos')];

    await assert.rejects(
      clientsService.createClient(datos({ correo }), ACEPTA, recepcion, {
        acceptConsent: async () => {
          throw new Error('fallo simulado');
        },
      }),
      /fallo simulado/,
    );

    const [filas] = await pool.execute('SELECT id_cliente FROM clientes WHERE correo = ?', [correo]);
    assert.equal(filas.length, 0, 'no debe quedar el cliente de la prueba');
    assert.equal(await contar('clientes'), clientesAntes, 'el conteo de clientes no cambia');
    assert.equal(await contar('consentimientos'), consentimientosAntes, 'no hay consentimientos nuevos');
  });

  it('modificar_con_aceptacion_registra_el_consentimiento_junto_con_los_cambios', async () => {
    const cliente = await createClient();
    const response = await patch(cliente.id_cliente, { telefono: '5599990000', ...ACEPTA });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.telefono, '5599990000', 'se guardan los cambios');
    const consentimientos = await consentimientosDe(cliente.id_cliente);
    assert.equal(consentimientos.length, 1, 'se registra el consentimiento');
    assert.equal(consentimientos[0].version, '1.0');

    const soloAceptacion = await createClient();
    assert.equal((await patch(soloAceptacion.id_cliente, ACEPTA)).status, 200, 'solo la aceptación es válida');
    assert.equal((await consentimientosDe(soloAceptacion.id_cliente)).length, 1);
  });

  it('modificar_sin_aceptacion_guarda_los_cambios_y_el_cliente_sigue_pendiente', async () => {
    const cliente = await createClient();
    const response = await patch(cliente.id_cliente, { direccion: 'Calle Dos 45' });
    assert.equal(response.status, 200, 'la edición no se bloquea');
    assert.equal(response.body.data.direccion, 'Calle Dos 45');
    assert.equal((await consentimientosDe(cliente.id_cliente)).length, 0, 'sigue sin consentimiento');
  });

  it('modificar_con_aceptacion_ya_vigente_no_duplica_el_consentimiento', async () => {
    const cliente = await createClient();
    await patch(cliente.id_cliente, ACEPTA);
    const response = await patch(cliente.id_cliente, { nombre: 'Nuevo', ...ACEPTA });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.nombre, 'Nuevo');
    assert.equal((await consentimientosDe(cliente.id_cliente)).length, 1, 'no se duplica');
  });
});
