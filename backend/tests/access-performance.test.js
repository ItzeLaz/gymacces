import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { encryptSamples } from '../src/utils/faceCrypto.js';
import { FACE_MODEL_VERSION } from '../src/utils/faceMatching.js';
import { addDays, today } from '../src/utils/dates.js';
import { resetTestDatabase, createUser, closePool } from './helpers/db.js';
import { createMembershipType, nearDescriptor, sampleSet, syntheticDescriptor } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Rendimiento del acceso facial con 1 000 rostros (feature 005, historia 5, SC-006).
//
// Desviación aceptada en la medición (T071): US5-1 pide medir "en el servidor, desde que recibe el
// intento hasta que envía la respuesta". Aquí se mide desde el cliente de supertest, así que también
// cuenta la conexión local y la serialización del descriptor de 1 024 números. La medición es más
// estricta que el criterio: si pasa aquí, también cumple medida en el servidor. Se acepta para no
// agregar instrumentación de tiempos al backend solo para la prueba.

after(closePool);

const ROSTROS = 1000;
const INTENTOS = 20;
const LIMITE_MS = 200;

const percentile = (valores, p) => {
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)];
};

describe('rendimiento del acceso facial', () => {
  let recepToken;
  let ids;
  const SEED = 10000;

  before(async () => {
    await resetTestDatabase();
    const recep = await createUser({ rol: 'recepcionista' });
    recepToken = tokenFor(recep);
    const tipo = await createMembershipType();
    const hoy = today();

    const clientes = Array.from({ length: ROSTROS }, (_, i) => ['Cliente', `Rostro${i}`, '5512345678', 'activo']);
    await pool.query('INSERT INTO clientes (nombre, apellido, telefono, estado) VALUES ?', [clientes]);
    const [filas] = await pool.query('SELECT id_cliente FROM clientes ORDER BY id_cliente');
    ids = filas.map((fila) => fila.id_cliente);
    await pool.query(
      'INSERT INTO membresias (id_cliente, id_tipo_membresia, fecha_inicio, fecha_fin, monto, estado) VALUES ?',
      [ids.map((id) => [id, tipo.id_tipo_membresia, addDays(hoy, -5), addDays(hoy, 24), '450.00', 'activa'])],
    );
    // Uno por uno: un lote de descriptores cifrados supera max_allowed_packet de XAMPP (1 MB)
    for (let i = 0; i < ROSTROS; i += 1) {
      const cifrado = encryptSamples(sampleSet(SEED + i * 10));
      await pool.execute(
        `INSERT INTO rostros (id_cliente, descriptor_cifrado, iv, auth_tag, version_modelo, consentimiento, registrado_por)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [ids[i], cifrado.descriptor_cifrado, cifrado.iv, cifrado.auth_tag, FACE_MODEL_VERSION, recep.id_usuario],
      );
    }
  });

  it('el_intento_de_acceso_responde_en_menos_de_200_ms_con_1000_rostros', async (t) => {
    const captura = (i) => nearDescriptor(syntheticDescriptor(SEED + i * 10), 0.3, SEED + i * 10 + 5);
    const attempt = (descriptor) =>
      request(app).post('/api/access/attempts').set(bearer(recepToken)).send({ descriptor });

    // Calentamiento: la primera solicitud carga la caché y prepara la conexión
    assert.equal((await attempt(captura(0))).body.data.resultado, 'autorizado');

    const tiempos = [];
    for (let i = 0; i < INTENTOS; i += 1) {
      const indice = (i * 47) % ROSTROS;
      const inicio = performance.now();
      const response = await attempt(captura(indice));
      tiempos.push(performance.now() - inicio);
      assert.equal(response.body.data.resultado, 'autorizado', 'cada captura se identifica');
    }

    const mediana = percentile(tiempos, 50);
    const p95 = percentile(tiempos, 95);
    t.diagnostic(`mediana ${mediana.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms con ${ROSTROS} rostros`);
    assert.ok(p95 < LIMITE_MS, `el percentil 95 (${p95.toFixed(1)} ms) debe ser menor a ${LIMITE_MS} ms`);
  });
});
