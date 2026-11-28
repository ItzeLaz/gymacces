import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { closePool } from './helpers/db.js';

// CORS por variable de entorno (feature 007, historia 1, criterios 4 y 5)

describe('origen permitido', () => {
  after(closePool);

  it('acepta_el_origen_configurado', async () => {
    const response = await request(app).get('/api/health').set('Origin', env.corsOrigin);
    assert.equal(response.headers['access-control-allow-origin'], env.corsOrigin);
  });

  it('no_autoriza_un_origen_ajeno', async () => {
    const response = await request(app).get('/api/health').set('Origin', 'https://atacante.example');
    assert.notEqual(
      response.headers['access-control-allow-origin'],
      'https://atacante.example',
      'el navegador debe bloquear la respuesta para otro origen',
    );
  });

  it('la_solicitud_previa_solo_autoriza_el_origen_configurado', async () => {
    const propia = await request(app)
      .options('/api/auth/login')
      .set('Origin', env.corsOrigin)
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(propia.headers['access-control-allow-origin'], env.corsOrigin);

    const ajena = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://atacante.example')
      .set('Access-Control-Request-Method', 'POST');
    assert.notEqual(ajena.headers['access-control-allow-origin'], 'https://atacante.example');
  });
});
