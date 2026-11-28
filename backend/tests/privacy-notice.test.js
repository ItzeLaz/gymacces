import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { STAFF_ROLES } from '../src/utils/roles.js';
import { resetTestDatabase, closePool, publishNoticeVersion, createUser, createClientUser } from './helpers/db.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Los dos grupos comparten el pool: se cierra una sola vez al final del archivo
after(closePool);

const NOMBRE = 'PRIVACY_CONTROLLER_NAME';
const DOMICILIO = 'PRIVACY_CONTROLLER_ADDRESS';

describe('aviso de privacidad público', () => {
  const originales = { [NOMBRE]: process.env[NOMBRE], [DOMICILIO]: process.env[DOMICILIO] };
  let unpublish = null;

  before(resetTestDatabase);

  // Cada prueba deja el entorno y las versiones del aviso como estaban (N1, R-04)
  afterEach(async () => {
    for (const [clave, valor] of Object.entries(originales)) {
      if (valor === undefined) delete process.env[clave];
      else process.env[clave] = valor;
    }
    if (unpublish) await unpublish();
    unpublish = null;
  });

  const getNotice = () => request(app).get('/api/privacy-notice');

  it('el_aviso_vigente_se_consulta_sin_autenticacion', async () => {
    const response = await getNotice();
    assert.equal(response.status, 200, 'el aviso debe ser público');
    assert.equal(response.body.data.version, '1.0');
    assert.ok(response.body.data.vigente_desde, 'debe incluir la fecha de vigencia');
    assert.ok(response.body.data.texto.length > 100, 'debe incluir el texto del aviso');
  });

  it('el_aviso_sustituye_los_datos_del_responsable', async () => {
    process.env[NOMBRE] = 'Gimnasio Ejemplo';
    process.env[DOMICILIO] = 'Calle Uno 123, Ciudad de México';
    const { data } = (await getNotice()).body;
    assert.match(data.texto, /Gimnasio Ejemplo/, 'debe incluir el nombre del responsable');
    assert.match(data.texto, /Calle Uno 123/, 'debe incluir el domicilio del responsable');
    assert.doesNotMatch(data.texto, /\{\{/, 'no deben quedar marcadores sin sustituir');
    assert.equal(data.responsable_configurado, true);
  });

  it('sin_responsable_configurado_muestra_el_marcador', async () => {
    delete process.env[NOMBRE];
    process.env[DOMICILIO] = '   ';
    const { data } = (await getNotice()).body;
    assert.match(data.texto, /\[Responsable por configurar\]/, 'debe mostrar el marcador');
    assert.doesNotMatch(data.texto, /\{\{/, 'no deben quedar marcadores sin sustituir');
    assert.equal(data.responsable_configurado, false, 'un valor vacío cuenta como no configurado');
  });

  it('el_aviso_vigente_es_la_version_publicada_mas_reciente', async () => {
    const quitarFutura = await publishNoticeVersion('9.9', '2099-01-01 00:00:00');
    try {
      assert.equal((await getNotice()).body.data.version, '1.0', 'una versión futura todavía no está vigente');
    } finally {
      await quitarFutura();
    }

    unpublish = await publishNoticeVersion('2.0');
    assert.equal((await getNotice()).body.data.version, '2.0', 'la versión publicada más reciente es la vigente');
  });

  it('el_aviso_menciona_datos_biometricos_y_su_finalidad_de_acceso', async () => {
    const { texto } = (await getNotice()).body.data;
    assert.match(texto, /biométric/i, 'debe mencionar los datos biométricos');
    assert.match(texto, /acceso/i, 'debe mencionar la finalidad de acceso');
    assert.match(texto, /revocar/i, 'debe explicar cómo revocar el consentimiento');
  });
});

// Feature 006, US5: el personal no usa el sistema sin aceptar la versión vigente
describe('aceptación del aviso por el personal', () => {
  let unpublish = null;

  before(resetTestDatabase);

  afterEach(async () => {
    if (unpublish) await unpublish();
    unpublish = null;
  });

  const accept = (token, version = '1.0') =>
    request(app).post('/api/privacy-notice/acceptance').set(bearer(token)).send({ version });

  async function aceptaciones(idUsuario) {
    const [rows] = await pool.execute(
      'SELECT version, estado FROM consentimientos WHERE id_usuario = ? ORDER BY id_consentimiento',
      [idUsuario],
    );
    return rows.map((fila) => [fila.version, fila.estado]);
  }

  it('el_personal_sin_aceptacion_recibe_403_privacy_notice_pending_en_la_api', async () => {
    for (const rol of STAFF_ROLES) {
      const token = tokenFor(await createUser({ rol, aceptaAviso: false }));
      const response = await request(app).get('/api/clients').set(bearer(token));
      assert.equal(response.status, 403, `el rol ${rol} debe quedar bloqueado`);
      assert.equal(response.body.error.code, 'PRIVACY_NOTICE_PENDING');
      assert.equal(response.body.error.message, 'Debes aceptar el aviso de privacidad para continuar.');
    }
  });

  it('el_personal_pendiente_puede_consultar_me_el_aviso_y_aceptar', async () => {
    const token = tokenFor(await createUser({ rol: 'recepcionista', aceptaAviso: false }));
    const me = await request(app).get('/api/auth/me').set(bearer(token));
    assert.equal(me.status, 200);
    assert.equal(me.body.data.aviso_pendiente, true);
    assert.equal((await request(app).get('/api/privacy-notice').set(bearer(token))).status, 200);
  });

  it('al_aceptar_registra_la_aceptacion_y_desbloquea_sin_nuevo_login', async () => {
    const usuario = await createUser({ rol: 'entrenador', aceptaAviso: false });
    const token = tokenFor(usuario);
    const response = await accept(token);
    assert.equal(response.status, 201);
    assert.equal(response.body.data.version, '1.0');
    assert.ok(response.body.data.aceptado_en);

    const [auditoria] = await pool.execute(
      "SELECT descripcion FROM auditoria WHERE accion = 'aviso.aceptar_personal' AND id_usuario = ?",
      [usuario.id_usuario],
    );
    assert.equal(auditoria.length, 1, 'debe quedar una entrada de auditoría');
    assert.equal(auditoria[0].descripcion, `Usuario ${usuario.id_usuario}; aviso 1.0`);

    assert.equal((await request(app).get('/api/clients').set(bearer(token))).status, 200, 'el mismo token ya funciona');
    assert.equal((await accept(token)).status, 200, 'aceptar de nuevo devuelve la existente');
    assert.deepEqual(await aceptaciones(usuario.id_usuario), [['1.0', 'vigente']]);
  });

  it('al_publicarse_una_version_nueva_se_vuelve_a_pedir_la_aceptacion', async () => {
    const usuario = await createUser({ rol: 'administrador' });
    const token = tokenFor(usuario);
    assert.equal((await request(app).get('/api/clients').set(bearer(token))).status, 200);

    unpublish = await publishNoticeVersion('2.1');
    const bloqueado = await request(app).get('/api/clients').set(bearer(token));
    assert.equal(bloqueado.status, 403);
    assert.equal(bloqueado.body.error.code, 'PRIVACY_NOTICE_PENDING');

    assert.equal((await accept(token, '1.0')).body.error.code, 'PRIVACY_NOTICE_OUTDATED');
    assert.equal((await accept(token, '2.1')).status, 201);
    assert.deepEqual(await aceptaciones(usuario.id_usuario), [
      ['1.0', 'reemplazado'],
      ['2.1', 'vigente'],
    ]);
    assert.equal((await request(app).get('/api/clients').set(bearer(token))).status, 200);
  });

  it('el_rol_cliente_nunca_se_bloquea_y_no_puede_aceptar_como_personal', async () => {
    const token = tokenFor((await createClientUser()).usuario);
    const perfil = await request(app).get('/api/clients/me').set(bearer(token));
    assert.equal(perfil.status, 200, 'el cliente no se bloquea');
    assert.equal((await request(app).get('/api/auth/me').set(bearer(token))).body.data.aviso_pendiente, false);
    assert.equal((await accept(token)).status, 403);
  });

  it('el_login_devuelve_aviso_pendiente', async () => {
    const pendiente = await createUser({ rol: 'recepcionista', aceptaAviso: false });
    const aceptado = await createUser({ rol: 'recepcionista' });
    const login = (usuario) =>
      request(app).post('/api/auth/login').send({ correo: usuario.correo, password: usuario.password });

    const respuesta = await login(pendiente);
    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.body.data.user.aviso_pendiente, true);
    assert.equal('aviso_aceptado' in respuesta.body.data.user, false, 'no expone campos internos');
    assert.equal('password' in respuesta.body.data.user, false);
    assert.equal((await login(aceptado)).body.data.user.aviso_pendiente, false);
  });
});
