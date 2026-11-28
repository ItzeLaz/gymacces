import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { validationResult } from 'express-validator';
import { isForbiddenProductionPassword } from '../src/utils/passwords.js';
import { login } from '../src/services/auth.service.js';
import { passwordField } from '../src/validators/common.js';
import { resetTestDatabase, createUser, closePool } from './helpers/db.js';

// Admin1234 no sirve en producción (feature 007, historia 2, criterios 6 y 7, FR-007)

async function validar(password, opciones) {
  const req = { body: { password } };
  await passwordField('password', opciones).run(req);
  return validationResult(req).array();
}

describe('contraseña de desarrollo en producción', () => {
  let cuenta;

  before(async () => {
    await resetTestDatabase();
    cuenta = await createUser({ password: 'Admin1234', rol: 'administrador' });
  });
  after(closePool);

  it('reconoce_Admin1234_en_cualquier_combinacion_de_mayusculas', () => {
    for (const password of ['Admin1234', 'admin1234', 'ADMIN1234', 'aDmIn1234']) {
      assert.equal(isForbiddenProductionPassword(password), true, `debe prohibir ${password}`);
    }
    for (const password of ['Admin12345', 'Gimnasio2026', '', undefined]) {
      assert.equal(isForbiddenProductionPassword(password), false, `no debe prohibir ${password}`);
    }
  });

  it('en_produccion_el_login_rechaza_Admin1234_aunque_la_cuenta_la_tenga', async () => {
    const equivocada = await login(cuenta.correo, 'Otra2026xx', { production: true }).catch((e) => e);
    const desarrollo = await login(cuenta.correo, 'Admin1234', { production: true }).catch((e) => e);
    assert.ok(desarrollo instanceof Error, 'debe rechazar el inicio de sesión');
    assert.equal(desarrollo.status, equivocada.status, 'mismo estado que una contraseña equivocada');
    assert.equal(desarrollo.code, equivocada.code, 'mismo código que una contraseña equivocada');
    assert.equal(desarrollo.message, equivocada.message, 'mismo mensaje que una contraseña equivocada');
  });

  it('fuera_de_produccion_el_login_no_cambia', async () => {
    const resultado = await login(cuenta.correo, 'Admin1234', { production: false });
    assert.ok(resultado.token, 'debe entregar el token');
  });

  it('en_produccion_el_alta_de_usuarios_rechaza_Admin1234', async () => {
    const errores = await validar('Admin1234', { production: true });
    assert.equal(errores.length, 1);
    assert.equal(errores[0].msg, 'Esa contraseña no está permitida en producción.');
  });

  it('fuera_de_produccion_el_validador_acepta_Admin1234', async () => {
    assert.deepEqual(await validar('Admin1234', { production: false }), []);
  });
});
