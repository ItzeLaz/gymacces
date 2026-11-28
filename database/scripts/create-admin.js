import path from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import { loadEnvFile } from './lib/envFile.js';
import { checkProductionPassword } from './lib/passwordPolicy.js';

// Crea el administrador de producción desde la computadora de la autora (feature 007, historia 2,
// research R-09). La contraseña se pide oculta y nunca se lee de argumentos, variables ni archivos.

const MAX_ATTEMPTS = 3;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Flujo inyectable para las pruebas: no depende de una terminal real ni de process.exit.
// Devuelve { created, exitCode }.
export async function createAdmin({ connection, databaseLabel, databaseName, ask, askHidden, output }) {
  output(`Base de destino: ${databaseLabel}`);
  const confirmacion = await ask('Escribe el nombre de la base para confirmar: ');
  if (confirmacion !== databaseName) {
    output('Operación cancelada.');
    return { created: false, exitCode: 1 };
  }

  const [admins] = await connection.execute("SELECT id_usuario FROM usuarios WHERE rol = 'administrador' LIMIT 1");
  if (admins.length > 0) {
    output('Ya existe un administrador; no se creó otro.');
    return { created: false, exitCode: 0 };
  }

  const nombre = (await ask('Nombre: ')).trim();
  const correo = (await ask('Correo: ')).trim().toLowerCase();
  if (!nombre || nombre.length > 100) {
    output('El nombre es obligatorio y no debe superar 100 caracteres.');
    return { created: false, exitCode: 1 };
  }
  if (correo.length > 120 || !EMAIL_PATTERN.test(correo)) {
    output('El correo no tiene un formato válido.');
    return { created: false, exitCode: 1 };
  }

  let password = null;
  for (let intento = 1; intento <= MAX_ATTEMPTS && password === null; intento += 1) {
    const primera = await askHidden('Contraseña: ');
    const segunda = await askHidden('Repite la contraseña: ');
    if (primera !== segunda) {
      output('Las contraseñas no coinciden.');
      continue;
    }
    const problema = checkProductionPassword(primera);
    if (problema) {
      output(problema);
      continue;
    }
    password = primera;
  }
  if (password === null) {
    output(`Se agotaron los ${MAX_ATTEMPTS} intentos. No se creó el administrador.`);
    return { created: false, exitCode: 1 };
  }

  const hash = await bcrypt.hash(password, 10);
  await connection.execute(
    "INSERT INTO usuarios (nombre, correo, password, rol) VALUES (?, ?, ?, 'administrador')",
    [nombre, correo, hash],
  );
  output(`Administrador de producción creado: ${correo}`);
  return { created: true, exitCode: 0 };
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const file = argValue('--env');
  if (!file) {
    console.error('Indica el archivo de conexión de producción con --env, por ejemplo --env .env.production.');
    return 1;
  }

  // Antes de importar connection.js, para que database/.env no complete la conexión
  const { warnings } = loadEnvFile(file);
  for (const warning of warnings) console.warn(warning);

  const { ask, askHidden } = await import('./lib/prompt.js');
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    console.error('Esta terminal no permite ocultar la contraseña. Ejecuta el comando en PowerShell o CMD.');
    return 1;
  }

  const { createConnection } = await import('./connection.js');
  const connection = await createConnection({ database: process.env.DB_NAME });
  try {
    const { exitCode } = await createAdmin({
      connection,
      databaseLabel: `${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`,
      databaseName: process.env.DB_NAME,
      ask: (pregunta) => ask(pregunta),
      askHidden: (pregunta) => askHidden(pregunta),
      output: (linea) => console.log(linea),
    });
    return exitCode;
  } finally {
    await connection.end();
  }
}

// Se compara la ruta aquí porque connection.js (donde vive isMainModule) se importa después de
// cargar el archivo de producción
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(`No se pudo crear el administrador: ${error.message}`);
      process.exitCode = 1;
    });
}
