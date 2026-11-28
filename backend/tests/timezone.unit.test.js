import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { offsetFor } from '../src/utils/timezone.js';
import { env } from '../src/config/env.js';
import { pool } from '../src/config/db.js';
import { closePool } from './helpers/db.js';

// Hora del gimnasio en las conexiones a MySQL (feature 007, FR-021, research R-05)

describe('desfase horario', () => {
  it('calcula_el_desfase_de_la_zona_del_gimnasio', () => {
    assert.equal(offsetFor('America/Mexico_City', new Date('2026-11-28T12:00:00Z')), '-06:00');
  });

  it('calcula_utc_y_desfases_con_media_hora', () => {
    assert.equal(offsetFor('UTC', new Date('2026-11-28T12:00:00Z')), '+00:00');
    assert.equal(offsetFor('Asia/Kolkata', new Date('2026-11-28T12:00:00Z')), '+05:30');
  });

  it('respeta_el_horario_de_verano', () => {
    assert.equal(offsetFor('America/New_York', new Date('2026-07-15T12:00:00Z')), '-04:00');
  });
});

describe('zona horaria de las conexiones', () => {
  after(closePool);

  it('cada_conexion_del_pool_usa_la_hora_del_gimnasio', async () => {
    const [[fila]] = await pool.query('SELECT @@session.time_zone AS zona');
    assert.equal(fila.zona, offsetFor(env.timezone), 'la sesión debe usar el desfase del gimnasio');
  });
});
