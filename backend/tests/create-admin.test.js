import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { pool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createAdmin } from '../../database/scripts/create-admin.js';
import { resetTestDatabase, closePool } from './helpers/db.js';

// Creación del administrador de producción con entradas inyectadas (feature 007, historia 2)

const FUERTE = 'Gimnasio2026Seguro';

// Devuelve las respuestas en orden y guarda la salida, sin terminal real
function terminal({ visibles = [], ocultas = [] }) {
  const salida = [];
  return {
    salida,
    ask: async (pregunta) => {
      salida.push(pregunta);
      return visibles.shift() ?? '';
    },
    askHidden: async (pregunta) => {
      salida.push(pregunta);
      return ocultas.shift() ?? '';
    },
    output: (linea) => salida.push(linea),
  };
}

async function ejecutar(entradas) {
  const t = terminal(entradas);
  const resultado = await createAdmin({
    connection: pool,
    databaseLabel: `localhost:3306/${env.db.name}`,
    databaseName: env.db.name,
    ask: t.ask,
    askHidden: t.askHidden,
    output: t.output,
  });
  return { ...resultado, texto: t.salida.join('\n') };
}

async function administradores() {
  const [filas] = await pool.execute("SELECT nombre, correo, password FROM usuarios WHERE rol = 'administrador'");
  return filas;
}

describe('administrador de producción', () => {
  before(resetTestDatabase);
  beforeEach(() => pool.execute("DELETE FROM usuarios WHERE rol = 'administrador'"));
  after(closePool);

  it('crea_el_administrador_con_contrasena_fuerte', async () => {
    const r = await ejecutar({
      visibles: [env.db.name, 'Dueña del Gimnasio', 'Duena@Gimnasio.mx'],
      ocultas: [FUERTE, FUERTE],
    });
    assert.equal(r.created, true);
    assert.equal(r.exitCode, 0);
    const [admin] = await administradores();
    assert.equal(admin.correo, 'duena@gimnasio.mx');
    assert.equal(admin.nombre, 'Dueña del Gimnasio');
    assert.ok(await bcrypt.compare(FUERTE, admin.password), 'la contraseña debe guardarse con bcrypt');
    assert.ok(!r.texto.includes(FUERTE), 'la salida no debe mostrar la contraseña');
    assert.match(r.texto, /Administrador de producción creado: duena@gimnasio\.mx/);
  });

  it('rechaza_Admin1234_y_vuelve_a_pedir', async () => {
    const r = await ejecutar({
      visibles: [env.db.name, 'Admin', 'admin@gimnasio.mx'],
      ocultas: ['Admin1234', 'Admin1234', 'corta', 'corta', FUERTE, FUERTE],
    });
    assert.equal(r.created, true, 'la tercera captura válida debe aceptarse');
    assert.match(r.texto, /Esa contraseña es la de desarrollo y no se permite en producción\./);
    assert.match(r.texto, /al menos 12 caracteres/);
  });

  it('tres_intentos_invalidos_cancelan_sin_crear', async () => {
    const r = await ejecutar({
      visibles: [env.db.name, 'Admin', 'admin@gimnasio.mx'],
      ocultas: Array(6).fill('Admin1234'),
    });
    assert.equal(r.created, false);
    assert.equal(r.exitCode, 1);
    assert.equal((await administradores()).length, 0, 'no debe crear la cuenta');
  });

  it('rechaza_si_las_contrasenas_no_coinciden', async () => {
    const r = await ejecutar({
      visibles: [env.db.name, 'Admin', 'admin@gimnasio.mx'],
      ocultas: [FUERTE, `${FUERTE}x`, FUERTE, FUERTE],
    });
    assert.match(r.texto, /Las contraseñas no coinciden\./);
    assert.equal(r.created, true);
  });

  it('cancela_si_el_nombre_de_la_base_no_coincide', async () => {
    const r = await ejecutar({ visibles: ['otra_base'], ocultas: [FUERTE, FUERTE] });
    assert.equal(r.created, false);
    assert.equal(r.exitCode, 1);
    assert.match(r.texto, /Operación cancelada\./);
    assert.equal((await administradores()).length, 0);
  });

  it('no_crea_otro_si_ya_existe_un_administrador', async () => {
    await ejecutar({ visibles: [env.db.name, 'Admin', 'admin@gimnasio.mx'], ocultas: [FUERTE, FUERTE] });
    const r = await ejecutar({ visibles: [env.db.name, 'Otro', 'otro@gimnasio.mx'], ocultas: [FUERTE, FUERTE] });
    assert.equal(r.created, false);
    assert.equal(r.exitCode, 0);
    assert.match(r.texto, /Ya existe un administrador; no se creó otro\./);
    assert.equal((await administradores()).length, 1);
  });

  it('rechaza_un_correo_invalido', async () => {
    const r = await ejecutar({ visibles: [env.db.name, 'Admin', 'no-es-correo'], ocultas: [FUERTE, FUERTE] });
    assert.equal(r.created, false);
    assert.equal(r.exitCode, 1);
    assert.match(r.texto, /El correo no tiene un formato válido\./);
  });
});
