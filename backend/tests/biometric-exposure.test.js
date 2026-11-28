import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { addDays, today } from '../src/utils/dates.js';
import { FACE_MODEL_VERSION } from '../src/utils/faceMatching.js';
import { resetTestDatabase, createUser, createClientUser, closePool, grantFaceConsents } from './helpers/db.js';
import { createMembership, createMembershipType, nearDescriptor, sampleSet, syntheticDescriptor } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

const BIOMETRIC_KEYS = new Set(['descriptor', 'muestras', 'descriptor_cifrado', 'iv', 'auth_tag']);

// Busca de forma recursiva claves biométricas o arreglos numéricos largos (descriptores)
function findBiometrics(value, path = '$') {
  if (Array.isArray(value)) {
    if (value.length > 16 && value.every((item) => typeof item === 'number')) return `${path} es un arreglo numérico`;
    for (let i = 0; i < value.length; i += 1) {
      const found = findBiometrics(value[i], `${path}[${i}]`);
      if (found) return found;
    }
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (BIOMETRIC_KEYS.has(key)) return `${path}.${key} es una clave biométrica`;
      const found = findBiometrics(item, `${path}.${key}`);
      if (found) return found;
    }
  }
  return null;
}

describe('los datos biométricos nunca salen del backend', () => {
  const tokens = {};
  let cliente;

  before(async () => {
    await resetTestDatabase();
    tokens.administrador = tokenFor(await createUser({ rol: 'administrador' }));
    tokens.recepcionista = tokenFor(await createUser({ rol: 'recepcionista' }));
    tokens.entrenador = tokenFor(await createUser({ rol: 'entrenador' }));
    const resultado = await createClientUser();
    cliente = resultado.cliente;
    tokens.cliente = tokenFor(resultado.usuario);

    const tipo = await createMembershipType();
    const hoy = today();
    await createMembership({
      id_cliente: cliente.id_cliente,
      id_tipo_membresia: tipo.id_tipo_membresia,
      fecha_inicio: hoy,
      fecha_fin: addDays(hoy, 29),
    });
    await grantFaceConsents(cliente.id_cliente);
    await request(app)
      .put(`/api/clients/${cliente.id_cliente}/face`)
      .set(bearer(tokens.recepcionista))
      .send({ consentimiento: true, version_modelo: FACE_MODEL_VERSION, muestras: sampleSet(500) });
  });

  after(closePool);

  it('ninguna_respuesta_contiene_descriptores_para_ningun_rol', async () => {
    const intento = await request(app)
      .post('/api/access/attempts')
      .set(bearer(tokens.recepcionista))
      .send({ descriptor: nearDescriptor(syntheticDescriptor(500), 0.3, 9) });
    assert.equal(intento.body.data.resultado, 'autorizado');
    assert.equal(findBiometrics(intento.body), null, findBiometrics(intento.body));

    const urls = [
      `/api/clients/${cliente.id_cliente}`,
      `/api/clients/${cliente.id_cliente}/face`,
      '/api/clients',
      '/api/access',
      '/api/clients/me',
      '/api/clients/me/access',
    ];
    for (const [rol, token] of Object.entries(tokens)) {
      for (const url of urls) {
        const response = await request(app).get(url).set(bearer(token));
        assert.equal(findBiometrics(response.body), null, `${rol} en ${url}: ${findBiometrics(response.body)}`);
      }
    }
  });

  // Feature 005 (FR-011, RN-S4-05): las rutas nuevas tampoco exponen la similitud ni secretos
  it('reportes_exportaciones_y_alertas_no_exponen_datos_biometricos_ni_secretos', async () => {
    const PROHIBIDAS = ['similitud', 'descriptor_cifrado', 'iv', 'auth_tag', 'muestras', 'password', 'token'];
    const encontrar = (value, ruta = '$') => {
      if (Array.isArray(value)) return value.flatMap((item, i) => encontrar(item, `${ruta}[${i}]`));
      if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, item]) => [
          ...(PROHIBIDAS.includes(key) ? [`${ruta}.${key}`] : []),
          ...encontrar(item, `${ruta}.${key}`),
        ]);
      }
      return [];
    };
    const hoy = today();
    const periodo = `desde=${addDays(hoy, -30)}&hasta=${hoy}`;
    const urls = [
      `/api/reports/financial?${periodo}`,
      `/api/reports/financial/export?${periodo}&formato=csv`,
      `/api/reports/access?${periodo}`,
      `/api/reports/access/export?${periodo}&formato=pdf`,
      '/api/memberships/expiring',
    ];
    for (const url of urls) {
      const response = await request(app).get(url).set(bearer(tokens.administrador));
      assert.equal(response.status, 200, `${url} debe responder 200`);
      assert.deepEqual(encontrar(response.body), [], `${url} no debe exponer datos sensibles`);
    }
    const accesos = await request(app).get(`/api/reports/access?${periodo}`).set(bearer(tokens.administrador));
    assert.ok(accesos.body.data.totales.autorizados > 0, 'el reporte debe incluir el acceso con similitud registrada');
  });

  it('la_auditoria_no_contiene_datos_biometricos', async () => {
    const [rows] = await pool.execute("SELECT accion, descripcion FROM auditoria WHERE entidad = 'rostros'");
    assert.ok(rows.length > 0, 'el registro facial debe auditarse');
    for (const row of rows) {
      for (const key of BIOMETRIC_KEYS) {
        assert.equal(String(row.descripcion).includes(key), false, `la auditoría no debe mencionar ${key}`);
      }
      assert.doesNotMatch(String(row.descripcion), /\d\.\d{4,}/, 'la auditoría no debe contener valores del descriptor');
    }
  });

  // Feature 006 (FR-020, RN-S5-06): el aviso, los consentimientos y la revocación tampoco exponen
  // datos biométricos, la similitud ni secretos. Va al final porque borra el rostro del cliente.
  it('consentimientos_aviso_y_auditoria_no_exponen_datos_biometricos', async () => {
    const SECRETOS = ['similitud', 'password', 'token'];
    const revisar = (body, origen) => {
      assert.equal(findBiometrics(body), null, `${origen}: ${findBiometrics(body)}`);
      const texto = JSON.stringify(body);
      SECRETOS.forEach((clave) => assert.equal(texto.includes(`"${clave}"`), false, `${origen} no debe incluir ${clave}`));
    };

    const id = cliente.id_cliente;
    const admin = bearer(tokens.administrador);
    revisar((await request(app).get('/api/privacy-notice')).body, 'GET /privacy-notice');
    revisar((await request(app).get(`/api/clients/${id}`).set(admin)).body, 'GET /clients/:id');
    revisar((await request(app).get(`/api/clients/${id}/consents`).set(admin)).body, 'GET /clients/:id/consents');

    const revocacion = await request(app)
      .post(`/api/clients/${id}/consents/biometric/revocation`)
      .set(admin)
      .send({ motivo: 'Prueba de exposición de datos.' });
    assert.equal(revocacion.status, 200);
    revisar(revocacion.body, 'revocación');
    revisar((await request(app).get(`/api/clients/${id}/consents`).set(admin)).body, 'historial tras revocar');

    const [rows] = await pool.execute(
      "SELECT descripcion FROM auditoria WHERE accion LIKE 'consentimiento.%' OR accion IN ('rostro.eliminar', 'aviso.aceptar_personal')",
    );
    assert.ok(rows.length > 0, 'los consentimientos deben auditarse');
    // Palabras completas: "motivo" contiene "iv" y no es un dato biométrico
    for (const row of rows) {
      for (const key of [...BIOMETRIC_KEYS, ...SECRETOS]) {
        assert.doesNotMatch(String(row.descripcion), new RegExp(`\\b${key}\\b`, 'i'), `la auditoría no debe mencionar ${key}`);
      }
      assert.doesNotMatch(String(row.descripcion), /\d\.\d{4,}/, 'la auditoría no debe contener valores del descriptor');
    }
  });
});
