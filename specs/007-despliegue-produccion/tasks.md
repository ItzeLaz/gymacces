---

description: "Lista de tareas de la feature 007: despliegue en producción y cierre del proyecto"
---

# Tareas: Despliegue en producción y cierre del proyecto

**Entrada**: documentos de diseño en `specs/007-despliegue-produccion/`

**Prerrequisitos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/cli.md](./contracts/cli.md),
[contracts/backend-produccion.md](./contracts/backend-produccion.md), [quickstart.md](./quickstart.md)

**Pruebas**: se incluyen porque la constitución (principio II) exige una prueba automática por cada
regla del backend y `npm test` en verde antes de cada commit de implementación.

- Cada tarea de prueba se escribe **antes** de su implementación y se comprueba en rojo.
- Las pruebas de los scripts de `database/` viven en `backend/tests/`, igual que `database.test.js`,
  y usan `gym_access_test`.
- Los nombres de las pruebas y los mensajes de aserción van en español.

**Organización**: por historia de usuario, en el orden de prioridad del spec:

1. US1 (P1): configuración de producción segura.
2. US2 (P1): administrador de producción sin `Admin1234`.
3. US3 (P1): Vercel, Railway y guía.
4. US4 (P2): respaldo y restauración.
5. US5 (P2): matriz de pruebas y medición.
6. US6 (P3): auditoría, deuda técnica y paquete de entrega.

**Tareas manuales**: la Fase 10 reúne lo que solo puede hacer la autora con sus cuentas de Vercel y
Railway (crear servicios, cargar secretos, ejecutar contra producción, grabar el video).
`/speckit-implement` termina las fases 1 a 9 y deja la 10 lista para ella.

**Plazo**: la entrega es el lunes 2026-11-30. Las fases 1 a 5 (P1) son el mínimo para desplegar;
las fases 6 a 8 siguen después.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin dependencias pendientes).
- **[US1]…[US6]**: historia de usuario de `spec.md`.
- **US2-3** = historia 2, criterio de aceptación 3 del spec.
- Cada tarea indica el archivo que toca, **Atiende** (criterio, FR-xxx o R-xx) y **Verificación**.

## Convenciones obligatorias para todas las tareas

- **ES Modules** en `backend/` y `database/`, sin `require` ni `module.exports` (constitución, I).
- **Mensajes** de scripts y errores en español con tildes, sin mostrar contraseñas, llaves ni URLs
  con credenciales (contratos).
- **Dependencias**: no se agregan (R-13). Se usan `zlib`, `readline`, `fs`, `os` y `path` de Node y
  los paquetes existentes.
- **Inyección**: las funciones con entrada interactiva, conexión o modo de producción las reciben
  como parámetros, para probarlas sin terminal ni `NODE_ENV=production`. No se usa `mock.method`
  sobre `import * as` (patrón de la feature 006).
- **Bases**: nunca se ejecuta `db:reset` sobre `gym_access`. Las pruebas de restauración usan
  `gym_access_test_restore` y la borran en `after`.
- **Commits**: uno por grupo de tareas, citando los IDs (tabla al final). `npm test` del backend en
  verde antes de cada uno.

---

## Fase 1: Preparación

**Propósito**: línea base y archivos de soporte del despliegue.

- [X] T001 Registrar la línea base: `cd backend && npm test` y `cd frontend && npm test`. Anotar en
  este archivo, junto a esta tarea, el número de pruebas aprobadas (al cierre de la feature 006
  eran 338 y 132). **Verificación**: ambas suites en verde.
  **Resultado (2026-11-28)**: backend 338 de 338 y frontend 132 de 132 aprobadas.
- [X] T002 [P] Agregar a `.gitignore`, en una sección "Respaldos de la base de datos (nunca se
  suben)", las reglas `*.sql.gz`, `*.sql.gz.parcial` y `respaldos/`. Comprobar con
  `git check-ignore database/.env.production` que la regla `.env.*` ya lo ignora. **Atiende**:
  FR-013, R-09. **Verificación**: `git check-ignore -v respaldos/x.sql.gz database/.env.production`
  imprime las dos reglas.
- [X] T003 [P] Crear `package.json` en la raíz:
  - `"name": "gymaccess"`, `"private": true` y `"type": "module"`.
  - `"engines": { "node": "24.x" }`, sin `dependencies`.
  - Scripts `"build:railway": "npm ci --prefix database && npm ci --prefix backend"`,
    `"migrate:railway": "npm run db:migrate --prefix database"` y
    `"start": "npm start --prefix backend"`.
  - Generar `package-lock.json` con `npm install --package-lock-only` en la raíz.

  **Atiende**: R-02. **Verificación**: `npm ci` en la raíz termina sin instalar paquetes y
  `npm run build:railway` funciona en local.

---

## Fase 2: Base (bloquea las historias)

**Propósito**: utilidades compartidas por US2 y US4, y la corrección de zona horaria (R-05), que
toca todas las consultas con fecha.

### Pruebas de la base ⚠️

- [X] T004 [P] Crear `backend/tests/env-file.unit.test.js` para `loadEnvFile` de
  `database/scripts/lib/envFile.js`. Usa archivos temporales en `os.tmpdir()`:
  - `carga_solo_el_archivo_indicado_y_fija_produccion`: devuelve las claves y deja
    `NODE_ENV=production` en el objeto de destino inyectado (no en `process.env` de la prueba).
  - `rechaza_si_falta_o_esta_vacia_una_variable_de_conexion`: un archivo sin `DB_PASSWORD` y otro
    con `DB_PASSWORD=` lanzan un error con el mensaje
    "Faltan variables de conexión en <archivo>: DB_PASSWORD" y sin ningún valor.
  - `no_completa_con_valores_de_desarrollo`: con un destino que ya tiene `DB_PASSWORD=dev`, el error
    sigue apareciendo si el archivo no la trae.
  - `rechaza_un_archivo_inexistente`.
  - `advierte_si_el_archivo_trae_ADMIN_PASSWORD`: devuelve una advertencia en español y no copia
    esa clave.

  **Atiende**: R-09, caso límite "archivo de conexión incompleto". **Verificación**: en rojo antes
  de T007.
- [X] T005 [P] Crear `backend/tests/timezone.unit.test.js` para `offsetFor` de
  `backend/src/utils/timezone.js`:
  - `America/Mexico_City` en `2026-11-28T12:00:00Z` da `-06:00`.
  - `UTC` da `+00:00`.
  - `Asia/Kolkata` da `+05:30`.
  - `America/New_York` en julio da `-04:00`.

  Agregar `cada_conexion_del_pool_usa_la_hora_del_gimnasio`: con el pool de pruebas,
  `SELECT @@session.time_zone` devuelve `offsetFor(env.timezone)`.

  **Atiende**: US1-6, FR-021, R-05. **Verificación**: en rojo antes de T008 y T009.

### Implementación de la base

- [X] T006 [P] Crear `database/scripts/lib/prompt.js`:
  - `ask(question, { input, output })` con `readline`.
  - `askHidden(question, { input, output })`:
    - Si `input.isTTY` es falso o no hay `setRawMode`, lanza un error con el mensaje "Esta terminal
      no permite ocultar la contraseña. Ejecuta el comando en PowerShell o CMD.".
    - Si no, activa `setRawMode(true)` y no escribe los caracteres.
    - Acepta retroceso, Enter termina y Ctrl+C cancela con "Operación cancelada.".
    - Restaura `setRawMode(false)` en un `finally`.
  - Por omisión usa `process.stdin` y `process.stdout`.

  **Atiende**: US2-3, R-09. **Verificación**: lo cubre T013 con entradas falsas; revisión manual
  en Fase 10.
- [X] T007 Crear `database/scripts/lib/envFile.js` con
  `loadEnvFile(file, { target = process.env, cwd = database/ })`:
  - Resuelve la ruta relativa a `database/`, lee con `fs` y `dotenv.parse`.
  - Exige no vacías `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.
  - Copia las claves a `target` (sobrescribiendo) salvo `ADMIN_PASSWORD`, fija
    `target.NODE_ENV = 'production'` y devuelve `{ warnings }`.
  - Explicar en un comentario que debe llamarse **antes** del `import()` dinámico de
    `connection.js`.

  **Atiende**: R-09. **Verificación**: T004 en verde.
- [X] T008 [P] Crear `backend/src/utils/timezone.js` con `offsetFor(timezone, date = new Date())`:
  - Calcula el desfase con `Intl.DateTimeFormat(..., { timeZoneName: 'longOffset' })`.
  - Normaliza `GMT` a `+00:00` y `GMT-6` a `-06:00`.
  - Devuelve el formato `±HH:MM`.

  **Atiende**: FR-021, R-05. **Verificación**: casos unitarios de T005 en verde.
- [X] T009 En `backend/src/config/db.js`, en el manejador `pool.pool.on('connection', ...)`
  existente, agregar `connection.query(\`SET time_zone = '${offsetFor(env.timezone)}'\`)`. El valor
  sale de `offsetFor`, nunca del usuario; anotar en un comentario que el formato `±HH:MM` se
  valida. Explicar en otro comentario por qué no se usa el nombre de la zona (R-05). **Atiende**:
  US1-6, FR-021, R-05. **Verificación**: T005 completo en verde y suite del backend en verde (sin efecto en local).

**Punto de control**: base lista. `npm test` del backend en verde.

---

## Fase 3: Historia de usuario 1 — Configuración de producción segura (Prioridad: P1) 🎯 MVP

**Objetivo**: el backend no arranca en producción con valores de desarrollo o incompletos.

**Prueba independiente**: quickstart 3.1.

### Pruebas de la historia 1 ⚠️

- [X] T010 [P] [US1] Crear `backend/tests/origin.unit.test.js` para `normalizeOrigin` e
  `isValidProductionOrigin` de `backend/src/utils/origin.js`:
  - Quita la barra final.
  - Acepta `https://gymaccess.vercel.app`.
  - Rechaza `http://gymaccess.vercel.app`, `https://localhost:5173`, `https://127.0.0.1`,
    `https://[::1]` y `no-es-url`.

  **Atiende**: US1-2, FR-002, caso límite "barra final". **Verificación**: en rojo antes de T013.
- [X] T011 [US1] Agregar a `backend/tests/env.test.js` un `describe('arranque en producción')`
  con `spawnSync` como la prueba existente. El entorno hijo debe ser completo y válido para
  producción: `NODE_ENV=production`, `CORS_ORIGIN=https://gymaccess.vercel.app`,
  `PRIVACY_CONTROLLER_NAME`, `PRIVACY_CONTROLLER_ADDRESS`, `DB_PASSWORD=x` y las variables
  existentes del proceso. Sobre ese entorno se vacía una variable a la vez. Pruebas:
  - `en_produccion_no_arranca_sin_DB_PASSWORD`, `..._sin_PRIVACY_CONTROLLER_NAME` y
    `..._sin_PRIVACY_CONTROLLER_ADDRESS`: código 1, "Faltan variables de entorno obligatorias:
    <NOMBRE>" y ningún valor del entorno en `stderr`.
  - `en_produccion_no_arranca_con_cors_http_o_localhost`: código 1 y "CORS_ORIGIN debe ser la URL
    HTTPS del frontend desplegado".
  - `en_produccion_arranca_con_la_configuracion_completa`: código 0. El hijo ejecuta
    `import('./src/config/env.js').then(({env}) => console.log(env.corsOrigin, env.isProduction))`
    e imprime el origen sin barra final y `true`.
  - `fuera_de_produccion_no_exige_las_variables_nuevas`: sin `NODE_ENV=production` y sin
    `PRIVACY_*`, código 0.

  **Atiende**: US1-1, US1-2, US1-3, FR-001, FR-003, FR-004. **Verificación**: en rojo antes de
  T013.
- [X] T012 [P] [US1] Crear `backend/tests/cors.test.js` con supertest sobre `app`:
  - `acepta_el_origen_configurado`: con `Origin: env.corsOrigin`, `access-control-allow-origin` es
    igual al origen.
  - `no_autoriza_un_origen_ajeno`: con `Origin: https://atacante.example`, el encabezado no es
    `https://atacante.example`.
  - Comprobar también la respuesta a `OPTIONS` (preflight).

  **Atiende**: US1-4, US1-5. **Verificación**: la segunda prueba documenta el comportamiento actual
  y debe seguir en verde después de T014.

### Implementación de la historia 1

- [X] T013 [US1] Crear `backend/src/utils/origin.js` (`normalizeOrigin`, `isValidProductionOrigin`)
  y modificar `backend/src/config/env.js`:
  - `const isProduction = process.env.NODE_ENV === 'production'`.
  - En producción, `REQUIRED` suma `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME` y
    `PRIVACY_CONTROLLER_ADDRESS`, en el mismo mensaje y con el mismo `process.exit(1)`.
  - En producción, si `!isValidProductionOrigin(CORS_ORIGIN)`, se muestra el mensaje del contrato
    y se ejecuta `process.exit(1)`.
  - `corsOrigin: normalizeOrigin(process.env.CORS_ORIGIN)` y se exporta `isProduction`.
  - No tocar las reglas existentes.

  **Atiende**: FR-001 a FR-004, R-10. **Verificación**: T010 y T011 en verde, y suite completa en
  verde.
- [X] T014 [US1] Revisar `backend/src/app.js`: `cors({ origin: env.corsOrigin })` ya usa el valor
  normalizado. Solo agregar un comentario en español que remita a R-10. **Atiende**: US1-4.
  **Verificación**: T012 en verde.
- [X] T015 [P] [US1] Actualizar el bloque "Producción" de `backend/.env.example`:
  - `DB_PASSWORD` obligatoria.
  - `PRIVACY_CONTROLLER_NAME` y `PRIVACY_CONTROLLER_ADDRESS` obligatorias en producción.
  - `CORS_ORIGIN` con `https://` y sin `localhost`, por ejemplo `https://<proyecto>.vercel.app`,
    sin barra final.
  - `TZ=America/Mexico_City` y `APP_TIMEZONE`.
  - Un recordatorio de que en Railway se usan referencias `${{MySQL.MYSQLHOST}}`, etc. (R-03).

  Sin valores sensibles. **Atiende**: FR-015. **Verificación**: revisión; cada variable de
  `data-model.md` "Configuración de producción del backend" aparece.

**Punto de control**: historia 1 lista y probada (quickstart 3.1).

---

## Fase 4: Historia de usuario 2 — Administrador de producción sin `Admin1234` (Prioridad: P1)

**Objetivo**: crear el administrador de producción de forma segura y que `Admin1234` no sirva en
producción.

**Prueba independiente**: quickstart 4.2. En local, T016 a T019.

### Pruebas de la historia 2 ⚠️

- [X] T016 [P] [US2] Crear `backend/tests/password-policy.unit.test.js` para
  `checkProductionPassword` de `database/scripts/lib/passwordPolicy.js`. Devuelve `null` si es
  válida o el mensaje en español si no. Casos:
  - `Admin1234`, `admin1234` y `ADMIN1234` → "Esa contraseña es la de desarrollo y no se permite en
    producción.".
  - `Corta1Aa` (8) → "La contraseña debe tener al menos 12 caracteres y no más de 72 bytes.".
  - 73 caracteres ASCII → el mismo mensaje.
  - `Contraseña1Ñ` + 30 `ñ` (menos de 72 caracteres pero más de 72 bytes) → el mismo mensaje.
  - `sinmayusculas123` y `SINMINUSCULAS123` → "La contraseña debe incluir una mayúscula, una
    minúscula y un número.".
  - `SinNumerosAqui` → el mismo mensaje.
  - `Gimnasio2026Seguro` → `null`.

  **Atiende**: US2-1, US2-2, FR-005. **Verificación**: en rojo antes de T020.
- [X] T017 [P] [US2] Crear `backend/tests/production-password.test.js`:
  - `isForbiddenProductionPassword`: verdadero para `Admin1234` en cualquier combinación de
    mayúsculas y falso para otras.
  - `en_produccion_el_login_rechaza_Admin1234_aunque_la_cuenta_la_tenga`: con
    `createUser({ password: 'Admin1234' })`, `login(correo, 'Admin1234', { production: true })`
    lanza el mismo error de credenciales inválidas que una contraseña equivocada (mismo `code`,
    `status` y mensaje).
  - `fuera_de_produccion_el_login_no_cambia`: con `{ production: false }` entra.
  - `en_produccion_el_alta_de_usuarios_rechaza_Admin1234`: ejecutar
    `passwordField('password', { production: true })` sobre una solicitud falsa con
    `express-validator` (`run(req)`) da el mensaje "Esa contraseña no está permitida en
    producción.".
  - `fuera_de_produccion_el_validador_acepta_Admin1234`: con `{ production: false }` no hay error
    (sigue cumpliendo la regla del Sprint 1).

  **Atiende**: US2-6, US2-7, FR-007. **Verificación**: en rojo antes de T021 y T022.
- [X] T018 [US2] Crear `backend/tests/create-admin.test.js` para `createAdmin` de
  `database/scripts/create-admin.js`, con `resetTestDatabase()` al inicio. Inyecta
  `{ connection, ask, askHidden, output }`: `ask` y `askHidden` devuelven respuestas de una lista y
  `output` acumula el texto. Casos:
  - `crea_el_administrador_con_contrasena_fuerte`: crea la fila con `rol='administrador'`, la
    contraseña verifica con bcrypt y la salida no contiene la contraseña.
  - `rechaza_Admin1234_y_vuelve_a_pedir`: tras el rechazo, acepta la tercera captura válida.
  - `tres_intentos_invalidos_cancelan_sin_crear`.
  - `rechaza_si_las_contrasenas_no_coinciden`: muestra "Las contraseñas no coinciden.".
  - `cancela_si_el_nombre_de_la_base_no_coincide`: muestra "Operación cancelada." y no crea nada.
  - `no_crea_otro_si_ya_existe_un_administrador`: muestra "Ya existe un administrador; no se creó
    otro.".
  - `rechaza_un_correo_invalido`.

  Limpiar los administradores creados en `after`. **Atiende**: US2-1 a US2-5, FR-005, FR-006.
  **Verificación**: en rojo antes de T023.
- [X] T019 [P] [US2] Agregar a `backend/tests/database.test.js` (o a un `seed-production.test.js`
  nuevo) la prueba `en_produccion_la_semilla_rechaza_Admin1234`: llama a `seed(connection, {
  production: true })` con `ADMIN_PASSWORD=Admin1234` en un objeto de entorno inyectado y espera el
  mensaje de la política. Fuera de producción, la regla del Sprint 1 no cambia. **Atiende**: US2-1,
  R-09. **Verificación**: en rojo antes de T024.

### Implementación de la historia 2

- [X] T020 [P] [US2] Crear `database/scripts/lib/passwordPolicy.js` con
  `checkProductionPassword(password)`, según la tabla "Contraseña de producción" de
  `data-model.md`: "Al menos 12 caracteres y como máximo 72 bytes en UTF-8" (`password.length >= 12`
  y `Buffer.byteLength(password, 'utf8') <= 72`, igual que `passwordField`), "Al menos una
  mayúscula, una minúscula y un número" y "Distinta de `admin1234`, sin distinguir
  mayúsculas". **Atiende**: FR-005. **Verificación**: T016 en verde.
- [X] T021 [P] [US2] Crear `backend/src/utils/passwords.js` con
  `isForbiddenProductionPassword(password)` y modificar `login` en
  `backend/src/services/auth.service.js`:
  - Nueva firma `login(correo, password, { production = env.isProduction } = {})`.
  - Se ejecuta siempre el `bcrypt.compare` existente.
  - Si `production && isForbiddenProductionPassword(password)`, se lanza el mismo error de
    credenciales inválidas que ya usa la función, sin mensaje distinto.

  **Atiende**: US2-6, FR-007. **Verificación**: casos de login de T017 en verde.
- [X] T022 [US2] Modificar `passwordField` en `backend/src/validators/common.js`:
  - Nueva firma `passwordField(field = 'password', { production = env.isProduction } = {})`.
  - Al final de la cadena existente, agregar
    `.custom((value) => !(production && isForbiddenProductionPassword(value)))` con el mensaje
    "Esa contraseña no está permitida en producción.".
  - Revisar que las dos llamadas de `users.validator.js` (alta y `.optional()` en la modificación)
    sigan funcionando.

  **Atiende**: US2-7, FR-007. **Verificación**: T017 completo y suite en verde.
- [X] T023 [US2] Crear `database/scripts/create-admin.js`:
  - Exporta `createAdmin({ connection, databaseLabel, ask, askHidden, output })` con el flujo del
    contrato `db:create-admin`, pasos 4 a 8:
    - Confirmación escribiendo el nombre de la base.
    - Comprobación de administrador existente.
    - Nombre, correo válido y contraseña dos veces, con un máximo de 3 intentos y
      `checkProductionPassword`.
    - `bcrypt.hash(password, 10)` y `INSERT` parametrizado.
  - El bloque `isMainModule`:
    - Lee `--env` de `process.argv`; sin él, muestra el mensaje del contrato.
    - Llama a `loadEnvFile` e imprime las advertencias.
    - Hace `await import('./connection.js')`, crea la conexión e invoca `createAdmin` con `ask` y
      `askHidden` reales.
    - Muestra `Base de destino: host:puerto/base` y cierra la conexión en `finally`.
    - Ante un error, muestra el mensaje en español y deja `process.exitCode = 1`.
  - Nunca lee `ADMIN_PASSWORD` ni argumentos de contraseña.

  **Atiende**: US2-1 a US2-5, FR-006, R-09. **Verificación**: T018 en verde.
- [X] T024 [US2] Modificar `database/seeds/001_admin_inicial.js`:
  - Nueva firma `seed(connection, { production = process.env.NODE_ENV === 'production', env =
    process.env } = {})`.
  - En producción, aplicar `checkProductionPassword` además de la regla actual.
  - Mantener `scripts/seed.js` compatible: llama a `module.seed(connection)`.

  **Atiende**: US2-1. **Verificación**: T019 en verde.
- [X] T025 [P] [US2] Agregar `"db:create-admin": "node scripts/create-admin.js"` a
  `database/package.json`. Documentar en `database/.env.example` un bloque "Producción (archivo
  aparte)":
  - Copiar este archivo como `database/.env.production` con la conexión **pública** de MySQL de
    Railway.
  - Git lo ignora.
  - Nunca poner `ADMIN_PASSWORD` en él.
  - Ejemplo de uso: `npm run db:create-admin -- --env .env.production`.

  Agregar la fila del comando a la tabla de `database/README.md`. **Atiende**: FR-006, FR-015.
  **Verificación**: `npm run db:create-admin` sin `--env` muestra el mensaje del contrato y sale
  con 1.

**Punto de control**: historias 1 y 2 listas. `npm test` del backend en verde.

---

## Fase 5: Historia de usuario 3 — Acceso público con HTTPS en Vercel y Railway (Prioridad: P1)

**Objetivo**: configuración de los proveedores y guía reproducible del despliegue.

**Prueba independiente**: quickstart 4.1 (manual en la Fase 10). En local, T026.

### Pruebas de la historia 3 ⚠️

- [X] T026 [P] [US3] Crear `frontend/src/tests/vercelConfig.test.js` (Vitest):
  - Lee `frontend/vercel.json` con `fs` y convierte `source` en expresión regular con el mismo
    patrón que usa Vercel (`^` + source + `$`).
  - `/`, `/login`, `/clients/5`, `/privacy` y `/privacy/accept` coinciden y van a `/index.html`.
  - `/models/faceres.json` no coincide.

  **Atiende**: US3-2, US3-3, FR-008, R-04. **Verificación**: en rojo antes de T027.
- [X] T027 [P] [US3] Comprobar que `backend/tests/health.test.js` cubre `GET /api/health` con 200
  sin autenticación. Si no lo cubre, agregar `la_comprobacion_de_salud_responde_sin_sesion`.
  **Atiende**: US3-5. **Verificación**: en verde.
- [X] T028 [US3] Agregar a `backend/tests/database.test.js` la prueba
  `una_migracion_que_falla_no_se_registra_y_el_comando_sale_con_error`:
  - Crea en `os.tmpdir()` una carpeta con una copia de `001_...sql` y un `999_rota.sql` con SQL
    inválido.
  - Llama a `runMigrations('gym_access_test_migracion', { silent: true, migrationsDir })` y espera
    que rechace la promesa, que `schema_migrations` tenga la `001` y no la `999`.
  - Con `spawnSync` de `database/scripts/migrate.js` y `DB_PORT=1` (conexión imposible), espera
    código de salida 1, que es lo que Railway usa para no publicar la versión nueva.
  - En `after`, `DROP DATABASE IF EXISTS gym_access_test_migracion` y borra la carpeta.

  **Atiende**: US4-3 (cobertura local; queda "no verificado en producción"), R-02.
  **Verificación**: en rojo antes de T029.

### Implementación de la historia 3

- [X] T029 [US3] En `database/scripts/migrate.js`, agregar la opción
  `runMigrations(databaseName, { silent, migrationsDir = <constante actual> })`. Por omisión sigue
  usando `database/migrations` (la constante `migrationsDir` del módulo); la opción solo existe para la prueba anterior. No cambiar el
  comportamiento de la línea de comandos. **Atiende**: US4-3. **Verificación**: T028 en verde y
  `database.test.js` completo en verde.
- [X] T030 [US3] Crear `frontend/vercel.json` con
  `{ "rewrites": [{ "source": "/((?!models/).*)", "destination": "/index.html" }] }`.
  **Atiende**: FR-008. **Verificación**: T026 en verde y `npm run build` del frontend correcto.
- [X] T031 [P] [US3] Crear `railway.json` en la raíz con `$schema`
  `https://railway.com/railway.schema.json` y los valores de `contracts/backend-produccion.md`
  "Railway":
  - `build.builder: "RAILPACK"`.
  - `buildCommand`, `preDeployCommand` y `startCommand`.
  - `healthcheckPath: "/api/health"`, `numReplicas: 1` y `restartPolicyType: "ON_FAILURE"`.

  **Atiende**: FR-009, US3-4, R-02. **Verificación**: JSON válido
  (`node --input-type=module -e "import fs from 'node:fs'; JSON.parse(fs.readFileSync('railway.json', 'utf8'))"`)
  y los comandos existen en los `package.json`.
- [X] T032 [P] [US3] Actualizar `frontend/.env.example`:
  - En Vercel, `VITE_API_URL` y `VITE_FACE_MODELS_URL` se definen como variables del entorno
    Production del proyecto.
  - Ejemplo `https://<backend>.up.railway.app/api`.
  - Cambiarlas exige volver a desplegar.

  **Atiende**: FR-015. **Verificación**: revisión.
- [X] T033 [US3] Reescribir la sección "Despliegue" de `README.md` como "Despliegue en producción
  (Vercel y Railway)". Conservar el aviso de un solo proceso y el de errores sin trazas de la
  feature 005, y cubrir:
  1. Costo $0 y sin tarjeta: Vercel Hobby y prueba de Railway, con el riesgo aceptado del plan
     gratuito (R-01) y lo que no se debe activar (réplicas, suspensión por inactividad, dominios de
     pago).
  2. **Railway**:
     - Proyecto con la plantilla MySQL y servicio desde GitHub con raíz `/` y `railway.json`.
     - Variables de R-03 (referencias `${{MySQL.*}}`), con cómo generar `JWT_SECRET` y
       `FACE_DATA_KEY` **nuevos**.
     - `TZ` y `APP_TIMEZONE`.
     - `CORS_ORIGIN` con la URL de Vercel.
     - Generar el dominio público del servicio.
     - Qué buscar en los registros (migraciones y salud).
  3. **Vercel**:
     - Root Directory `frontend`, preset Vite y variables `VITE_*` en Production.
     - Desactivar las compilaciones de vistas previas.
  4. **Administrador de producción**: crear `database/.env.production` con la conexión pública,
     ejecutar `db:create-admin` en PowerShell o CMD (no Git Bash) y crear desde la aplicación las
     tres cuentas de demostración (FR-020), que se desactivan al terminar la evaluación.
  5. **Comprobación final**: HTTPS, recarga de rutas, cámara y aviso con el responsable.
  6. Cómo volver a desplegar: push a `main`; las migraciones se aplican solas.

  Sin URLs reales con credenciales. **Atiende**: FR-014, FR-020, US3-6, SC-003. **Verificación**:
  revisión; cada comando citado existe en los `package.json`.

**Punto de control**: código listo para desplegar (fases 1 a 5). El despliegue real se hace en la
Fase 10.

---

## Fase 6: Historia de usuario 4 — Respaldo y restauración (Prioridad: P2)

**Objetivo**: respaldar la base a un archivo fuera del repositorio y restaurarlo en una base local
nueva.

**Prueba independiente**: quickstart 3.2 y T034 a T035.

### Pruebas de la historia 4 ⚠️

- [X] T034 [P] [US4] Crear `backend/tests/safe-path.unit.test.js` para `assertOutsideRepo(dir, {
  repoRoot })` y `defaultBackupDir({ homedir })` de `database/scripts/lib/safePath.js`:
  - Rechaza la raíz del repositorio, `database/respaldos` y una ruta relativa que resuelve dentro.
  - Acepta `os.tmpdir()` y `~/gymaccess-respaldos`.
  - Una carpeta que aún no existe se evalúa con su primer ancestro existente.
  - El mensaje es "No se puede guardar el respaldo dentro del repositorio: <ruta>. Usa una carpeta
    fuera, por ejemplo ~/gymaccess-respaldos.".

  **Atiende**: US4-5, US4-6, FR-010. **Verificación**: en rojo antes de T036.
- [X] T035 [US4] Crear `backend/tests/backup-restore.test.js` con `resetTestDatabase()` y datos:
  - Un cliente con nombre `Peña Núñez` y consentimientos (columnas generadas).
  - Un rostro con descriptor cifrado (`Buffer`), con los helpers existentes.
  - Una membresía y un pago.

  Usa una carpeta temporal en `os.tmpdir()`. En `after`, borra la carpeta y
  `DROP DATABASE IF EXISTS gym_access_test_restore`. Pruebas:
  - `el_respaldo_genera_un_archivo_comprimido_con_fecha_en_el_nombre`: la ruta coincide con
    `gym_access_test_\d{8}-\d{6}\.sql\.gz`, empieza con `-- GymAccess respaldo v1` (tras gunzip), no
    contiene `DB_PASSWORD` ni `DB_HOST` y no queda ningún `.parcial`.
  - `el_respaldo_omite_las_columnas_generadas_en_los_insert`: ningún `INSERT` de `consentimientos`
    nombra `id_cliente_vigente`.
  - `restaurar_reproduce_tablas_filas_tildes_y_columnas_generadas`:
    - Restaura en `gym_access_test_restore`.
    - Mismas tablas (incluida `schema_migrations`) y mismas filas por tabla.
    - `Peña Núñez` intacto.
    - `id_cliente_vigente` recalculado.
    - El descriptor `Buffer` es idéntico.
    - `findDamagedText('gym_access_test_restore')` vacío.
  - `restaurar_se_niega_sin_replace_si_hay_tablas`, y con `replace: true` funciona.
  - `restaurar_se_niega_sobre_la_base_de_la_aplicacion_o_la_de_pruebas`: `target` igual a
    `DB_NAME` o a `env.db.name` de pruebas da el mensaje del contrato, sin tocar nada.
  - `restaurar_rechaza_un_nombre_de_base_invalido` (`gym-access;drop`).
  - `restaurar_rechaza_un_archivo_que_no_es_respaldo`.
  - `restaurar_convierte_la_intercalacion_0900_de_mysql`: un respaldo fabricado a mano con una tabla
    `COLLATE=utf8mb4_0900_ai_ci` y `/*!80016 DEFAULT ENCRYPTION='N' */` queda en la base restaurada
    con `utf8mb4_unicode_ci` (`information_schema.TABLES`).
  - `si_el_respaldo_falla_a_la_mitad_no_queda_archivo`: con una conexión inyectada que falla en la
    segunda consulta, no queda `.sql.gz` ni `.parcial`.
  - `si_faltan_filas_la_restauracion_lo_reporta`: alterar el comentario `@gymaccess-filas` de un
    respaldo da un error con "La tabla <t> tiene <x> filas y el respaldo indicaba <y>.".

  **Atiende**: US4-4 a US4-12, FR-010 a FR-012, SC-006, R-07, R-08. **Verificación**: en rojo antes
  de T037 y T038.

### Implementación de la historia 4

- [X] T036 [P] [US4] Crear `database/scripts/lib/safePath.js` con `repoRoot()` (la raíz es
  `database/..`), `assertOutsideRepo(dir, { repoRoot })` (`fs.realpathSync.native` del primer
  ancestro existente y comparación con `path.relative`) y `defaultBackupDir({ homedir = os.homedir
  })` → `<home>/gymaccess-respaldos`. **Atiende**: FR-010. **Verificación**: T034 en verde.
- [X] T037 [US4] Crear `database/scripts/backup.js`:
  - Exporta `createBackup({ connection, databaseName, outDir, now = new Date() })` con el formato de
    `data-model.md` "Respaldo":
    - Encabezado sin host ni credenciales.
    - `SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'`.
    - `DROP TABLE IF EXISTS` y `SHOW CREATE TABLE`.
    - Columnas no generadas desde `information_schema.COLUMNS` (`GENERATION_EXPRESSION <> ''` o
      `EXTRA LIKE '%GENERATED%'`).
    - `INSERT` por lotes de 500 con `connection.escape` para los valores y comillas invertidas
      para los identificadores, que vienen de `SHOW TABLES`.
    - Cada sentencia termina en `;\n-- @gymaccess-fin\n`.
    - Comentario final `-- @gymaccess-filas {...}`.
    - Escritura gzip con `zlib.createGzip` y `stream/promises.pipeline` a `<nombre>.parcial`.
    - `rename` al terminar. En `catch`, se borra el parcial y se relanza.
    - Devuelve `{ file, tables, rows }`.
  - El bloque `isMainModule`:
    - `--env` opcional (con `loadEnvFile`) y `--out` opcional (con `defaultBackupDir`), después
      `assertOutsideRepo` y `mkdir`.
    - Conexión con `dateStrings: true`.
    - Mensajes del contrato `db:backup`.

  **Atiende**: US4-4 a US4-6, US4-12, FR-010, FR-012, R-07. **Verificación**: pruebas de respaldo de
  T035 en verde.
- [X] T038 [US4] Crear `database/scripts/restore.js`:
  - Exporta `restoreBackup({ file, target, replace = false, createServerConnection,
    protectedNames })`:
    - Valida el nombre de la base con `^[A-Za-z0-9_]{1,64}$` y que no sea de `protectedNames`
      (`DB_NAME`, y `DB_NAME_TEST` o `<DB_NAME>_test`).
    - Lee y descomprime el archivo y verifica el encabezado `GymAccess respaldo v1`.
    - `CREATE DATABASE IF NOT EXISTS` con `utf8mb4` y `utf8mb4_unicode_ci`.
    - Cuenta las tablas en `information_schema.TABLES` y exige `replace` si hay alguna.
    - Divide por `-- @gymaccess-fin`.
    - Reemplaza `utf8mb4_0900_[a-z_]+` por `utf8mb4_unicode_ci` y quita
      `/*!80016 DEFAULT ENCRYPTION='N' */`.
    - Ejecuta sentencia por sentencia con `FOREIGN_KEY_CHECKS = 0` y reporta el número de sentencia
      y la tabla si una falla.
    - Compara `COUNT(*)` por tabla con `@gymaccess-filas` y ejecuta `findDamagedText(target)`.
    - Devuelve `{ tables, rows }`.
  - El bloque `isMainModule`:
    - `--file`, `--target`, `--replace` y `--env` opcional.
    - Los nombres protegidos salen de `getDatabaseName()` y de la base de pruebas.
    - Mensajes del contrato `db:restore`.

  **Atiende**: US4-7 a US4-11, FR-011, FR-012, R-08, aclaración 2. **Verificación**: T035 completo
  en verde.
- [X] T039 [P] [US4] Agregar `"db:backup": "node scripts/backup.js"` y
  `"db:restore": "node scripts/restore.js"` a `database/package.json`, y sus filas a
  `database/README.md`. **Atiende**: FR-010, FR-011. **Verificación**: `npm run db:backup` en local
  crea el archivo en `~/gymaccess-respaldos`.
- [X] T040 [US4] Agregar al `README.md`, dentro de la guía de despliegue, la subsección "Respaldo y
  restauración":
  - Frecuencia: antes de cada despliegue y una vez por semana.
  - Comando de producción: `npm run db:backup -- --env .env.production`.
  - Restauración local en `gym_access_restore`, con `--replace`.
  - Los respaldos contienen datos personales y faciales cifrados: no se suben ni se comparten. El
    aviso existente de la feature 006 sobre las revocaciones se conserva.

  **Atiende**: FR-014. **Verificación**: revisión.

**Punto de control**: historia 4 lista (quickstart 3.2 en local).

---

## Fase 7: Historia de usuario 5 — Matriz de pruebas y medición (Prioridad: P2)

**Objetivo**: plantilla de la matriz y herramienta para medir el percentil 95 en el servidor.

**Prueba independiente**: la plantilla cubre los casos de la historia 5, y `measure:access` da
cifras en local.

### Pruebas de la historia 5 ⚠️

- [X] T041 [P] [US5] Crear `backend/tests/measure-access.unit.test.js` para
  `summarize(durations)` y `measureIdentification({ identify, faceCount, attempts })` de
  `backend/scripts/measure-access.js`:
  - `summarize([1..100])` da mediana 50.5 y percentil 95 igual a 95 (método del rango más cercano,
    documentado en el comentario).
  - Con un `identify` falso, ejecuta exactamente `attempts` llamadas.
  - Con `faceCount` igual a cero, lanza "No hay rostros activos para medir.".

  **Atiende**: SC-005, R-11. **Verificación**: en rojo antes de T042.

### Implementación de la historia 5

- [X] T042 [US5] Crear `backend/scripts/measure-access.js` y agregar
  `"measure:access": "node scripts/measure-access.js"` a `backend/package.json`:
  - Exporta `summarize` y `measureIdentification`.
  - El bloque principal:
    - Carga la caché con `warmFaceCache`. Si no hay rostros activos, termina con "No hay rostros
      activos para medir.".
    - Genera 200 descriptores sintéticos de `FACE_DESCRIPTOR_LENGTH` valores (de
      `utils/faceMatching.js`) y llama a `identify(descriptor)` con cada uno. La identificación
      recorre todos los rostros, así que no hace falta leer descriptores reales y
      `faces.service.js` no cambia.
    - Imprime la línea del contrato.
    - Cierra el pool.
  - No inserta accesos ni auditoría y no imprime datos.

  **Atiende**: SC-005, R-11. **Verificación**: T041 en verde. En local, con la base de desarrollo,
  imprime cifras o "No hay rostros activos para medir.".
- [X] T043 [US5] Crear `docs/matriz-pruebas.md`:
  - **Encabezado**: URL probada (sin credenciales), fecha, navegador, versión (commit) y
    responsable.
  - **Tabla** con las columnas de `data-model.md` "Caso de la matriz de pruebas": ID, Requisito,
    Rol o cuenta, Pasos, Resultado esperado, Resultado (`Aprobado` / `No aprobado`), Evidencia,
    Fecha y Defecto y seguimiento.
  - **Casos `MP-001` en adelante**, como mínimo:
    - Flujo principal: inicio de sesión de producción, cliente con consentimiento, membresía, pago,
      consentimiento biométrico y rostro, acceso facial autorizado, acceso rechazado, consulta de
      accesos, dashboard y reporte financiero exportado a PDF y CSV.
    - Aviso público sin sesión y recarga de rutas.
    - Permisos con cada cuenta de demostración: el entrenador no ve finanzas, la recepcionista no ve
      Reportes ni el botón de revocar.
    - `Admin1234` rechazada en el inicio de sesión y en Usuarios.
    - RN-S6-01 (arranque sin variables), RN-S6-03 (CORS desde otro origen), RN-S6-04 (error
      genérico), RN-S6-05 (búsqueda de secretos) y RN-S6-06 (HTTPS y cámara).
    - Hora correcta: un acceso a las 19:00 aparece en el día correcto del dashboard (R-05).
    - Respaldo y restauración (SC-006).
    - Percentil 95 (SC-005), indicando el método: `railway ssh` o respaldo local.
  - Sección "Resumen" (aprobados, no aprobados y defectos abiertos) y nota de que los resultados se
    copian a la bitácora de calidad de Notion y se enlazan desde Jira.

  **Atiende**: US5-1 a US5-5, FR-016. **Verificación**: revisión; cada criterio de la historia 5
  tiene al menos un caso.

---

## Fase 8: Historia de usuario 6 — Auditoría, deuda técnica y paquete de entrega (Prioridad: P3)

**Objetivo**: documentos de cierre con hallazgos reproducibles y un dictamen.

**Prueba independiente**: cada hallazgo tiene archivo, riesgo, decisión y comando.

- [X] T044 [US6] Ejecutar las revisiones de la auditoría y guardar la salida para el documento:
  - `git grep -nE "require\(|module\.exports" -- backend/src backend/scripts database/scripts
    database/seeds`: se espera vacío.
  - `git grep -nE "(execute|query)\(\s*\`[^\`]*\$\{" -- backend/src database/scripts`: revisar
    cada resultado y confirmar que solo interpola identificadores internos o constantes, nunca
    entrada del usuario.
  - `git grep -nIE "(password|secret|key)\s*[:=]\s*['\"][^'\"]{6,}" -- . ':!*.test.js'
    ':!specs/'`: sin secretos reales.
  - `git ls-files | grep -E "\.env$|\.sql\.gz$|respaldos/"`: vacío.
  - `npm audit --omit=dev` en `backend/`, `frontend/` y `database/`.
  - Resultado de `access-performance.test.js` en local.

  **Atiende**: US6-1, SC-010. **Verificación**: salidas registradas en T045.
- [X] T045 [US6] Crear `docs/auditoria-produccion.md`:
  - **Tabla de hallazgos `AU-01`…** con las columnas de `data-model.md` "Hallazgo de auditoría",
    para cada revisión de T044, para el hallazgo de zona horaria (R-05, Corregido) y para la
    compatibilidad con MySQL 8+ (R-06, pendiente hasta la tarea de compatibilidad).
  - Un hallazgo **Riesgo aceptado** para las interpolaciones en SQL que no son entrada del usuario:
    `SET time_zone = '<desfase>'` (`db.js`, valor calculado y con formato `±HH:MM` validado) y
    `CREATE DATABASE`/`DROP TABLE` con comillas invertidas en `restore.js` y `backup.js`
    (nombre validado con `^[A-Za-z0-9_]{1,64}$` o tomado de `SHOW TABLES`). Los identificadores no
    se pueden parametrizar en MySQL.
  - Un hallazgo para US4-3: "No verificado en producción", cubierto por la prueba local de
    migración fallida.
  - **Deuda técnica**:
    - Modo sin conexión (GYM-12), como riesgo aceptado.
    - Un solo proceso del backend por la caché.
    - Usuario de MySQL de la plantilla de Railway en lugar de uno con menos permisos (R-03).
    - Respaldos manuales sin programar.
    - Plan gratuito de Railway después de la prueba.
    - Bloque de más de 500 kB del frontend (aviso de Vite).
    - Advertencias de `npm audit`.
  - **Dictamen**: "Apto", "Apto con riesgos aceptados" o "No apto". Se escribe al final, después
    de la matriz (T055), con justificación.
  - Nota de que el método de despliegue y el hosting están aprobados en la constitución v2.2.0
    ("Decisiones resueltas").

  **Atiende**: US6-1 a US6-3, FR-017, FR-018. **Verificación**: revisión.
- [X] T046 [P] [US6] Crear `docs/paquete-entrega.md`, una lista con casillas:
  - Enlace a Notion y URL pública del sistema.
  - Credenciales de las tres cuentas de demostración, entregadas por un canal privado, **nunca**
    escritas aquí.
  - Video del flujo principal: duración sugerida y lista de escenas según `docs/sprint-6.md`,
    sección 4.
  - Matriz y auditoría enlazadas.
  - Jira actualizado con las épicas y la aprobación del hosting.
  - Desactivar las cuentas de demostración al terminar la evaluación (FR-020).

  **Atiende**: US6-4, FR-020. **Verificación**: revisión; `git grep -n "@" docs/paquete-entrega.md`
  no muestra correos.
- [X] T047 [P] [US6] Actualizar `docs/project-context.md`:
  - En las secciones 8 y 9.3, agregar que en producción (Sprint 6) la base es MySQL 8+ en Railway y
    el frontend se sirve en Vercel.
  - Agregar a la sección 16 "Sprint 6 - Despliegue en producción y cierre", con objetivo y
    funcionalidades, como las secciones de los sprints 4 y 5.
  - Marcar en la sección 18 que el método de despliegue y el hosting quedan propuestos en
    `specs/007-despliegue-produccion/research.md`.

  **Atiende**: constitución VIII (documentación). **Verificación**: revisión.

---

## Fase 9: Pulido y verificación transversal

- [X] T048 Ejecutar `cd backend && npm test`, `cd frontend && npm test` y
  `cd frontend && npm run build`. Anotar los totales. **Atiende**: SC-008. **Verificación**: todo
  en verde.
  **Resultado (2026-11-28)**: backend 396 de 396, frontend 134 de 134 y build correcto (con el
  aviso conocido del bloque de más de 500 kB, registrado como deuda técnica).
- [X] T049 En `database/`, ejecutar `npm run db:migrate` (debe decir "ya está al día") y
  `npm run db:check-encoding` sobre `gym_access`, **sin `db:reset`**. Después ejecutar
  `npm run db:backup` y `npm run db:restore -- --file <archivo> --target gym_access_restore
  --replace` (quickstart 3.2 completo). **Atiende**: FR-018, SC-006. **Verificación**: salidas del
  contrato y `git status` sin respaldos.
  **Resultado (2026-11-28)**: `db:migrate` "ya está al día", sin texto dañado; respaldo de
  `gym_access` (13 tablas, 92 filas) en `~/gymaccess-respaldos`; `--out ./respaldos` y
  `--target gym_access` rechazados; restauración en `gym_access_restore` correcta, rechazada sin
  `--replace` y correcta con `--replace`. `git status` sin respaldos.
- [X] T050 Revisión de seguridad final: repetir las búsquedas de T044 sobre el estado final y
  confirmar que `database/.env.production` no existe en el repositorio o está ignorado.
  **Atiende**: FR-019, SC-010. **Verificación**: sin hallazgos.
  **Resultado (2026-11-28)**: sin `require`, sin archivos `.env` ni respaldos versionados, sin
  secretos reales y `database/.env.production` inexistente e ignorado por `.env.*`.
---

## Fase 10: Operación en producción (manual, la autora)

**Propósito**: lo que requiere las cuentas y secretos de la autora. Se marca `[X]` cuando ella lo
confirme; `/speckit-implement` no lo ejecuta.

- [X] T051 Registrar en Jira (épica EPIC-5) y en Notion la aprobación del equipo del método de
  despliegue y del hosting (Vercel Hobby, Railway, costo $0, 2026-11-28), con enlace a la
  constitución v2.2.0, "Decisiones resueltas". Ya está aprobada; esta tarea solo la refleja en las
  herramientas del curso. **Atiende**: constitución, "Decisiones resueltas"; RN-S6-07.
  **Resultado (2026-11-28)**: aprobación registrada en Jira (comentario en GYM-43) y en Notion
  (página Fase 5).
- [X] T052 Desplegar según el `README.md` (T033): Railway (MySQL y backend con variables de R-03)
  y Vercel (Root `frontend` y `VITE_*`). Ajustar `CORS_ORIGIN` y volver a desplegar. Comprobar el
  quickstart 4.1. SC-003 queda como "no medido por otra persona", salvo que la autora indique lo
  contrario. **Atiende**: US3, SC-003, SC-004, SC-009.
  **Resultado (2026-11-28)**: backend en Railway con `/api/health` ok y frontend en Vercel conectado por HTTPS; recarga de `/clients` sin 404. Los comandos se configuraron en Settings porque Railway ignora `railway.json` (AU-13). Siguen pendientes en la matriz: `/clients/<id>`, `/models/` inexistente (MP-018 y MP-036). SC-003 queda "no medido por otra persona".
- [X] T053 Prueba de compatibilidad con MySQL 8+ (R-06), **sin crear ni copiar archivos `.env` de
  producción**. `dotenv` no sobrescribe variables que ya existen, así que las de la sesión tienen
  prioridad sobre `backend/.env` y `database/.env`. En una ventana **nueva** de PowerShell, dentro de
  `backend/`, con los datos de la conexión pública de MySQL en Railway (pestaña *Connect*):

  ```powershell
  $env:DB_HOST = '<host>.proxy.rlwy.net'
  $env:DB_PORT = '<puerto>'
  $env:DB_USER = 'root'
  $seguro = Read-Host 'Contraseña de MySQL de Railway' -AsSecureString
  $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro))
  $env:DB_NAME = 'gym_access_compat'        # nunca 'railway'
  $env:DB_NAME_TEST = 'gym_access_test'     # la base que crean y borran las pruebas
  $archivos = Get-ChildItem tests -Recurse -Filter *.test.js |
    Where-Object Name -ne 'access-performance.test.js' | ForEach-Object FullName
  node --import ./tests/helpers/setup-env.js --test --test-concurrency=1 $archivos
  node --input-type=module -e "import mysql from 'mysql2/promise'; const c = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD }); await c.query('DROP DATABASE IF EXISTS gym_access_test'); await c.end();"
  Remove-Item Env:DB_HOST, Env:DB_PORT, Env:DB_USER, Env:DB_PASSWORD, Env:DB_NAME, Env:DB_NAME_TEST
  ```

  Después, cerrar la ventana. Si falla una consulta por `ONLY_FULL_GROUP_BY`, corregirla en el
  modelo con un commit `fix(...)` y volver a ejecutar la suite local. Registrar el resultado en
  `docs/auditoria-produccion.md`. **Atiende**: R-06, SC-008.
  **Resultado (2026-11-28)**: la autora decidió cubrir esta tarea con la verificación en producción: el dashboard, el reporte de accesos y el reporte de ingresos funcionan contra MySQL 8 de Railway (MP-011 a MP-014 y MP-026). La suite automática no se ejecutó contra MySQL 8.
- [X] T054 Crear `database/.env.production`, ejecutar `npm run db:create-admin -- --env
  .env.production` en PowerShell y crear las tres cuentas de demostración desde la aplicación.
  Comprobar el quickstart 4.2. **Atiende**: US2, FR-020.
  **Resultado (2026-11-28)**: administrador de producción creado con `db:create-admin`, que rechazó una contraseña débil; aviso aceptado con el responsable configurado; las tres cuentas de demostración creadas. Siguen pendientes en la matriz los rechazos de `Admin1234` (MP-003 y MP-004).
- [X] T055 Llenar `docs/matriz-pruebas.md` sobre la URL pública. Ejecutar `railway ssh` y después
  `npm run measure:access --prefix backend` para SC-005. Respaldar producción y restaurarlo en
  `gym_access_restore` para SC-006. Escribir el dictamen en `docs/auditoria-produccion.md`.
  **Atiende**: US5, US6-3, SC-005 a SC-007.
  **Resultado (2026-11-28)**: matriz con 28 casos aprobados, 1 pendiente (MP-037, después de la
  evaluación) y 8 no verificados en producción, sin defectos. Respaldo de producción (13 tablas, 36
  filas) restaurado sin texto dañado (SC-006). SC-005 medido solo en local (percentil 95 de 32 ms).
  Dictamen: "Apto con riesgos aceptados".
- [ ] T056 Registrar en la sección 5 de `quickstart.md` los resultados del recorrido, indicando con
  honestidad lo que no se pudo medir (por ejemplo SC-003 "no medido por otra persona" y US4-3 "no
  verificado en producción"). Guardar como evidencia de SC-009 las capturas del panel de facturación
  de Vercel y de Railway con $0 y sin tarjeta registrada, sin datos personales visibles, y
  enlazarlas en la matriz. Grabar el video, completar `docs/paquete-entrega.md` y
  actualizar Notion y Jira (entregables fuera del código). **Atiende**: US6-4, SC-009, RN-S6-07.
  **Avance (2026-11-28)**: resultados registrados en la sección 5 del quickstart y evidencia de SC-009
  confirmada (Vercel Hobby sin cargos; Railway Trial sin método de pago ni cobros). Faltan el video,
  `docs/paquete-entrega.md`, Notion y Jira.
- [ ] T057 Cambiar el **Estado** de `spec.md` a "Implementada" y confirmar que no queda ninguna
  tarea `- [ ]`. **Atiende**: cierre.

---

## Dependencias y orden de ejecución

```text
Fase 1 (T001-T003) ──▶ Fase 2 (T004-T009) ──┬──▶ Fase 3 US1 (T010-T015) ──┐
                                            ├──▶ Fase 4 US2 (T016-T025) ──┤
                                            ├──▶ Fase 5 US3 (T026-T033) ──┼──▶ Fase 9 (T048-T050) ──▶ Fase 10 (T051-T057)
                                            ├──▶ Fase 6 US4 (T034-T040) ──┤
                                            └──▶ Fase 7 US5 (T041-T043) ──┘
                                                 Fase 8 US6 (T044-T047): después de las fases 3 a 7
```

- **Fase 2**: T007 (`envFile`) la usan US2 (T023) y US4 (T037, T038). T009 (`time_zone`) es
  transversal.
- **US1**: independiente de las demás historias.
- **US2**:
  - T021 usa `env.isProduction` de T013 (US1). Si se hace antes, `env.js` debe exponer
    `isProduction` primero.
  - T022 y T021 comparten `utils/passwords.js`.
- **US3**: T033 (README) describe US2 (administrador) y US1 (variables). Se escribe al final de
  esas historias.
- **US4**: T040 amplía el README de T033.
- **US6**: T045 se termina (dictamen) después de T055.
- **Fase 10**: T051 → T052 → T053 → T054 → T055 → T056 → T057.

## Ejemplo de paralelismo: historia 4

```text
En paralelo: T034 (pruebas de safePath) y T036 (safePath.js) en archivos distintos; T039 (scripts de package.json)
Después:     T035 (pruebas de ida y vuelta) → T037 (backup.js) → T038 (restore.js) → T040 (README)
```

## Ejemplo de paralelismo: historias 1 y 2

```text
En paralelo: T010 (origin), T016 (política), T017 (login y validador), T019 (semilla) y T026 (Vercel)
Después:     T013 (env.js) → T021 y T022 (backend) ; T020 → T023 (create-admin) → T024
```

## Estrategia de implementación

1. **Mínimo para desplegar** (fases 1 a 5): configuración segura, administrador sin `Admin1234`,
   Vercel y Railway. Con esto se puede ejecutar T052 y T054.
2. **Recuperación** (Fase 6): respaldo y restauración antes de cargar datos de demostración reales.
3. **Evidencia** (fases 7 y 8): matriz, medición y auditoría.
4. **Cierre** (fases 9 y 10): suites, seguridad, recorrido en producción y entrega.

## Commits por grupo de tareas

| Grupo | Ejemplo de mensaje |
|---|---|
| T001-T003 | `chore(deploy): agregar package.json raíz y reglas de respaldo en gitignore (T001-T003)` |
| T004-T009 | `feat(config): agregar carga aislada de .env y hora del gimnasio en MySQL (T004-T009)` |
| T010-T015 | `feat(config): exigir configuración segura en producción (T010-T015)` |
| T016-T025 | `feat(auth): crear el administrador de producción y rechazar Admin1234 (T016-T025)` |
| T026-T033 | `feat(deploy): configurar Vercel y Railway y documentar el despliegue (T026-T033)` |
| T034-T040 | `feat(database): agregar respaldo y restauración en Node (T034-T040)` |
| T041-T043 | `feat(deploy): medir el acceso facial y agregar la matriz de pruebas (T041-T043)` |
| T044-T047 | `docs(audit): documentar auditoría, deuda técnica y paquete de entrega (T044-T047)` |
| T048-T050 | `test(deploy): validar suites, respaldo local y seguridad (T048-T050)` |
| T051-T057 | `docs(quickstart): registrar el despliegue y la validación en producción (T051-T057)` |
