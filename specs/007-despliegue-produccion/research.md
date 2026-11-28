# Investigación (Fase 0): Despliegue en producción y cierre del proyecto

**Feature**: `007-despliegue-produccion` | **Fecha**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

Cada decisión indica qué se eligió, por qué y qué otras opciones se evaluaron. Los datos de precios y
límites de los proveedores se deben confirmar al crear las cuentas, porque cambian con el tiempo.

---

## R-01. Proveedores y costo cero

**Decisión**: frontend en **Vercel Hobby** y backend + MySQL en **Railway**, en el mismo proyecto de
Railway, con dos servicios: `backend` y `MySQL` (plantilla oficial de MySQL). No se compra dominio:
el HTTPS lo dan `*.vercel.app` y `*.up.railway.app`.

**Por qué**:

- Ninguno de los dos pide tarjeta para empezar.
- La prueba de 30 días de Railway cubre toda la ventana del curso si se crea la cuenta ahora: entrega
  el 30 de noviembre y exposición alrededor del 8 de diciembre.
- Vercel compila el frontend en cada push a `main` y sirve los modelos faciales desde el mismo
  sitio.

**Restricciones para mantener costo cero** (requisito de la usuaria):

- No usar ninguna función de pago: réplicas, regiones adicionales, volúmenes extra, dominios propios
  de pago ni Vercel Pro.
- **Una sola réplica** del backend (caché de rostros, feature 005).
- No activar el modo de suspensión por inactividad del backend ("serverless"): ahorra crédito, pero
  vacía la caché de rostros y alarga el primer acceso. Con la prueba no hace falta.
- La conexión pública de MySQL (TCP proxy) consume tráfico de salida. Se usa solo para crear el
  administrador, los respaldos y la prueba de compatibilidad (R-06).

**Riesgo aceptado**: al terminar la prueba, el plan gratuito de Railway da poco crédito mensual y el
servicio puede suspenderse. Se documenta en el README y en la auditoría. El costo registrado en
Notion es $0.

**Alternativas**:

- **Render**: su base gratuita es PostgreSQL y caduca; el proyecto usa MySQL (constitución, I).
- **VPS**: requiere tarjeta o pago.
- **Frontend también en Railway**: consume crédito; Vercel Hobby es gratis.

---

## R-02. Construcción del backend en Railway (monorepo)

**Decisión**: el servicio `backend` usa la **raíz del repositorio** y una configuración como código
en `railway.json`:

| Campo | Valor |
|---|---|
| Constructor | Railpack (el predeterminado de Railway, gratis) |
| `buildCommand` | `npm ci --prefix database && npm ci --prefix backend` |
| `preDeployCommand` | `npm run db:migrate --prefix database` |
| `startCommand` | `npm start --prefix backend` |
| `healthcheckPath` | `/api/health` (ya existe) |
| `numReplicas` | `1` |
| `restartPolicyType` | `ON_FAILURE` |

Railpack necesita un `package.json` en la raíz para detectar Node. Se agrega uno **mínimo, sin
dependencias**, con `"private": true`, `"type": "module"` y `"engines": { "node": "24.x" }` (la
versión local es Node 24). Se acompaña de su `package-lock.json`, también trivial.

**Por qué**:

- El comando previo al despliegue (aclaración 3) necesita los scripts de `database/` dentro de la
  misma imagen que el backend. Con la raíz `backend/`, `database/` no estaría en la imagen.
- Railway no pasa el tráfico a la versión nueva si el comando previo termina con error, así que
  una migración fallida deja en servicio la versión anterior (historia 4, criterio 3).
  `migrate.js` ya termina con `process.exitCode = 1` cuando falla.

**Alternativas**:

- **Dockerfile propio**: más control, pero agrega una herramienta nueva que hay que mantener.
- **Dos servicios**, uno para migrar y otro para el backend: sin orden garantizado y con más crédito
  consumido.
- **Migrar al arrancar el backend**: si la migración falla, el backend queda caído en lugar de
  conservar la versión anterior.

---

## R-03. Variables de Railway y red privada

**Decisión**: el servicio `backend` toma las credenciales del servicio `MySQL` con variables de
referencia, por la red privada:

```text
DB_HOST=${{MySQL.MYSQLHOST}}        DB_PORT=${{MySQL.MYSQLPORT}}
DB_USER=${{MySQL.MYSQLUSER}}        DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
DB_NAME=${{MySQL.MYSQLDATABASE}}
```

Las demás se escriben a mano en el panel de Railway: `NODE_ENV=production`, `JWT_SECRET` y
`FACE_DATA_KEY` nuevos (distintos de los de desarrollo), `CORS_ORIGIN`, `PRIVACY_CONTROLLER_NAME`,
`PRIVACY_CONTROLLER_ADDRESS`, `APP_TIMEZONE` y `TZ` (R-05). `PORT` lo pone Railway, y `env.js` ya lo
lee.

**Por qué**:

- La red privada no consume tráfico de salida y no expone MySQL.
- Las referencias se actualizan solas si Railway rota la contraseña.
- `database/scripts/connection.js` lee las mismas variables `DB_*`, así que el comando previo al
  despliegue no necesita configuración propia.

**Usuario de MySQL**: se usa el usuario que crea la plantilla de Railway. La instancia es exclusiva
de GymAccess y su contraseña es aleatoria. Crear un usuario propio con menos permisos queda como
deuda técnica: las migraciones necesitan permisos de DDL y el plazo es corto. Se registra en la
auditoría como riesgo aceptado.

---

## R-04. Frontend en Vercel

**Decisión**: proyecto de Vercel con **Root Directory `frontend`** y el preset de Vite:
`npm ci` (que ejecuta el `postinstall` que copia los modelos faciales), luego `npm run build` y
salida `dist`. Se agrega `frontend/vercel.json`:

```json
{
  "rewrites": [{ "source": "/((?!models/).*)", "destination": "/index.html" }]
}
```

Variables de compilación en Vercel, solo para el entorno Production:

- `VITE_API_URL=https://<backend>.up.railway.app/api`
- `VITE_FACE_MODELS_URL=/models`

**Por qué**:

- Vercel sirve primero los archivos que existen (`/assets/...`, `/models/...`) y solo después aplica
  la reescritura. Las rutas de React (`/clients/5`, `/privacy`) devuelven `index.html` y no un 404.
- Se excluye `/models/` para que un modelo que falte dé un 404 real. Si devolviera `index.html`,
  la carga facial fallaría con un error confuso.
- Las URLs de vista previa de Vercel no se agregan a CORS (caso límite del spec). Se desactiva la
  compilación de vistas previas para no gastar minutos ni confundir.

**Alternativas**:

- **`HashRouter`**: cambia todas las URLs y los enlaces ya documentados.
- **`404.html` con redirección**: no funciona bien con rutas profundas.

---

## R-05. Zona horaria del servidor

**Hallazgo**: los servidores de Railway corren en UTC. La aplicación calcula "hoy" con `APP_TIMEZONE`
(`utils/dates.js`), pero:

- Siete sentencias usan `NOW()`, y las columnas tienen `DEFAULT CURRENT_TIMESTAMP`.
- `dashboard.model.js` agrupa con `DATE_FORMAT(fecha_hora, '%Y-%m-%d')`.
- `toDateString` convierte un `DATE` con la hora local de Node.

En UTC, un acceso a las 19:00 de Ciudad de México quedaría en el día siguiente, y los filtros por
fecha de los reportes se correrían 6 horas. En XAMPP no pasa porque el servidor está en hora local.

**Decisión**:

1. En Railway, `TZ=America/Mexico_City` en el servicio `backend`, para que Node y `mysql2` usen la
   hora del gimnasio.
2. En `backend/src/config/db.js`, cada conexión nueva del pool ejecuta
   `SET time_zone = '<desfase>'`. El desfase se calcula con `APP_TIMEZONE` al crear la conexión
   (por ejemplo `-06:00`; México no tiene horario de verano desde 2022). Así `NOW()` y
   `CURRENT_TIMESTAMP` dan hora local en cualquier servidor.
3. Se usa el desfase numérico, no el nombre de la zona: la imagen de MySQL de Railway puede no tener
   cargadas las tablas de zonas horarias, y `SET time_zone = 'America/Mexico_City'` fallaría.
4. El comando previo al despliegue (`migrate.js`) no necesita esto: las migraciones no insertan
   fechas que dependan de la hora, salvo `aplicada_en`, que es informativo.

Una función pura `offsetFor(timezone, date)` se prueba con unidades.

**Alternativa**: guardar todo en UTC y convertir en cada consulta. Cambia muchos modelos y pruebas a
dos días de la entrega.

---

## R-06. Compatibilidad con MySQL 8+

**Hallazgo**: el sistema se probó solo en MariaDB 10.4. Diferencias relevantes en MySQL 8+:

| Diferencia | Efecto | Estado |
|---|---|---|
| `ONLY_FULL_GROUP_BY` activo por omisión | Un `GROUP BY` con columnas no agregadas falla. Hay `GROUP BY` en `dashboard`, `debt`, `membership`, `report` y `reservation` | Revisar con la prueba de compatibilidad |
| Intercalación por omisión `utf8mb4_0900_ai_ci` | Las 12 tablas declaran `COLLATE=utf8mb4_unicode_ci` y `migrate.js` crea la base con esa intercalación. La base `railway` ya existe con `0900_ai_ci`, pero no afecta a tablas con intercalación explícita | Sin cambio |
| `caching_sha2_password` | `mysql2` lo soporta | Sin cambio |
| Columnas generadas `AS (IF(...)) STORED` | Misma sintaxis | Sin cambio |
| `STRICT_TRANS_TABLES` ya activo | La concatenación de `db.js` queda duplicada, pero es inofensiva | Sin cambio |

**Decisión**: una **prueba de compatibilidad, una sola vez**:

- Se ejecuta la suite del backend desde la computadora de la desarrolladora contra una base
  `gym_access_test` creada en el mismo servidor MySQL de Railway (conexión pública). Es gratis
  dentro del crédito de la prueba.
- Se excluye `access-performance.test.js`, porque la red local–Railway invalida la medición. SC-005
  se mide en el servidor (R-11).
- El guardián de `resetTestDatabase` (solo con `NODE_ENV=test`) y `DB_NAME_TEST=gym_access_test`
  explícito impiden tocar la base `railway`.
- Si una consulta falla por `ONLY_FULL_GROUP_BY`, se corrige la consulta, no el `sql_mode`. Una
  consulta corregida sigue siendo válida en MariaDB.

**Alternativas**:

- **MariaDB en Railway** (plantilla comunitaria): evitaría las diferencias, pero la usuaria eligió
  MySQL, la plantilla oficial.
- **Desactivar `ONLY_FULL_GROUP_BY`**: oculta consultas ambiguas.

---

## R-07. Respaldo en Node con `mysql2` (sin `mysqldump`)

**Decisión** (indicación de la usuaria): `database/scripts/backup.js` (`npm run db:backup`) genera el
volcado con `mysql2`, sin herramientas externas. El `mysqldump` de XAMPP es de MariaDB 10.4 y no es
confiable contra MySQL 8+.

- **Conexión**: `--env <archivo>` carga solo ese archivo (R-09). Sin `--env`, usa `database/.env`.
  Se conecta con `dateStrings: true`, para que `DATE` y `DATETIME` se copien como texto sin
  convertir zonas, y con `charset: 'utf8mb4'`.
- **Contenido**, en el orden de `SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'`, incluida
  `schema_migrations`:
  1. Encabezado: versión del formato, base de origen, versión del servidor y fecha. Nunca incluye el
     host ni la contraseña.
  2. `SET NAMES utf8mb4` y `SET FOREIGN_KEY_CHECKS = 0`.
  3. Por tabla, `DROP TABLE IF EXISTS` y la salida de `SHOW CREATE TABLE`.
  4. Por tabla, `INSERT` en lotes de 500 filas, **excluyendo las columnas generadas**. Se detectan
     en `information_schema.COLUMNS` con `GENERATION_EXPRESSION` no vacía o `EXTRA` con
     `GENERATED`; las tablas `rostros`, `reservas` y `consentimientos` las tienen. Los valores se
     escapan con `connection.escape`; los `Buffer` del descriptor cifrado salen como `X'..'`.
  5. Al final, un comentario con el número de filas por tabla, que la restauración usa para
     comprobar.
- **Formato**: cada sentencia termina en `;` seguido de una línea marcadora `-- @gymaccess-fin`,
  para separarlas sin analizar el SQL. El archivo se comprime con `zlib` (gzip, incluido en Node).
- **Nombre**: `<base>_<AAAAMMDD-HHMMSS>.sql.gz`.
- **Destino**: `--out <carpeta>` o, si no se indica, `~/gymaccess-respaldos`
  (`os.homedir()`). Se crea si no existe.
- **Protección del repositorio**:
  - Se resuelve la ruta real de la carpeta, o de su primer ancestro existente.
  - Si `path.relative(raízDelRepo, destino)` no empieza con `..`, se niega a escribir.
- **Escritura segura**: primero se escribe `<nombre>.parcial` y se renombra al terminar. Si hay un
  error, se borra el parcial y no queda un archivo vacío ni a medias (caso límite del spec).

**Alternativas**:

- `mysqldump` de MySQL 8 instalado aparte: otra instalación en la computadora.
- La función de respaldos de Railway: depende del plan y no deja un archivo restaurable en local.

---

## R-08. Restauración en MariaDB local

**Decisión**: `database/scripts/restore.js` (`npm run db:restore -- --file <respaldo> --target
<base> [--replace]`):

1. Exige `--file` y `--target`. Rechaza un `--target` igual a `DB_NAME` o a `DB_NAME_TEST` de la
   configuración local, o a `<DB_NAME>_test` si no hay `DB_NAME_TEST`.
2. Valida el nombre de la base con `^[A-Za-z0-9_]{1,64}$`, porque va entre comillas invertidas en
   `CREATE DATABASE`.
3. Crea la base con `utf8mb4` y `utf8mb4_unicode_ci` si no existe. Si existe y tiene tablas, se
   niega salvo con `--replace`.
4. **Convierte intercalaciones**: reemplaza `utf8mb4_0900_[a-z_]+` por `utf8mb4_unicode_ci` en cada
   sentencia (indicación de la usuaria). También quita las cláusulas que MariaDB 10.4 no acepta, si
   aparecieran (`/*!80016 DEFAULT ENCRYPTION='N' */`).
5. Ejecuta las sentencias una por una, separadas por la línea marcadora, dentro de
   `SET FOREIGN_KEY_CHECKS = 0`. Si una falla, se detiene e informa el número de sentencia y la
   tabla, sin mostrar los datos.
6. **Verifica**:
   - Compara el número de filas por tabla con el comentario final del respaldo.
   - Reutiliza la lógica de `check-encoding.js` sobre la base restaurada para comprobar tildes y
     eñes.
   - Muestra las tablas restauradas.

**Por qué**: el flujo demostrable pide restaurar en un entorno de prueba (aclaración 2: base local
`gym_access_restore`). Las conversiones las pidió la usuaria.

---

## R-09. Archivo de conexión de producción y creación del administrador

**Decisión** (indicación de la usuaria): `database/scripts/create-admin.js`
(`npm run db:create-admin -- --env .env.production`), ejecutado desde la computadora de la
desarrolladora contra la **conexión pública** de MySQL de Railway.

- **Archivo**: `database/.env.production`, ya ignorado por la regla `.env.*` de `.gitignore`. La
  regla se comprueba con `git check-ignore` en el quickstart.
- **Carga aislada** (helper `scripts/lib/envFile.js`):
  - Lee el archivo con `dotenv.parse`.
  - Exige `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME` no vacíos.
  - Los copia a `process.env` y fija `NODE_ENV=production`.
  - Después importa `connection.js` de forma dinámica. Así el `dotenv.config` de `database/.env`
    (desarrollo) no rellena nada que falte (caso límite del spec).
- **Datos**:
  - Pide nombre y correo con `readline`.
  - Pide la contraseña dos veces con un prompt oculto (`scripts/lib/prompt.js`): `setRawMode(true)`,
    sin eco, con soporte de retroceso y Ctrl+C.
  - Si `process.stdin.isTTY` es falso o no hay `setRawMode` (Git Bash/mintty), se niega y pide
    PowerShell o CMD.
  - Nunca lee `ADMIN_PASSWORD` ni acepta la contraseña por argumento.
- **Confirmación**: muestra `host:puerto/base` (sin usuario ni contraseña) y pide escribir el nombre
  de la base para continuar.
- **Política de contraseña** (`scripts/lib/passwordPolicy.js`, función pura `checkProductionPassword`):
  - Al menos 12 caracteres y como máximo 72 bytes en UTF-8: bcrypt ignora a partir del byte 73,
    y una tilde ocupa 2 bytes.
  - Al menos una mayúscula, una minúscula y un número.
  - Distinta de `admin1234` sin distinguir mayúsculas.
  - Mensajes en español.
- **Inserción**:
  - Si ya existe un administrador, informa que no creó otro (historia 2, criterio 5).
  - Si no, guarda el hash con bcrypt de costo 10, como la semilla.
  - La salida solo muestra el correo creado.
- **Pruebas**: `createAdmin({ connection, ask, askHidden })` recibe las funciones de entrada y la
  conexión. Las pruebas pasan respuestas fijas y usan `gym_access_test`, sin terminal real (mismo
  patrón de dependencias inyectables de la feature 006).
- **Semilla existente** (`001_admin_inicial.js`): con `NODE_ENV=production` aplica la misma política
  de producción, para que `db:seed` tampoco acepte `Admin1234`.

**Alternativas**:

- `railway run` o `railway ssh`: requieren la CLI de Railway y una terminal remota.
- `ADMIN_PASSWORD` en el panel: deja la contraseña guardada en el proveedor.

---

## R-10. Configuración de producción del backend

**Decisión**: se amplía `backend/src/config/env.js` **solo cuando `NODE_ENV === 'production'`**:

- **Obligatorias además** (vacías cuentan como faltantes): `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME`
  y `PRIVACY_CONTROLLER_ADDRESS`. Usan el mismo mensaje de "Faltan variables de entorno
  obligatorias: ...", sin valores.
- **`CORS_ORIGIN`**:
  - Se quita la barra final.
  - Se rechaza si no empieza con `https://`, si su host es `localhost`, `127.0.0.1` o `::1`, o si
    no es una URL válida, con "CORS_ORIGIN debe ser la URL HTTPS del frontend desplegado".
  - El origen normalizado se pasa a `cors()`.
- Se expone `env.isProduction`.

**Contraseña de desarrollo en el backend**:

- Una función pura `isForbiddenProductionPassword(password)` en `backend/src/utils/passwords.js`
  compara con `admin1234` sin distinguir mayúsculas.
- **Inicio de sesión**: `login(correo, password, { production = env.isProduction })` hace siempre el
  `bcrypt.compare`, para no cambiar el tiempo de respuesta. Si es producción y la contraseña está
  prohibida, responde las mismas credenciales inválidas.
- **Usuarios**: el alta y la modificación (`users.validator.js`) agregan un `custom` que, en
  producción, responde "Esa contraseña no está permitida en producción." con `VALIDATION_ERROR`.
- **Pruebas**:
  - El arranque se prueba con `spawnSync` y `NODE_ENV=production`, como `env.test.js`.
  - El inicio de sesión, con el parámetro inyectado.
  - El validador, con una fábrica `passwordRules({ production })` probada con unidades.

**Por qué**: lo que ya hizo la feature 005 no se toca. Fuera de producción, el arranque y las pruebas
siguen igual (FR-004).

---

## R-11. Medición del percentil 95 en el sistema desplegado

**Decisión**: `backend/scripts/measure-access.js` (`npm run measure:access --prefix backend`) se
ejecuta **dentro del contenedor de Railway** con `railway ssh` (CLI de Railway, sin costo extra).

- Carga la caché de rostros de producción (igual que `warmFaceCache`).
- Ejecuta 200 identificaciones contra la función `identify` con descriptores sintéticos de
  `FACE_DESCRIPTOR_LENGTH` (1 024) valores. La identificación recorre todos los rostros activos,
  así que el tiempo no depende de que el descriptor coincida. No hace falta leer descriptores
  reales ni tocar `faces.service.js`.
- Muestra el número de rostros, la mediana y el percentil 95 en milisegundos.
- Mide la operación del servidor, sin red (SC-005).
- **No crea accesos ni auditoría**: llama a la identificación, no al endpoint de acceso. No
  imprime descriptores ni datos de clientes, solo tiempos y conteos.

Si `railway ssh` no está disponible en la cuenta, el respaldo es la prueba existente
`access-performance.test.js` (1 000 rostros sintéticos) en local, con la misma versión de Node. La
matriz registra cuál de los dos métodos se usó y no presenta la medición local como si fuera del
servidor.

**Alternativa**: medir desde el navegador. Incluye la red y la detección facial del cliente, que no
forman parte del criterio.

---

## R-12. Documentos de cierre

**Decisión**: en `docs/`, junto a los insumos de sprint:

- `docs/matriz-pruebas.md`: plantilla de la historia 5.
- `docs/auditoria-produccion.md`: hallazgos, deuda técnica y dictamen de la historia 6.
- `docs/paquete-entrega.md`: lista del paquete, sin credenciales.

Las búsquedas de la auditoría son reproducibles y se anotan con su comando:

- `require(` y `module.exports` en `backend/` y `database/`.
- Plantillas `${...}` dentro de SQL.
- Secretos con `git grep`.
- Respaldos con `git ls-files '*.sql.gz'`.

La matriz se copia a la bitácora de calidad de Notion y se enlaza desde Jira; eso queda fuera del
código.

---

## R-13. Dependencias

**Decisión**: **no se agregan dependencias.**

| Uso | Se resuelve con |
|---|---|
| Respaldo y restauración | `mysql2` (existente) y `zlib` (incluido en Node) |
| Prompt oculto | `readline` y `process.stdin.setRawMode` (incluidos en Node) |
| Archivo `.env` aislado | `dotenv.parse` (existente) |
| Hash de la contraseña | `bcrypt` (existente en `database/`) |
| Configuración de Vercel y Railway | archivos JSON, sin paquetes |

El `package.json` de la raíz no tiene dependencias.
