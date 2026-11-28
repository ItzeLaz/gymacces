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

const MOTIVO = 'El cliente pidió eliminar su información facial.';

describe('consulta de consentimientos e historial', () => {
  let tokens;
  let vigente;
  let porActualizar;
  let sinConsentimiento;
  let revocado;

  before(async () => {
    await resetTestDatabase();
    tokens = {
      administrador: tokenFor(await createUser({ rol: 'administrador', nombre: 'Administración' })),
      recepcionista: tokenFor(await createUser({ rol: 'recepcionista', nombre: 'Recepción' })),
      entrenador: tokenFor(await createUser({ rol: 'entrenador' })),
      cliente: tokenFor((await createClientUser()).usuario),
    };

    vigente = await createClient({ apellido: 'Vigente' });
    await grantPersonalConsent(vigente.id_cliente);

    porActualizar = await createClient({ apellido: 'PorActualizar' });
    await grantPersonalConsent(porActualizar.id_cliente, { version: 'previa' });

    sinConsentimiento = await createClient({ apellido: 'SinConsentimiento' });

    // Consentimiento biométrico previo, reemplazado por uno nuevo, rostro y revocación
    revocado = await createClient({ apellido: 'Revocado' });
    await grantPersonalConsent(revocado.id_cliente);
    await grantBiometricConsent(revocado.id_cliente, { version: 'previa' });
    const otorgar = await request(app)
      .post(`/api/clients/${revocado.id_cliente}/consents/biometric`)
      .set(bearer(tokens.recepcionista))
      .send({ version: '1.0' });
    assert.equal(otorgar.status, 201);
    const rostro = await request(app)
      .put(`/api/clients/${revocado.id_cliente}/face`)
      .set(bearer(tokens.recepcionista))
      .send({ consentimiento: true, version_modelo: FACE_MODEL_VERSION, muestras: sampleSet(9100) });
    assert.equal(rostro.status, 201);
    const revocacion = await request(app)
      .post(`/api/clients/${revocado.id_cliente}/consents/biometric/revocation`)
      .set(bearer(tokens.administrador))
      .send({ motivo: MOTIVO });
    assert.equal(revocacion.status, 200);
  });

  after(closePool);

  const get = (url, rol = 'administrador') => request(app).get(url).set(bearer(tokens[rol]));

  it('la_ficha_muestra_estado_version_y_fecha_de_cada_tipo_al_administrador_y_recepcionista', async () => {
    for (const rol of ['administrador', 'recepcionista']) {
      const { consentimientos } = (await get(`/api/clients/${vigente.id_cliente}`, rol)).body.data;
      assert.equal(consentimientos.datos_personales.estado, 'vigente', `${rol}: datos personales vigentes`);
      assert.equal(consentimientos.datos_personales.version, '1.0');
      assert.ok(consentimientos.datos_personales.aceptado_en);
      assert.deepEqual(consentimientos.datos_biometricos, { estado: 'sin_consentimiento', version: null, aceptado_en: null });
    }

    const previo = (await get(`/api/clients/${porActualizar.id_cliente}`)).body.data.consentimientos;
    assert.equal(previo.datos_personales.estado, 'por_actualizar');
    assert.equal(previo.datos_personales.version, 'previa');

    const conRevocacion = (await get(`/api/clients/${revocado.id_cliente}`)).body.data.consentimientos;
    assert.equal(conRevocacion.datos_biometricos.estado, 'revocado');
    assert.ok(conRevocacion.datos_biometricos.revocado_en, 'incluye la fecha de revocación');

    const entrenador = (await get(`/api/clients/${vigente.id_cliente}`, 'entrenador')).body.data;
    assert.equal('consentimientos' in entrenador, false, 'el entrenador no recibe los consentimientos');
  });

  it('el_historial_lista_todos_los_consentimientos_del_mas_reciente_al_mas_antiguo', async () => {
    const response = await get(`/api/clients/${revocado.id_cliente}/consents`);
    assert.equal(response.status, 200);
    const historial = response.body.data;
    assert.equal(historial.length, 3, 'datos personales, biométrico previo y biométrico revocado');

    const fechas = historial.map((fila) => new Date(fila.aceptado_en).getTime());
    assert.deepEqual(fechas, [...fechas].sort((a, b) => b - a), 'del más reciente al más antiguo');

    const revocadoFila = historial.find((fila) => fila.estado === 'revocado');
    assert.equal(revocadoFila.tipo, 'datos_biometricos');
    assert.equal(revocadoFila.version, '1.0');
    assert.equal(revocadoFila.registrado_por.nombre, 'Recepción');
    assert.equal(revocadoFila.revocado_por.nombre, 'Administración');
    assert.equal(revocadoFila.motivo_revocacion, MOTIVO);
    assert.ok(revocadoFila.revocado_en);
    assert.ok(historial.some((fila) => fila.estado === 'reemplazado' && fila.version === 'previa'), 'conserva el previo');
    assert.equal((await get('/api/clients/99999/consents')).status, 404);
  });

  it('recepcionista_entrenador_y_cliente_reciben_403_en_el_historial', async () => {
    for (const rol of ['recepcionista', 'entrenador', 'cliente']) {
      assert.equal((await get(`/api/clients/${revocado.id_cliente}/consents`, rol)).status, 403, `${rol} no ve el historial`);
    }
  });

  it('el_filtro_consentimiento_pendiente_lista_solo_clientes_sin_datos_personales_vigentes_actuales', async () => {
    for (const rol of ['administrador', 'recepcionista']) {
      const response = await get('/api/clients?consentimiento=pendiente&limit=100', rol);
      assert.equal(response.status, 200);
      const ids = response.body.data.map((cliente) => cliente.id_cliente);
      assert.ok(ids.includes(sinConsentimiento.id_cliente), 'incluye sin consentimiento');
      assert.ok(ids.includes(porActualizar.id_cliente), 'incluye por actualizar');
      assert.equal(ids.includes(vigente.id_cliente), false, 'excluye vigentes');
      assert.equal(ids.includes(revocado.id_cliente), false, 'la revocación biométrica no cuenta');
      assert.equal(response.body.meta.total, ids.length, 'el total respeta el filtro');
    }

    const invalido = await get('/api/clients?consentimiento=todos');
    assert.equal(invalido.status, 400);
    assert.equal(invalido.body.error.code, 'VALIDATION_ERROR');
    assert.equal((await get('/api/clients?consentimiento=pendiente', 'entrenador')).status, 403);
    assert.equal((await get('/api/clients', 'entrenador')).status, 200, 'sin el filtro el entrenador sigue consultando');
  });

  it('cada_aceptacion_revocacion_y_eliminacion_tiene_exactamente_un_registro_de_auditoria', async () => {
    const [consentimientos] = await pool.execute(
      "SELECT id_consentimiento FROM consentimientos WHERE id_cliente = ? AND tipo = 'datos_biometricos' AND version = '1.0'",
      [revocado.id_cliente],
    );
    const [[{ id_consentimiento: id }]] = [consentimientos];
    const contar = async (accion, entidad, idRegistro) => {
      const [rows] = await pool.execute(
        'SELECT COUNT(*) AS total FROM auditoria WHERE accion = ? AND entidad = ? AND id_registro = ?',
        [accion, entidad, idRegistro],
      );
      return Number(rows[0].total);
    };
    assert.equal(await contar('consentimiento.biometrico.aceptar', 'consentimientos', id), 1);
    assert.equal(await contar('consentimiento.biometrico.revocar', 'consentimientos', id), 1);
    assert.equal(await contar('rostro.eliminar', 'clientes', revocado.id_cliente), 1);
  });
});
