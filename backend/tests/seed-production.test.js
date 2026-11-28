import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../../database/seeds/001_admin_inicial.js';

// La semilla aplica la regla de producción con NODE_ENV=production (feature 007, historia 2)

// Conexión falsa: la validación ocurre antes de cualquier consulta
const sinConsultas = {
  execute: async () => {
    throw new Error('no debe consultar la base');
  },
};

describe('semilla del administrador', () => {
  it('en_produccion_la_semilla_rechaza_Admin1234', async () => {
    const entorno = { ADMIN_CORREO: 'admin@gimnasio.mx', ADMIN_PASSWORD: 'Admin1234' };
    await assert.rejects(seed(sinConsultas, { production: true, env: entorno }), /no se permite en producción/);
  });

  it('en_produccion_la_semilla_exige_la_regla_fuerte', async () => {
    const entorno = { ADMIN_CORREO: 'admin@gimnasio.mx', ADMIN_PASSWORD: 'gimnasio2026sinmayuscula' };
    await assert.rejects(seed(sinConsultas, { production: true, env: entorno }), /mayúscula, una minúscula/);
  });

  it('fuera_de_produccion_la_regla_del_sprint_1_no_cambia', async () => {
    const entorno = { ADMIN_CORREO: 'admin@gimnasio.mx', ADMIN_PASSWORD: 'Admin1234' };
    await assert.rejects(seed(sinConsultas, { production: false, env: entorno }), /no debe consultar la base/);
  });
});
