import bcrypt from 'bcrypt';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/config/db.js';
import { clearFaceCache } from '../../src/services/faces.service.js';
import { CURRENT_VERSION_SQL } from '../../src/models/privacyNotice.model.js';
import { STAFF_ROLES } from '../../src/utils/roles.js';
import { resetDatabase } from '../../../database/scripts/reset.js';

let counter = 0;
const unique = () => `${Date.now().toString(36)}${(counter += 1)}`;

// Borra y recrea la base de pruebas con las mismas migraciones del proyecto
export async function resetTestDatabase() {
  if (!env.isTest) throw new Error('Las pruebas solo pueden usar la base de pruebas.');
  await resetDatabase(env.db.name, { silent: true });
  // Ninguna prueba debe ver rostros en memoria de otra (feature 005, research R-02)
  clearFaceCache();
}

export async function createClient(datos = {}) {
  const cliente = {
    nombre: 'Cliente',
    apellido: `Prueba${unique()}`,
    correo: `cliente.${unique()}@prueba.com`,
    telefono: '5512345678',
    direccion: null,
    estado: 'activo',
    ...datos,
  };
  const [result] = await pool.execute(
    'INSERT INTO clientes (nombre, apellido, correo, telefono, direccion, estado) VALUES (?, ?, ?, ?, ?, ?)',
    [cliente.nombre, cliente.apellido, cliente.correo, cliente.telefono, cliente.direccion, cliente.estado],
  );
  return { ...cliente, id_cliente: result.insertId };
}

export async function createUser(datos = {}) {
  const usuario = {
    nombre: 'Usuario de prueba',
    correo: `usuario.${unique()}@prueba.com`,
    password: 'Prueba2026',
    rol: 'recepcionista',
    estado: 'activo',
    id_cliente: null,
    ...datos,
  };
  const { aceptaAviso = true, ...campos } = usuario;
  const hash = await bcrypt.hash(campos.password, 4);
  const [result] = await pool.execute(
    'INSERT INTO usuarios (nombre, correo, password, rol, estado, id_cliente) VALUES (?, ?, ?, ?, ?, ?)',
    [campos.nombre, campos.correo, hash, campos.rol, campos.estado, campos.id_cliente],
  );
  // El personal acepta el aviso vigente por omisión para que el bloqueo de la feature 006 no
  // afecte a las demás pruebas (research R-05); { aceptaAviso: false } lo desactiva
  if (aceptaAviso && STAFF_ROLES.includes(campos.rol)) {
    await pool.execute(
      `INSERT INTO consentimientos (id_usuario, tipo, version, registrado_por)
       VALUES (?, 'datos_personales', ${CURRENT_VERSION_SQL}, ?)`,
      [result.insertId, result.insertId],
    );
  }
  return { ...campos, id_usuario: result.insertId };
}

// Usuario que registra los consentimientos directos de las pruebas
async function anyUserId() {
  const [rows] = await pool.execute('SELECT id_usuario FROM usuarios ORDER BY id_usuario LIMIT 1');
  if (rows[0]) return rows[0].id_usuario;
  return (await createUser({ rol: 'administrador' })).id_usuario;
}

// No hace nada si el cliente no existe o ya tiene uno vigente de ese tipo, para poder llamarla
// antes de cualquier registro facial de las pruebas (incluso las que esperan 404)
async function grantConsent(idCliente, tipo, { version } = {}) {
  const registra = await anyUserId();
  await pool.execute(
    `INSERT INTO consentimientos (id_cliente, tipo, version, registrado_por)
     SELECT c.id_cliente, ?, ${version ? '?' : CURRENT_VERSION_SQL}, ? FROM clientes c
     WHERE c.id_cliente = ?
       AND NOT EXISTS (SELECT 1 FROM consentimientos k WHERE k.id_cliente_vigente = c.id_cliente AND k.tipo = ?)`,
    version ? [tipo, version, registra, idCliente, tipo] : [tipo, registra, idCliente, tipo],
  );
}

// Inserción directa de consentimientos vigentes (por omisión, de la versión vigente)
export const grantPersonalConsent = (idCliente, opciones) => grantConsent(idCliente, 'datos_personales', opciones);
export const grantBiometricConsent = (idCliente, opciones) => grantConsent(idCliente, 'datos_biometricos', opciones);

// Los dos consentimientos que exige el registro facial desde la feature 006
export async function grantFaceConsents(idCliente) {
  await grantPersonalConsent(idCliente);
  await grantBiometricConsent(idCliente);
}

// Publica una versión del aviso para probar el cambio de versión. Por omisión queda vigente desde
// un segundo antes de ahora, siempre después de la 1.0. Devuelve unpublish(), que la borra junto
// con los consentimientos que la usan y vuelve a dejar vigentes los que esa versión reemplazó; las
// pruebas la llaman en afterEach (N1).
export async function publishNoticeVersion(version, vigenteDesde = null) {
  const [vigentes] = await pool.execute("SELECT id_consentimiento FROM consentimientos WHERE estado = 'vigente'");
  const ids = vigentes.map((fila) => fila.id_consentimiento);
  await pool.execute(
    `INSERT INTO avisos_privacidad (version, vigente_desde, texto)
     VALUES (?, ${vigenteDesde ? '?' : 'DATE_SUB(NOW(), INTERVAL 1 SECOND)'}, ?)`,
    vigenteDesde ? [version, vigenteDesde, `## Aviso ${version}`] : [version, `## Aviso ${version}`],
  );
  return async function unpublish() {
    await pool.execute('DELETE FROM consentimientos WHERE version = ?', [version]);
    await pool.execute('DELETE FROM avisos_privacidad WHERE version = ?', [version]);
    if (ids.length > 0) {
      await pool.query(
        "UPDATE consentimientos SET estado = 'vigente', reemplazado_en = NULL WHERE estado = 'reemplazado' AND id_consentimiento IN (?)",
        [ids],
      );
    }
  };
}

// Crea un usuario con rol cliente vinculado a un cliente nuevo
export async function createClientUser(datosCliente = {}, datosUsuario = {}) {
  const cliente = await createClient(datosCliente);
  const usuario = await createUser({
    rol: 'cliente',
    id_cliente: cliente.id_cliente,
    correo: cliente.correo,
    ...datosUsuario,
  });
  return { cliente, usuario };
}

export async function closePool() {
  await pool.end();
}
