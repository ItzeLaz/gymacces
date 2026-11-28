import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import * as facesService from '../src/services/faces.service.js';
import { record } from '../src/services/audit.service.js';
import { FACE_MODEL_VERSION } from '../src/utils/faceMatching.js';
import { addDays, today } from '../src/utils/dates.js';
import { resetTestDatabase, createUser, createClient, createClientUser, closePool, grantFaceConsents } from './helpers/db.js';
import {
  createAccess,
  createMembership,
  createMembershipType,
  createPayment,
  nearDescriptor,
  sampleSet,
  syntheticDescriptor,
} from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

const MOTIVO = 'El cliente solicitó la cancelación de sus datos biométricos.';
const BIOMETRIC_KEYS = ['descriptor', 'muestras', 'descriptor_cifrado', 'iv', 'auth_tag', 'similitud'];
const REVOCATION_ACTIONS = "('consentimiento.biometrico.revocar', 'rostro.eliminar')";

async function contar(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return Number(rows[0].total);
}

const rostrosDe = (id) => contar('SELECT COUNT(*) AS total FROM rostros WHERE id_cliente = ?', [id]);
const biometricoVigente = (id) =>
  contar("SELECT COUNT(*) AS total FROM consentimientos WHERE id_cliente_vigente = ? AND tipo = 'datos_biometricos'", [id]);

describe('revocación del consentimiento biométrico', () => {
  const hoy = today();
  let admin;
  let adminToken;
  let recepToken;
  let tipo;
  let seed = 7000;

  before(async () => {
    await resetTestDatabase();
    admin = await createUser({ rol: 'administrador', nombre: 'Administración' });
    adminToken = tokenFor(admin);
    recepToken = tokenFor(await createUser({ rol: 'recepcionista' }));
    tipo = await createMembershipType();
  });

  after(closePool);

  const revoke = (id, body = { motivo: MOTIVO }, token = adminToken) =>
    request(app).post(`/api/clients/${id}/consents/biometric/revocation`).set(bearer(token)).send(body);
  const attempt = (descriptor) =>
    request(app).post('/api/access/attempts').set(bearer(recepToken)).send({ descriptor });
  const register = async (id, muestras) => {
    await grantFaceConsents(id);
    return request(app)
      .put(`/api/clients/${id}/face`)
      .set(bearer(recepToken))
      .send({ consentimiento: true, version_modelo: FACE_MODEL_VERSION, muestras });
  };
  const nuevaCara = () => {
    seed += 10;
    return { muestras: sampleSet(seed), captura: nearDescriptor(syntheticDescriptor(seed), 0.3, seed + 5) };
  };

  // Cliente activo, con membresía vigente y rostro registrado
  async function clienteConRostro() {
    const cliente = await createClient();
    await createMembership({
      id_cliente: cliente.id_cliente,
      id_tipo_membresia: tipo.id_tipo_membresia,
      fecha_inicio: addDays(hoy, -5),
      fecha_fin: addDays(hoy, 24),
    });
    const cara = nuevaCara();
    assert.equal((await register(cliente.id_cliente, cara.muestras)).status, 201, 'el registro facial debe proceder');
    return { cliente, cara };
  }

  it('revocar_elimina_fisicamente_todos_los_rostros_del_cliente', async () => {
    const { cliente } = await clienteConRostro();
    assert.equal((await register(cliente.id_cliente, nuevaCara().muestras)).status, 200, 'reemplazo: queda uno inactivo');
    assert.equal(await rostrosDe(cliente.id_cliente), 2);

    const response = await revoke(cliente.id_cliente);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.estado, 'revocado');
    assert.ok(response.body.data.revocado_en, 'debe incluir la fecha de revocación');
    assert.equal(response.body.data.registros_faciales_eliminados, 2);
    assert.equal(await rostrosDe(cliente.id_cliente), 0, 'no debe quedar ninguna fila de rostros');
    const texto = JSON.stringify(response.body);
    BIOMETRIC_KEYS.forEach((clave) => assert.equal(texto.includes(`"${clave}"`), false, `no debe exponer ${clave}`));
  });

  it('revocar_marca_el_consentimiento_con_fecha_usuario_y_motivo', async () => {
    const { cliente } = await clienteConRostro();
    await revoke(cliente.id_cliente, { motivo: `  ${MOTIVO}  ` });
    const [[fila]] = await pool.execute(
      "SELECT * FROM consentimientos WHERE id_cliente = ? AND tipo = 'datos_biometricos' ORDER BY id_consentimiento DESC LIMIT 1",
      [cliente.id_cliente],
    );
    assert.equal(fila.estado, 'revocado');
    assert.ok(fila.revocado_en, 'debe guardar la fecha');
    assert.equal(fila.revocado_por, admin.id_usuario, 'debe guardar quién revocó');
    assert.equal(fila.motivo_revocacion, MOTIVO, 'el motivo se guarda sin espacios sobrantes');
  });

  it('tras_revocar_el_siguiente_intento_de_acceso_no_identifica_al_cliente_sin_reiniciar', async () => {
    const { cliente, cara } = await clienteConRostro();
    assert.equal((await attempt(cara.captura)).body.data.resultado, 'autorizado', 'la caché queda caliente');

    assert.equal((await revoke(cliente.id_cliente)).status, 200);
    const response = await attempt(cara.captura);
    assert.equal(response.body.data.resultado, 'rechazado', 'ya no se reconoce sin vaciar la caché');

    const [[fila]] = await pool.execute('SELECT resultado, motivo, id_cliente FROM accesos ORDER BY id_acceso DESC LIMIT 1');
    assert.deepEqual([fila.resultado, fila.motivo, fila.id_cliente], ['rechazado', 'rostro_no_identificado', null]);
  });

  it('revocar_conserva_pagos_membresias_accesos_y_consentimiento_de_datos_personales', async () => {
    const { cliente } = await clienteConRostro();
    const id = cliente.id_cliente;
    const [[membresia]] = await pool.execute('SELECT id_membresia FROM membresias WHERE id_cliente = ?', [id]);
    await createPayment({ id_cliente: id, id_membresia: membresia.id_membresia });
    await createAccess({ id_cliente: id, resultado: 'autorizado', registrado_por: admin.id_usuario });

    const conteos = () =>
      Promise.all([
        contar('SELECT COUNT(*) AS total FROM pagos WHERE id_cliente = ?', [id]),
        contar('SELECT COUNT(*) AS total FROM membresias WHERE id_cliente = ?', [id]),
        contar('SELECT COUNT(*) AS total FROM accesos WHERE id_cliente = ?', [id]),
        contar("SELECT COUNT(*) AS total FROM consentimientos WHERE id_cliente_vigente = ? AND tipo = 'datos_personales'", [id]),
      ]);
    const antes = await conteos();
    assert.equal((await revoke(id)).status, 200);
    assert.deepEqual(await conteos(), antes, 'el historial no cambia');
    assert.equal(antes[3], 1, 'el consentimiento de datos personales sigue vigente');
  });

  it('revocar_sin_motivo_o_fuera_de_3_a_255_caracteres_responde_400_y_no_revoca', async () => {
    const { cliente } = await clienteConRostro();
    for (const body of [{}, { motivo: '  ab ' }, { motivo: 'x'.repeat(256) }, { motivo: 12 }]) {
      const response = await revoke(cliente.id_cliente, body);
      assert.equal(response.status, 400, `el cuerpo ${JSON.stringify(body).slice(0, 40)} debe rechazarse`);
      assert.equal(response.body.error.details[0].message, 'El motivo debe tener entre 3 y 255 caracteres.');
    }
    assert.equal(await biometricoVigente(cliente.id_cliente), 1, 'el consentimiento sigue vigente');
    assert.equal(await rostrosDe(cliente.id_cliente), 1, 'el rostro sigue registrado');
  });

  it('revocar_sin_consentimiento_vigente_responde_409', async () => {
    const cliente = await createClient();
    const response = await revoke(cliente.id_cliente);
    assert.equal(response.status, 409);
    assert.equal(response.body.error.message, 'El cliente no tiene un consentimiento biométrico vigente.');
    assert.equal((await revoke(99999)).status, 404, 'un cliente inexistente responde 404');
  });

  it('dos_revocaciones_simultaneas_solo_una_procede', async () => {
    const { cliente } = await clienteConRostro();
    const respuestas = await Promise.all([revoke(cliente.id_cliente), revoke(cliente.id_cliente)]);
    assert.deepEqual(respuestas.map((response) => response.status).sort(), [200, 409]);
  });

  it('recepcionista_entrenador_y_cliente_reciben_403_al_revocar', async () => {
    const { cliente } = await clienteConRostro();
    const tokens = [
      recepToken,
      tokenFor(await createUser({ rol: 'entrenador' })),
      tokenFor((await createClientUser()).usuario),
    ];
    for (const token of tokens) {
      assert.equal((await revoke(cliente.id_cliente, { motivo: MOTIVO }, token)).status, 403);
    }
    assert.equal(await rostrosDe(cliente.id_cliente), 1, 'nadie sin permiso borra el rostro');
  });

  it('tras_revocar_se_puede_otorgar_un_consentimiento_nuevo_y_el_revocado_se_conserva', async () => {
    const { cliente } = await clienteConRostro();
    await revoke(cliente.id_cliente);
    const otorgar = await request(app)
      .post(`/api/clients/${cliente.id_cliente}/consents/biometric`)
      .set(bearer(recepToken))
      .send({ version: '1.0' });
    assert.equal(otorgar.status, 201);
    const [filas] = await pool.execute(
      "SELECT estado FROM consentimientos WHERE id_cliente = ? AND tipo = 'datos_biometricos' ORDER BY id_consentimiento",
      [cliente.id_cliente],
    );
    assert.deepEqual(filas.map((fila) => fila.estado), ['revocado', 'vigente']);
  });

  it('revocar_registra_en_la_auditoria_la_revocacion_y_la_eliminacion_sin_datos_biometricos', async () => {
    const { cliente } = await clienteConRostro();
    await revoke(cliente.id_cliente);
    const [filas] = await pool.execute(
      `SELECT accion, descripcion FROM auditoria
       WHERE (accion = 'consentimiento.biometrico.revocar' AND descripcion LIKE ?)
          OR (accion = 'rostro.eliminar' AND entidad = 'clientes' AND id_registro = ?)`,
      [`Cliente ${cliente.id_cliente};%`, cliente.id_cliente],
    );
    assert.deepEqual(filas.map((fila) => fila.accion).sort(), ['consentimiento.biometrico.revocar', 'rostro.eliminar']);
    filas.forEach((fila) => assert.doesNotMatch(fila.descripcion, /descriptor|auth_tag|similitud/i));
  });

  it('si_falla_la_auditoria_no_se_borra_ningun_rostro', async () => {
    const { cliente, cara } = await clienteConRostro();
    assert.equal((await attempt(cara.captura)).body.data.resultado, 'autorizado', 'la caché queda caliente');
    const auditoriaAntes = await contar(`SELECT COUNT(*) AS total FROM auditoria WHERE accion IN ${REVOCATION_ACTIONS}`);

    // Delega en la auditoría real y falla en la segunda llamada, después del DELETE
    let llamadas = 0;
    const recordAudit = async (...args) => {
      llamadas += 1;
      if (llamadas === 2) throw new Error('fallo simulado de auditoría');
      return record(...args);
    };
    await assert.rejects(
      facesService.revokeBiometricConsent(cliente.id_cliente, { motivo: MOTIVO }, admin, { recordAudit }),
      /fallo simulado/,
    );

    assert.equal(llamadas, 2, 'la falla ocurre en la auditoría de la eliminación');
    assert.equal(await rostrosDe(cliente.id_cliente), 1, 'el rostro sigue registrado');
    assert.equal(await biometricoVigente(cliente.id_cliente), 1, 'el consentimiento sigue vigente');
    assert.equal(
      await contar(`SELECT COUNT(*) AS total FROM auditoria WHERE accion IN ${REVOCATION_ACTIONS}`),
      auditoriaAntes,
      'no queda auditoría de la revocación',
    );
    assert.equal((await facesService.identify(cara.captura)).id_cliente, cliente.id_cliente, 'la caché no cambió');
  });

  it('se_puede_revocar_el_consentimiento_de_un_cliente_inactivo', async () => {
    const { cliente } = await clienteConRostro();
    const baja = await request(app)
      .patch(`/api/clients/${cliente.id_cliente}/status`)
      .set(bearer(adminToken))
      .send({ estado: 'inactivo' });
    assert.equal(baja.status, 200);
    const response = await revoke(cliente.id_cliente);
    assert.equal(response.status, 200);
    assert.equal(await rostrosDe(cliente.id_cliente), 0, 'se eliminan sus rostros');
  });
});
