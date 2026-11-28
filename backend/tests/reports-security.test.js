import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { resetTestDatabase, createUser, createClientUser, closePool } from './helpers/db.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Permisos de los reportes: solo el administrador (feature 005, FR-001, SC-004)

after(closePool);

const PERIODO = 'desde=2026-10-01&hasta=2026-10-31';

describe('permisos de los reportes', () => {
  const tokens = {};

  before(async () => {
    await resetTestDatabase();
    tokens.recepcionista = tokenFor(await createUser({ rol: 'recepcionista' }));
    tokens.entrenador = tokenFor(await createUser({ rol: 'entrenador' }));
    tokens.cliente = tokenFor((await createClientUser()).usuario);
  });

  async function expectForbidden(path) {
    for (const [rol, token] of Object.entries(tokens)) {
      const response = await request(app).get(path).set(bearer(token));
      assert.equal(response.status, 403, `${rol} debe recibir 403 en ${path}`);
      assert.equal(response.body.error.message, 'No tienes permiso para realizar esta acción.');
      assert.equal(response.body.data, undefined, 'no debe devolver datos del reporte');
    }
    const sinToken = await request(app).get(path);
    assert.equal(sinToken.status, 401, `sin token debe recibir 401 en ${path}`);
  }

  it('solo_el_administrador_consulta_el_reporte_financiero', async () => {
    await expectForbidden(`/api/reports/financial?${PERIODO}`);
  });

  it('solo_el_administrador_consulta_el_reporte_de_accesos', async () => {
    await expectForbidden(`/api/reports/access?${PERIODO}`);
  });

  it('solo_el_administrador_exporta_reportes', async () => {
    await pool.execute('DELETE FROM auditoria');
    await expectForbidden(`/api/reports/financial/export?${PERIODO}&formato=pdf`);
    await expectForbidden(`/api/reports/access/export?${PERIODO}&formato=csv`);
    const [filas] = await pool.execute('SELECT COUNT(*) AS total FROM auditoria');
    assert.equal(Number(filas[0].total), 0, 'un intento sin permiso no deja auditoría');
  });
});
