import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

// Mide en el servidor cuánto tarda la identificación facial (feature 007, SC-005, research R-11).
// Se ejecuta con `railway ssh` dentro del contenedor: npm run measure:access --prefix backend.
// No registra accesos ni auditoría y no imprime descriptores ni datos de clientes.

const DESCRIPTOR_LENGTH = 1024;

// Mediana y percentil 95 por el método del rango más cercano: el valor en la posición
// ceil(0.95 · n) de la lista ordenada
export function summarize(durations) {
  const sorted = [...durations].sort((a, b) => a - b);
  const n = sorted.length;
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const p95 = sorted[Math.ceil(0.95 * n) - 1];
  return { median, p95 };
}

// Descriptor sintético: la identificación recorre todos los rostros activos, así que el tiempo no
// depende de que coincida con alguno
function randomDescriptor() {
  return Array.from({ length: DESCRIPTOR_LENGTH }, () => Math.random() * 2 - 1);
}

export async function measureIdentification({ identify, faceCount, attempts = 200, makeDescriptor = randomDescriptor }) {
  if (!faceCount) throw new Error('No hay rostros activos para medir.');
  const durations = [];
  for (let i = 0; i < attempts; i += 1) {
    const descriptor = makeDescriptor();
    const start = performance.now();
    await identify(descriptor);
    durations.push(performance.now() - start);
  }
  return { durations, ...summarize(durations) };
}

async function main() {
  const { pool } = await import('../src/config/db.js');
  const { identify, warmFaceCache } = await import('../src/services/faces.service.js');
  try {
    await warmFaceCache();
    const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM rostros WHERE estado = 'activo'");
    const faceCount = Number(total);
    const attempts = 200;
    const { median, p95 } = await measureIdentification({ identify, faceCount, attempts });
    console.log(
      `Rostros en caché: ${faceCount}. Intentos: ${attempts}. Mediana: ${median.toFixed(1)} ms. Percentil 95: ${p95.toFixed(1)} ms.`,
    );
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().then((code) => {
    process.exitCode = code;
  });
}
