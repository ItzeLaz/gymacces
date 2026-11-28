# Plan de implementación: Despliegue en producción y cierre del proyecto

**Rama**: `007-despliegue-produccion` | **Fecha**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de `specs/007-despliegue-produccion/spec.md` (con 3 aclaraciones) e
indicaciones de la autora para `/speckit-plan`:

- **Respaldo y restauración**: scripts en Node con `mysql2` dentro de `database/scripts`, sin
  `mysqldump`, porque el de XAMPP es de MariaDB 10.4 y Railway usa MySQL 8+. Convierten
  `utf8mb4_0900_ai_ci` a una intercalación compatible al restaurar y guardan los respaldos fuera del
  repositorio.
- **Administrador de producción**: un script que se ejecuta desde la computadora de la autora con la
  conexión pública de Railway en un `.env` local ignorado por Git. Pide la contraseña sin mostrarla
  ni guardarla y valida que sea fuerte y distinta de `Admin1234`.
- **Costo cero**: nada que requiera un plan de pago en Vercel ni en Railway.

## Resumen

La feature **no agrega funcionalidades de negocio ni migraciones**. Prepara el código existente para
producción y deja documentado el despliegue:

1. **Arranque de producción** (`env.js`): con `NODE_ENV=production`, exige además `DB_PASSWORD` y
   `PRIVACY_CONTROLLER_*`, y valida que `CORS_ORIGIN` sea HTTPS y no `localhost`. Fuera de
   producción, todo sigue igual (R-10).
2. **`Admin1234` prohibida en producción**: en el inicio de sesión (mismas credenciales inválidas),
   en el alta y modificación de usuarios, en `db:seed` y en el nuevo `db:create-admin`. Este último
   pide la contraseña sin eco, confirma la base de destino y usa una política fuerte (R-09, R-10).
3. **Zona horaria**: cada conexión del pool fija `time_zone` con el desfase de `APP_TIMEZONE`, y
   Railway usa `TZ=America/Mexico_City`. Así los accesos y reportes no se corren 6 horas en un
   servidor UTC (R-05). Es un hallazgo de este plan.
4. **Despliegue**:
   - `railway.json` con un comando previo que migra, una sola réplica y comprobación de salud, más
     un `package.json` mínimo en la raíz (R-02, R-03).
   - `frontend/vercel.json` con reescritura de rutas de React, excepto `/models/` (R-04).
5. **Respaldo y restauración** en Node puro (`db:backup`, `db:restore`): gzip fuera del repositorio,
   sin columnas generadas, conversión de intercalación y verificación de filas y tildes (R-07, R-08).
6. **Compatibilidad con MySQL 8+**: ejecución única de la suite contra una base de prueba en el MySQL
   de Railway, sobre todo por `ONLY_FULL_GROUP_BY` (R-06).
7. **Cierre**: guía de Vercel y Railway en el `README.md`, `.env.example` actualizados, plantilla de
   matriz de pruebas, auditoría con dictamen, paquete de entrega y medición del percentil 95 en el
   servidor (R-11, R-12).

## Contexto técnico

**Lenguaje/versión**: JavaScript con ES Modules; Node.js 24 (local y en Railway, fijado en
`engines`); React 19 con Vite.

**Dependencias principales**: las existentes (Express 5, `mysql2`, `express-validator`, `bcrypt`,
`dotenv`). **No se agregan dependencias** (R-13). Para gzip, el prompt oculto y la lectura de
archivos se usan los módulos incluidos de Node (`zlib`, `readline`, `fs`).

**Almacenamiento**:

- **Desarrollo y restauración**: MariaDB 10.4 de XAMPP.
- **Producción**: MySQL 8+ de Railway.
- Sin migraciones nuevas. Las 001 a 008 ya declaran `utf8mb4_unicode_ci`.

**Pruebas**: `node:test` y `supertest` en `backend/` contra `gym_access_test`; Vitest en `frontend/`.
Las pruebas de los scripts de `database/` viven en `backend/tests/`, como `database.test.js`.

**Plataforma**:

- Vercel Hobby (frontend estático con HTTPS).
- Railway (backend en un solo contenedor Linux y MySQL), con red privada entre los dos servicios.
- Computadora Windows de la autora para los comandos de operación (PowerShell o CMD).

**Tipo de proyecto**: aplicación web (`frontend/`, `backend/`, `database/`).

**Objetivos de rendimiento**:

- Percentil 95 de la validación facial por debajo de 200 ms en el servidor desplegado (SC-005).
- Respaldo y restauración de la base de demostración en menos de 1 minuto.

**Restricciones**:

- Costo $0 y sin tarjeta. Sin réplicas, dominios, volúmenes ni funciones de pago.
- Ningún secreto ni respaldo en el repositorio.
- No se ejecuta `db:reset` sobre `gym_access` ni sobre la base de producción.
- Los cambios de comportamiento de producción no alteran el arranque ni las pruebas fuera de
  producción.

**Escala/alcance**:

- Datos de demostración: decenas de clientes. Se mide también con el volumen de referencia de la
  feature 005 (1 000 rostros sintéticos en local).
- 4 comandos nuevos o modificados en `database/` y 1 en `backend/`.
- 2 archivos de configuración de proveedores y 3 documentos de cierre.

## Revisión de la constitución

*Compuerta: debe pasar antes de la Fase 0 y revisarse después de la Fase 1.*

| Principio | Cumplimiento |
|---|---|
| I. Stack fijo | Cumple (constitución v2.2.0). No hay frameworks ni dependencias nuevas. El desarrollo y las pruebas siguen en local, y solo producción usa MySQL 8+ en Railway, con la zona horaria del gimnasio (R-05) y respaldos fuera del repositorio (R-07), como permite la enmienda del principio I |
| II. Pruebas obligatorias | Cumple. Cada regla nueva tiene prueba de caso válido y de rechazo: arranque, CORS, `Admin1234` en tres puntos, política de contraseña, respaldo, restauración y desfase horario |
| III. Seguridad | Cumple. Secretos solo en variables de los proveedores y en `database/.env.production`, que Git ignora. La contraseña nunca va por argumento ni a archivos. Las consultas de los scripts usan escape o parámetros, y los identificadores de tabla vienen de `SHOW TABLES`, no del usuario |
| IV. Datos y migraciones | Cumple. Sin migraciones nuevas. La base se reconstruye con `001` a `008`. `utf8mb4` en respaldo y restauración |
| V. Estilo de código | Cumple. Mensajes de los scripts en español, identificadores en inglés |
| VI. EARS | Cumple. Criterios en EARS, ajustados en este paso para la creación local del administrador |
| VII. Trazabilidad | Cumple. Commit de spec y aclaraciones (`9d5f29d`) y commit de este plan. Sin squash |
| VIII. Alcance | Cumple. `docs/sprint-6.md` define el alcance. El modo sin conexión queda fuera (GYM-12) |
| IX. Arquitectura | Cumple. El frontend sigue sin acceder a MySQL. Los scripts de operación viven en `database/scripts` y la medición en `backend/scripts` |
| X. Roles | Cumple. Sin cambios de permisos. Las cuentas de demostración usan los roles existentes |
| XI. Integridad | Cumple. La restauración no toca las bases de la aplicación ni la de pruebas. El respaldo no omite tablas |
| XII. Reconocimiento facial | Cumple. El respaldo conserva el descriptor cifrado sin descifrarlo. La medición no imprime descriptores ni crea accesos |
| XIII. API y errores | Cumple. Mismo formato `VALIDATION_ERROR` y mismas credenciales inválidas |
| XIV. UX/UI | Cumple. Sin pantallas nuevas. Los mensajes de los comandos son claros y piden confirmación antes de crear o reemplazar |

**Resultado**: pasa, con una desviación justificada en "Seguimiento de complejidad" (los archivos
en la raíz). La base en la nube y el hosting quedaron aprobados en la constitución v2.2.0.

**Revisión posterior a la Fase 1**: el diseño mantiene el cumplimiento. Ajustes de este paso:

- Se actualizó `spec.md` (historia 2, criterio 3; FR-006; casos límite; supuestos) para la creación
  del administrador desde la computadora local con `.env.production`, siempre interactiva. Lo pidió
  la autora en `/speckit-plan`.
- Se agregó la corrección de zona horaria (R-05), que el spec no preveía pero que es necesaria para
  que se cumplan los requisitos existentes de reportes y dashboard en un servidor UTC.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/007-despliegue-produccion/
├── spec.md
├── plan.md                       # Este archivo
├── research.md                   # Fase 0 (R-01 a R-13)
├── data-model.md                 # Fase 1 (sin esquema nuevo; entidades de operación)
├── quickstart.md                 # Fase 1
├── contracts/
│   ├── cli.md                    # db:create-admin, db:seed, db:backup, db:restore, measure:access
│   └── backend-produccion.md     # arranque, CORS, login, usuarios, hora, Vercel, Railway
├── checklists/requirements.md
└── tasks.md                      # Fase 2 (/speckit-tasks)
```

### Código fuente

```text
package.json, package-lock.json        # nuevos y mínimos (sin dependencias, engines node 24.x) para Railpack
railway.json                           # nuevo: build, preDeploy (migrar), start, health, 1 réplica
.gitignore                             # + *.sql.gz, *.sql.gz.parcial, respaldos/

database/
├── .env.example                       # + uso de .env.production con --env
├── package.json                       # + db:create-admin, db:backup, db:restore
├── seeds/001_admin_inicial.js         # política de producción con NODE_ENV=production
└── scripts/
    ├── migrate.js                     # runMigrations acepta migrationsDir (solo para pruebas)
    ├── create-admin.js                # nuevo
    ├── backup.js                      # nuevo
    ├── restore.js                     # nuevo
    ├── check-encoding.js              # sin cambios: restore reutiliza findDamagedText
    └── lib/
        ├── envFile.js                 # nuevo: carga aislada de --env
        ├── prompt.js                  # nuevo: preguntas y contraseña oculta
        ├── passwordPolicy.js          # nuevo: checkProductionPassword
        └── safePath.js                # nuevo: carpeta fuera del repositorio

backend/
├── .env.example                       # bloque Producción: DB_PASSWORD, PRIVACY_*, TZ, CORS https
├── package.json                       # + measure:access
├── scripts/measure-access.js          # nuevo: percentil 95 en el servidor
├── src/config/env.js                  # reglas de producción e isProduction
├── src/config/db.js                   # SET time_zone por conexión (FR-021)
├── src/services/faces.service.js      # sin cambios: measure:access usa identify y warmFaceCache
├── src/app.js                         # cors con el origen normalizado
├── src/utils/passwords.js             # nuevo: isForbiddenProductionPassword
├── src/utils/timezone.js              # nuevo: offsetFor(timezone, date)
├── src/services/auth.service.js       # rechazo en producción (inyectable)
├── src/validators/users.validator.js  # rechazo en producción (passwordRules({ production }))
└── tests/
    ├── env.test.js                    # + producción: faltantes, vacías, CORS inválido, barra final
    ├── cors.test.js                   # nuevo: origen permitido y ajeno
    ├── production-password.test.js    # nuevo: login, validador y política
    ├── create-admin.test.js           # nuevo: entradas inyectadas, gym_access_test
    ├── backup-restore.test.js         # nuevo: ida y vuelta, protecciones, conversión
    └── timezone.unit.test.js          # nuevo: offsetFor y SET time_zone

frontend/
├── vercel.json                        # nuevo: reescrituras
└── .env.example                       # nota de variables en Vercel

docs/
├── matriz-pruebas.md                  # nuevo: plantilla (historia 5)
├── auditoria-produccion.md            # nuevo: hallazgos, deuda técnica y dictamen (historia 6)
└── paquete-entrega.md                 # nuevo: lista sin credenciales (historia 6)

README.md                              # sección "Despliegue" reescrita: Vercel, Railway, respaldo
docs/project-context.md                # secciones 8, 9.3, 16 (Sprint 6) y 18
```

**Decisión de estructura**: se mantienen las tres carpetas. La raíz solo gana `railway.json` y un
`package.json` sin dependencias, porque Railway construye un único servicio que necesita
`database/` (migraciones previas) y `backend/` (R-02). Las utilidades compartidas de los scripts van
en `database/scripts/lib/`.

## Cambios que afectan a features anteriores

- **Feature 001 (usuarios y semilla)**: la semilla y el validador de usuarios rechazan `Admin1234`
  solo en producción. Las pruebas actuales no cambian.
- **Feature 005 (historia 6)**: `env.js`, `.env.example` y el `README.md` se amplían sin repetir lo
  hecho: las variables obligatorias base, los errores sin trazas y el aviso de un solo proceso se
  conservan.
- **Todas las features con fechas** (reportes, dashboard, reservas, accesos): `SET time_zone` por
  conexión (FR-021). Sin efecto en local, donde el servidor ya está en hora de México. Se ejecuta la suite
  completa para confirmarlo.
- **Feature 006**: en producción el aviso exige responsable; `[Responsable por configurar]` deja de
  ser posible allí.
- **Documentación**: `docs/project-context.md` dice "MySQL local" (8, 9.3). Se agrega que la
  producción del Sprint 6 usa MySQL en Railway.

## Riesgos por el plazo (entrega 2026-11-30)

| Riesgo | Mitigación |
|---|---|
| Una consulta falla en MySQL 8+ por `ONLY_FULL_GROUP_BY` | Prueba de compatibilidad (R-06) **antes** de llenar la matriz. Se corrige la consulta, no el `sql_mode` |
| Railpack no detecta el monorepo | `package.json` raíz y `railway.json` explícitos. Si falla, la alternativa documentada es un `Dockerfile` (R-02) |
| Se acaba el crédito de Railway | La prueba de 30 días cubre la entrega y la exposición. Sin suspensión por inactividad y una sola réplica |
| Zona horaria equivocada en producción | `TZ` y `SET time_zone` con prueba unitaria. Caso de la matriz: un acceso de las 19:00 aparece en el día correcto |
| Prompt oculto en Git Bash | Se detecta y se pide PowerShell o CMD |
| No hay `railway ssh` para la medición | Respaldo local con `access-performance.test.js`, registrado como tal (R-11) |

## Seguimiento de complejidad

| Desviación | Por qué hace falta | Alternativa más simple descartada |
|---|---|---|
| `package.json` y `railway.json` en la raíz del repositorio | Railway construye un solo servicio con `database/` (migraciones previas) y `backend/`. Railpack necesita un `package.json` raíz para detectar Node | Raíz del servicio en `backend/`: el comando previo no tendría las migraciones. Un `Dockerfile` es más complejo de mantener |

El método de despliegue y el hosting (Vercel y Railway, R-01) quedaron aprobados por el equipo el
2026-11-28 en la constitución v2.2.0 ("Decisiones resueltas"). La tarea de aprobación de la Fase 10
la registra también en Jira y Notion. `project-context.md` (9.3) se actualiza en la Fase 8.
