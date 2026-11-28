import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { FACE_MODEL_VERSION } from '../src/utils/faceMatching.js';
import {
  resetTestDatabase,
  createUser,
  createClient,
  createClientUser,
  closePool,
  grantPersonalConsent,
  grantBiometricConsent,
} from './helpers/db.js';
import { sampleSet } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

async function consentimientos(idCliente, tipo) {
  const [rows] = await pool.execute(
    'SELECT version, estado FROM consentimientos WHERE id_cliente = ? AND tipo = ? ORDER BY id_consentimiento',
    [idCliente, tipo],
  );
  return rows;
}

async function rostrosDe(idCliente) {
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM rostros WHERE id_cliente = ?', [idCliente]);
  return Number(rows[0].total);
}

describe('consentimiento biométrico antes del registro facial', () => {
  let recepToken;
  let seed = 3000;

  before(async () => {
    await resetTestDatabase();
    recepToken = tokenFor(await createUser({ rol: 'recepcionista' }));
  });

  after(closePool);

  const grant = (id, version = '1.0', token = recepToken) =>
    request(app).post(`/api/clients/${id}/consents/biometric`).set(bearer(token)).send({ version });
  const putFace = (id) =>
    request(app)
      .put(`/api/clients/${id}/face`)
      .set(bearer(recepToken))
      .send({ consentimiento: true, version_modelo: FACE_MODEL_VERSION, muestras: sampleSet((seed += 1)) });

  it('registrar_consentimiento_biometrico_crea_uno_independiente_del_de_datos_personales', async () => {
    const cliente = await createClient();
    await grantPersonalConsent(cliente.id_cliente);
    const response = await grant(cliente.id_cliente);

    assert.equal(response.status, 201, 'el primer consentimiento biométrico responde 201');
    assert.equal(response.body.data.estado, 'vigente');
    assert.equal(response.body.data.version, '1.0');
    assert.equal((await consentimientos(cliente.id_cliente, 'datos_biometricos')).length, 1);
    assert.equal((await consentimientos(cliente.id_cliente, 'datos_personales')).length, 1, 'son registros separados');

    assert.equal((await putFace(cliente.id_cliente)).status, 201, 'con ambos consentimientos se registra el rostro');
  });

  it('registrar_rostro_sin_consentimiento_biometrico_responde_400_y_no_guarda', async () => {
    const cliente = await createClient();
    await grantPersonalConsent(cliente.id_cliente);
    const response = await putFace(cliente.id_cliente);

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'CONSENT_REQUIRED');
    assert.equal(response.body.error.message, 'El cliente no ha autorizado el tratamiento de sus datos biométricos.');
    assert.equal(await rostrosDe(cliente.id_cliente), 0, 'no se guarda información facial');
  });

  it('consentimiento_biometrico_sin_datos_personales_responde_400', async () => {
    const cliente = await createClient();
    const response = await grant(cliente.id_cliente);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'CONSENT_REQUIRED');
    assert.equal(response.body.error.message, 'El cliente debe aceptar primero el aviso de privacidad.');
    assert.equal((await consentimientos(cliente.id_cliente, 'datos_biometricos')).length, 0);
  });

  it('con_consentimiento_previo_se_pide_uno_nuevo_antes_de_registrar_el_rostro', async () => {
    const cliente = await createClient();
    await grantPersonalConsent(cliente.id_cliente);
    await grantBiometricConsent(cliente.id_cliente, { version: 'previa' });

    assert.equal((await putFace(cliente.id_cliente)).status, 400, 'un consentimiento previo no basta');

    assert.equal((await grant(cliente.id_cliente)).status, 201);
    assert.deepEqual(
      (await consentimientos(cliente.id_cliente, 'datos_biometricos')).map((fila) => [fila.version, fila.estado]),
      [
        ['previa', 'reemplazado'],
        ['1.0', 'vigente'],
      ],
      'el previo queda reemplazado por el nuevo',
    );
    assert.equal((await putFace(cliente.id_cliente)).status, 201, 'después el registro procede');
  });

  it('con_consentimiento_vigente_actual_no_se_registra_otro', async () => {
    const cliente = await createClient();
    await grantPersonalConsent(cliente.id_cliente);
    await grant(cliente.id_cliente);
    const response = await grant(cliente.id_cliente);
    assert.equal(response.status, 200, 'devuelve el existente');
    assert.equal(response.body.data.version, '1.0');
    assert.equal((await consentimientos(cliente.id_cliente, 'datos_biometricos')).length, 1);
  });

  it('consentimiento_biometrico_de_cliente_inactivo_responde_422', async () => {
    const cliente = await createClient({ estado: 'inactivo' });
    await grantPersonalConsent(cliente.id_cliente);
    const response = await grant(cliente.id_cliente);
    assert.equal(response.status, 422);
    assert.equal(response.body.error.message, 'El cliente está inactivo.');
  });

  it('entrenador_y_cliente_reciben_403_al_registrar_consentimiento_biometrico', async () => {
    const cliente = await createClient();
    await grantPersonalConsent(cliente.id_cliente);
    const tokens = [tokenFor(await createUser({ rol: 'entrenador' })), tokenFor((await createClientUser()).usuario)];
    for (const token of tokens) {
      assert.equal((await grant(cliente.id_cliente, '1.0', token)).status, 403);
    }
    assert.equal((await consentimientos(cliente.id_cliente, 'datos_biometricos')).length, 0);
    assert.equal((await grant(99999)).status, 404, 'un cliente inexistente responde 404');
  });
});
