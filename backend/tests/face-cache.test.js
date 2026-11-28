import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { clearFaceCache, identify, revokeBiometricConsent } from '../src/services/faces.service.js';
import { FACE_MODEL_VERSION } from '../src/utils/faceMatching.js';
import { addDays, today } from '../src/utils/dates.js';
import { resetTestDatabase, createUser, createClient, closePool, grantFaceConsents } from './helpers/db.js';
import { createMembership, createMembershipType, nearDescriptor, sampleSet, syntheticDescriptor } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Caché de rostros activos en memoria (feature 005, research R-02): se actualiza al registrar,
// reemplazar o desactivar un rostro, sin reiniciar el servidor.

after(closePool);

describe('caché de rostros activos', () => {
  const hoy = today();
  let recepToken;
  let tipo;
  let seed = 500;

  before(async () => {
    await resetTestDatabase();
    recepToken = tokenFor(await createUser({ rol: 'recepcionista' }));
    tipo = await createMembershipType();
  });

  const attempt = (descriptor) =>
    request(app).post('/api/access/attempts').set(bearer(recepToken)).send({ descriptor });

  const register = async (idCliente, muestras) => {
    await grantFaceConsents(idCliente);
    return request(app)
      .put(`/api/clients/${idCliente}/face`)
      .set(bearer(recepToken))
      .send({ consentimiento: true, version_modelo: FACE_MODEL_VERSION, muestras });
  };

  // Cliente activo con membresía vigente
  async function clienteVigente() {
    const cliente = await createClient();
    await createMembership({
      id_cliente: cliente.id_cliente,
      id_tipo_membresia: tipo.id_tipo_membresia,
      fecha_inicio: addDays(hoy, -5),
      fecha_fin: addDays(hoy, 24),
    });
    return cliente;
  }

  const nuevaCara = () => {
    seed += 10;
    return { muestras: sampleSet(seed), captura: nearDescriptor(syntheticDescriptor(seed), 0.3, seed + 5) };
  };

  it('un_rostro_registrado_despues_de_cargar_la_cache_se_identifica', async () => {
    // Este intento carga la caché antes del registro
    await attempt(nuevaCara().captura);
    const cliente = await clienteVigente();
    const cara = nuevaCara();
    assert.equal((await register(cliente.id_cliente, cara.muestras)).status, 201);

    const response = await attempt(cara.captura);
    assert.equal(response.body.data.resultado, 'autorizado', 'el rostro nuevo se reconoce sin reiniciar');
    assert.deepEqual(response.body.data.cliente, { nombre: cliente.nombre });
  });

  it('un_rostro_desactivado_deja_de_identificarse', async () => {
    const cliente = await clienteVigente();
    const cara = nuevaCara();
    await register(cliente.id_cliente, cara.muestras);
    assert.equal((await attempt(cara.captura)).body.data.resultado, 'autorizado');

    const baja = await request(app)
      .patch(`/api/clients/${cliente.id_cliente}/face/status`)
      .set(bearer(recepToken))
      .send({ estado: 'inactivo' });
    assert.equal(baja.status, 200);
    assert.equal((await identify(cara.captura)).id_cliente, null, 'el rostro desactivado ya no se identifica');
  });

  it('reemplazar_un_rostro_usa_las_muestras_nuevas', async () => {
    const cliente = await clienteVigente();
    const vieja = nuevaCara();
    const nueva = nuevaCara();
    await register(cliente.id_cliente, vieja.muestras);
    assert.equal((await identify(vieja.captura)).id_cliente, cliente.id_cliente);

    assert.equal((await register(cliente.id_cliente, nueva.muestras)).status, 200, 'reemplazo del rostro');
    assert.equal((await identify(nueva.captura)).id_cliente, cliente.id_cliente, 'se reconocen las muestras nuevas');
    assert.equal((await identify(vieja.captura)).id_cliente, null, 'las muestras anteriores ya no se usan');
  });

  // Feature 006 (R-02): una carga de la caché que empezó antes de la revocación no debe guardar
  // el rostro ya eliminado
  it('una_carga_de_cache_iniciada_antes_de_una_baja_no_reintroduce_el_rostro', async () => {
    const admin = await createUser({ rol: 'administrador' });
    const cliente = await clienteVigente();
    const cara = nuevaCara();
    await register(cliente.id_cliente, cara.muestras);
    clearFaceCache();

    // Carga lenta simulada: la primera lectura vio la base antes de la revocación (con el rostro)
    // y no termina hasta después de ella; las lecturas siguientes ya ven la base sin el rostro
    let terminarCarga;
    const revocado = new Promise((resolve) => {
      terminarCarga = resolve;
    });
    let lecturas = 0;
    const loadCandidates = async () => {
      lecturas += 1;
      if (lecturas > 1) return [];
      await revocado;
      return [{ id_cliente: cliente.id_cliente, muestras: cara.muestras }];
    };

    const pendiente = identify(cara.captura, { loadCandidates });
    await revokeBiometricConsent(cliente.id_cliente, { motivo: 'Prueba de carrera' }, admin);
    terminarCarga();
    await pendiente;

    assert.equal((await identify(cara.captura)).id_cliente, null, 'el rostro revocado no vuelve a la caché');
  });

  it('clearFaceCache_vacia_la_cache', async () => {
    const cliente = await clienteVigente();
    const cara = nuevaCara();
    await register(cliente.id_cliente, cara.muestras);
    assert.equal((await identify(cara.captura)).id_cliente, cliente.id_cliente);

    // Tras vaciar la caché y borrar la base, ya no queda ningún rostro en memoria
    await resetTestDatabase();
    clearFaceCache();
    assert.equal((await identify(cara.captura)).id_cliente, null);
  });
});
