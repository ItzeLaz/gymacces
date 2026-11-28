import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Recarga de rutas de React en Vercel (feature 007, historia 3, FR-008, research R-04)

const config = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));

// Vercel compara el source con la ruta completa
function destino(ruta) {
  const regla = config.rewrites.find(({ source }) => new RegExp(`^${source}$`).test(ruta));
  return regla?.destination ?? null;
}

describe('configuración de Vercel', () => {
  it('las_rutas_de_react_sirven_index_html_al_recargar', () => {
    for (const ruta of ['/', '/login', '/clients/5', '/privacy', '/privacy/accept']) {
      expect(destino(ruta), `la ruta ${ruta} debe ir a index.html`).toBe('/index.html');
    }
  });

  it('los_modelos_faciales_no_se_reescriben', () => {
    expect(destino('/models/faceres.json'), 'un modelo inexistente debe responder 404').toBeNull();
  });
});
