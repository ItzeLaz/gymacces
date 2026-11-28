import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { resetTestDatabase, closePool, publishNoticeVersion } from './helpers/db.js';

const NOMBRE = 'PRIVACY_CONTROLLER_NAME';
const DOMICILIO = 'PRIVACY_CONTROLLER_ADDRESS';

describe('aviso de privacidad público', () => {
  const originales = { [NOMBRE]: process.env[NOMBRE], [DOMICILIO]: process.env[DOMICILIO] };
  let unpublish = null;

  before(resetTestDatabase);
  after(closePool);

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
