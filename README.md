# Sistema de Gestión para Gimnasio

Proyecto académico: plataforma web para administrar clientes, membresías, pagos y accesos de un
gimnasio mediante reconocimiento facial. Este repositorio contiene:

- **Sprint 1**: base del sistema, autenticación, usuarios, roles y clientes.
- **Sprint 2**: tipos de membresía, asignación y renovación de membresías, pagos y adeudos,
  registro facial, estación de acceso con reconocimiento facial y consulta de accesos.
- **Sprint 3**: dashboard administrativo.

## Requisitos

- Node.js 22 LTS o superior y npm.
- MySQL Server 8.0+ o MariaDB 10.4+ en ejecución local (por ejemplo, el de XAMPP).
- Para el reconocimiento facial: una cámara web (720p o más) y Chrome o Edge de escritorio con la
  aceleración por hardware activada.

## Estructura

```text
frontend/   Aplicación web con React (Vite)
backend/    API REST con Node.js y Express (ES Modules)
database/   Migraciones SQL, semillas y scripts (ES Modules)
docs/       Documentación del proyecto
specs/      Especificaciones generadas con Spec Kit
```

## Puesta en marcha

1. Inicia MySQL o MariaDB (en XAMPP: panel de control → MySQL → Start).
2. En cada carpeta (`database/`, `backend/`, `frontend/`) copia `.env.example` como `.env`,
   complétalo y ejecuta `npm install`. En `frontend/`, la instalación copia además los modelos de
   reconocimiento facial a `frontend/public/models/` (carpeta excluida del repositorio).
3. Crea la base, aplica las migraciones y carga el administrador inicial:

   ```powershell
   cd database
   npm run db:migrate
   npm run db:seed
   ```

4. Arranca la API y la interfaz en dos terminales:

   ```powershell
   cd backend;  npm run dev    # http://localhost:3000/api
   cd frontend; npm run dev    # http://localhost:5173
   ```

5. Entra en <http://localhost:5173> con el correo y la contraseña de `ADMIN_CORREO` y
   `ADMIN_PASSWORD`.

## Reconocimiento facial

### Llave de cifrado (`FACE_DATA_KEY`)

Los descriptores faciales se guardan cifrados con AES-256-GCM; la llave vive solo en
`backend/.env`. El backend no arranca sin ella. Genera una llave nueva con:

```powershell
node -e "import('node:crypto').then((c) => console.log(c.randomBytes(32).toString('base64')))"
```

Resguárdala fuera del repositorio. **Si se pierde o se cambia, los rostros ya registrados dejan de
servir** y hay que volver a registrarlos.

### Variables del backend

| Variable | Valor inicial | Uso |
|----------|---------------|-----|
| `FACE_DATA_KEY` | — (obligatoria) | Llave AES-256 en base64 (32 bytes) |
| `FACE_MATCH_THRESHOLD` | `0.60` | Similitud mínima para aceptar una coincidencia |
| `FACE_MATCH_MARGIN` | `0.05` | Ventaja mínima frente al segundo cliente más parecido |
| `ACCESS_DEDUP_SECONDS` | `10` | Segundos en los que no se repite el registro de un mismo intento |
| `APP_TIMEZONE` | `America/Mexico_City` | Zona horaria para decidir la vigencia de las membresías |

En `frontend/.env`, `VITE_FACE_MODELS_URL` indica de dónde se cargan los modelos (por omisión
`/models`).

### Cámara y estación de acceso

- La aplicación debe abrirse desde `http://localhost`: el navegador solo permite usar la cámara en
  un contexto seguro.
- La **estación de acceso** (`/access/station`) la abre un administrador o recepcionista con su
  sesión. Funciona de forma continua: identifica al cliente, valida su membresía, muestra el
  resultado y registra cada intento.
- El sistema solo guarda descriptores numéricos cifrados, nunca fotografías, y los usa únicamente
  para el control de acceso.

### Calibración

Los valores de `FACE_MATCH_THRESHOLD` y `FACE_MATCH_MARGIN` dependen de la cámara y la
iluminación. Ajústalos con la sección 5 de
[`specs/002-membresias-pagos-acceso/quickstart.md`](specs/002-membresias-pagos-acceso/quickstart.md)
(al menos 10 clientes registrados y 20 personas no registradas), priorizando que ninguna persona no
registrada obtenga acceso. Anota aquí los valores finales y el modelo de cámara usado.

## Dashboard administrativo

El administrador inicia sesión directamente en el dashboard (también en **Dashboard** del menú).
Muestra, calculado en el momento:

- Clientes activos e inactivos.
- Clientes con membresía vigente, vencida y por vencer en los próximos 5 días (sin contar a quienes
  ya renovaron ni a los clientes inactivos), con la lista para contactarlos.
- Pagos e ingresos del periodo y el adeudo total actual.
- Accesos autorizados y rechazados del periodo, los rechazos por motivo y los 10 más recientes.
- La evolución diaria de ingresos y accesos.

El periodo se elige arriba: hoy, últimos 7 días, mes en curso (por omisión) o un rango de hasta 366
días. Cada gráfica tiene el botón **Ver datos** para consultar los valores en una tabla. Solo el
administrador puede abrir el dashboard.

## Alertas de vencimiento

El administrador y la recepción ven en la página principal el panel **Alertas de vencimiento
próximo**: las membresías activas de clientes activos que terminan entre hoy y los próximos 5 días,
sin contar a quienes ya renovaron. Cada alerta muestra el teléfono, el tipo y los días restantes
("Vence hoy" si termina hoy) y enlaza a la ficha del cliente, donde la membresía aparece en amarillo
con la etiqueta "Por vencer". El dashboard usa la misma definición.

## Reportes

Solo el administrador abre **Reportes** en el menú. Tiene dos pestañas:

- **Ingresos**: total, desglose por método de pago y por tipo de membresía, y detalle de los pagos
  no anulados de un periodo, con filtro por método.
- **Accesos**: totales de autorizados y rechazados, rechazos por motivo, accesos en las 24 franjas
  horarias con la **hora pico** marcada, y detalle, con filtros por cliente y resultado.

El periodo se elige con dos fechas (por omisión, del día 1 del mes a hoy) y no puede superar un año.
Cada reporte se exporta con **Exportar PDF** o **Exportar CSV**. Los archivos se generan en el
navegador y no se guardan en el servidor, pero cada exportación queda en la auditoría.

- El PDF incluye el detalle hasta **5 000** registros. Con más, lleva los totales y los desgloses y
  una nota para descargar el detalle en CSV.
- El CSV admite hasta **100 000** registros. Con más, hay que reducir el periodo.
- El CSV usa UTF-8 con BOM para que Excel muestre bien las tildes.

## Aviso de privacidad y consentimientos

El sistema publica un **aviso de privacidad versionado** y registra en el backend cada consentimiento
con su versión, fecha y hora, y el usuario que lo registró (`specs/006-privacidad-consentimientos/`).

- **Aviso público**: se consulta sin iniciar sesión en `/privacy`. Hay enlaces en el inicio de
  sesión, en el pie de todas las páginas, en el alta de clientes y en el registro facial.
- **Aceptación del personal**: el administrador, la recepción y los entrenadores deben aceptar la
  versión vigente antes de usar el sistema. Mientras no la acepten, la API responde `403
  PRIVACY_NOTICE_PENDING` y la aplicación muestra la pantalla de aceptación. El rol cliente nunca se
  bloquea.
- **Alta de clientes**: el formulario exige la casilla "El cliente leyó y acepta el aviso de
  privacidad". Sin ella, la API responde `400 CONSENT_REQUIRED` y no crea el cliente. Un cliente
  existente sin consentimiento puede aceptarlo al editarlo; la edición no se bloquea.
- **Registro facial**: necesita un consentimiento biométrico **independiente**, de la versión
  vigente. La cámara no se activa hasta registrarlo. Los rostros registrados antes de este sprint
  quedan con un consentimiento "Previa al aviso" y se pide uno nuevo en el siguiente registro.
- **Revocación**: solo el administrador revoca el consentimiento biométrico desde la ficha del
  cliente, con confirmación y motivo. En la misma operación se **eliminan de forma permanente**
  todas las filas de `rostros` del cliente y se retira de la caché de reconocimiento: el siguiente
  intento de acceso ya no lo identifica, sin reiniciar el servidor. Los pagos, membresías, accesos y
  el consentimiento de datos personales se conservan.
- **Consulta**: la ficha muestra el estado de cada consentimiento (vigente, por actualizar, revocado
  o sin consentimiento). El administrador ve además el historial completo. El listado de clientes
  tiene el filtro **Consentimiento: Pendiente** para el administrador y la recepción.

### Datos del responsable

El aviso muestra el nombre y el domicilio del responsable con dos variables opcionales de
`backend/.env`. Si faltan, el aviso muestra `[Responsable por configurar]`. Se leen en cada
consulta, así que no hace falta reiniciar al cambiarlas.

| Variable | Uso |
|---|---|
| `PRIVACY_CONTROLLER_NAME` | Nombre del responsable del tratamiento |
| `PRIVACY_CONTROLLER_ADDRESS` | Domicilio del responsable |

### Publicar una versión nueva del aviso

Las versiones viven en la tabla `avisos_privacidad`. Para publicar una nueva, crea una migración
nueva (nunca edites `008_consentimientos.sql`) con un `INSERT` de la versión, su texto y la fecha
`vigente_desde`. La vigente es la de fecha más reciente que ya empezó. Desde esa fecha, el personal
debe aceptarla de nuevo y los consentimientos anteriores quedan como "Por actualizar".

> **Respaldos**: un respaldo de la base hecho antes de una revocación todavía contiene la información
> facial cifrada de ese cliente. Trata los respaldos como información sensible y no los restaures
> sin volver a aplicar las revocaciones posteriores.

## Despliegue en producción (Vercel y Railway)

GymAccess se publica con costo $0 y sin registrar tarjeta (constitución v2.2.0, "Decisiones
resueltas"; detalle en `specs/007-despliegue-produccion/research.md`):

- **Frontend**: Vercel, plan Hobby.
- **Backend y MySQL 8+**: Railway, con la prueba de 30 días y después el plan gratuito.

No actives nada que requiera plan de pago: réplicas adicionales, suspensión por inactividad
(*serverless*), dominios propios ni compilaciones de vistas previas. Al terminar la prueba de
Railway los recursos bajan; es un riesgo aceptado para la evaluación del curso.

**Limitación**: ejecuta **un solo proceso** del backend (una réplica en **Settings → Deploy** de Railway). La
información facial activa se guarda en memoria para que el acceso responda en menos de 200 ms con
1 000 rostros, y se actualiza al registrar o desactivar un rostro. Un segundo proceso no vería esos
cambios hasta reiniciarse.

### 1. Railway: base de datos y backend

1. En [railway.com](https://railway.com) crea un proyecto nuevo y agrega la plantilla **MySQL**.
2. En el mismo proyecto, agrega un servicio **desde el repositorio de GitHub**, con la raíz del
   repositorio (`/`).
3. En **Settings** del servicio del backend, escribe los comandos a mano:

   | Campo de Settings | Valor |
   |---|---|
   | Build Command | `npm ci --prefix database && npm ci --prefix backend` |
   | Pre-deploy Command | `npm run db:migrate --prefix database` |
   | Start Command | `npm start --prefix backend` |
   | Healthcheck Path | `/api/health` |

   Deja una sola réplica y no actives la suspensión por inactividad. Antes de cada despliegue,
   Railway aplica las migraciones pendientes; si una falla, el despliegue se detiene y sigue en
   servicio la versión anterior.

   > **Sobre `railway.json`**: Railway ignora este archivo en los servicios nuevos. Su
   > configuración como código (*Config as Code*) está obsoleta y deja de leerse el 1 de diciembre
   > de 2026, así que en el despliegue real los comandos se configuraron en Settings. El archivo se
   > conserva en el repositorio **solo como referencia** de esos valores; cambiarlo no modifica el
   > servicio.

4. En **Variables** del servicio del backend, define:

   | Variable | Valor |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DB_HOST` | `${{MySQL.MYSQLHOST}}` |
   | `DB_PORT` | `${{MySQL.MYSQLPORT}}` |
   | `DB_USER` | `${{MySQL.MYSQLUSER}}` |
   | `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
   | `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` |
   | `JWT_SECRET` | Uno **nuevo** de 32 caracteres o más (ver abajo) |
   | `FACE_DATA_KEY` | Una llave **nueva** de 32 bytes en base64 (ver abajo) |
   | `CORS_ORIGIN` | La URL de Vercel, con `https://` y sin barra final (se completa en el paso 3) |
   | `PRIVACY_CONTROLLER_NAME` | Nombre del responsable del aviso de privacidad |
   | `PRIVACY_CONTROLLER_ADDRESS` | Domicilio del responsable |
   | `APP_TIMEZONE` | `America/Mexico_City` |
   | `TZ` | `America/Mexico_City` |

   Genera los secretos en tu computadora y pégalos directamente en Railway (no los guardes en
   ningún archivo del repositorio):

   ```powershell
   node -e "import('node:crypto').then((c) => console.log(c.randomBytes(48).toString('base64')))"
   node -e "import('node:crypto').then((c) => console.log(c.randomBytes(32).toString('base64')))"
   ```

   El primero es `JWT_SECRET` y el segundo `FACE_DATA_KEY`. Resguarda `FACE_DATA_KEY` en un lugar
   seguro: si se pierde, hay que volver a registrar todos los rostros.

5. En **Settings → Networking** del backend, genera el dominio público
   (`https://<backend>.up.railway.app`).
6. En los registros del despliegue debe aparecer "Migración aplicada: 001…008" la primera vez, o
   "La base … ya está al día." después, y la comprobación de salud debe pasar. Si el backend no
   arranca, el registro muestra "Faltan variables de entorno obligatorias: …" o el mensaje de
   `CORS_ORIGIN`, sin valores.

El backend usa la hora del gimnasio en cada conexión a MySQL (`APP_TIMEZONE`), aunque el servidor
de Railway esté en UTC.

### 2. Vercel: frontend

1. En [vercel.com](https://vercel.com), importa el repositorio con **Root Directory** `frontend`
   (Vercel detecta Vite: `npm run build` y la carpeta `dist`).
2. En **Settings → Environment Variables**, entorno **Production**:
   - `VITE_API_URL` = `https://<backend>.up.railway.app/api`
   - `VITE_FACE_MODELS_URL` = `/models`

   Vite fija estos valores al compilar: si los cambias, vuelve a desplegar.
3. En **Settings → Git**, desactiva las compilaciones de vistas previas (*Preview Deployments*)
   para no gastar el límite del plan.
4. `frontend/vercel.json` reescribe cualquier ruta de React a `index.html`, de modo que recargar
   `/clients/5` no da 404. Los archivos de `/models/` no se reescriben.

### 3. Conectar los dos

Copia la URL de Vercel (`https://<proyecto>.vercel.app`) en `CORS_ORIGIN` de Railway y vuelve a
desplegar el backend. El backend solo acepta solicitudes de ese origen.

### 4. Administrador de producción y cuentas de demostración

1. Crea `database/.env.production` copiando el bloque "Producción" de `database/.env.example`, con
   la conexión **pública** del servicio MySQL de Railway (pestaña *Connect*). Git lo ignora.
   Nunca pongas `ADMIN_PASSWORD` en él.
2. En **PowerShell o CMD** (Git Bash no permite ocultar la contraseña):

   ```powershell
   cd database
   npm run db:create-admin -- --env .env.production
   ```

   El comando muestra la base de destino, pide escribir su nombre para confirmar y pide la
   contraseña dos veces sin mostrarla: al menos 12 caracteres, con mayúscula, minúscula y número,
   y distinta de `Admin1234`. En producción, `Admin1234` tampoco sirve para iniciar sesión ni al
   crear usuarios.
3. Entra a la URL de Vercel con esa cuenta, acepta el aviso de privacidad y, desde **Usuarios**,
   crea las tres cuentas de demostración para la evaluación (administrador, recepcionista y
   entrenador) con contraseñas de 12 caracteres o más. Entrega las credenciales por un canal
   privado y **desactívalas al terminar la evaluación**.

### 5. Comprobación final

- La URL de Vercel abre con HTTPS y la cámara funciona en la estación de acceso.
- Recargar `/clients` o `/clients/5` no da 404.
- El aviso de privacidad muestra el responsable real.
- La matriz `docs/matriz-pruebas.md` se llena sobre la URL pública.

### 6. Volver a desplegar

Haz push a `main`: Vercel y Railway despliegan solos, y Railway aplica antes las migraciones
pendientes. Respalda la base antes de cada despliegue (siguiente sección).

### Respaldo y restauración

Los scripts de `database/` usan la conexión de la aplicación (no dependen de `mysqldump`) y
guardan los respaldos **fuera del repositorio**:

- **Frecuencia**: antes de cada despliegue y una vez por semana.
- **Respaldar producción** (en `database/`):

  ```powershell
  npm run db:backup -- --env .env.production
  ```

  Crea `~/gymaccess-respaldos/<base>_<AAAAMMDD-HHMMSS>.sql.gz`. Con `--out <carpeta>` se usa otra
  carpeta, pero el comando se niega si está dentro del repositorio.
- **Restaurar en local** (XAMPP), en una base nueva:

  ```powershell
  npm run db:restore -- --file <ruta del .sql.gz> --target gym_access_restore
  ```

  Si la base ya tiene tablas, agrega `--replace`. Se niega a restaurar sobre `gym_access` o la base
  de pruebas. Convierte la intercalación de MySQL 8 (`utf8mb4_0900_ai_ci`) a `utf8mb4_unicode_ci`
  para MariaDB y, al terminar, compara las filas de cada tabla y revisa que no haya texto dañado.

Los respaldos contienen datos personales y los descriptores faciales cifrados: no los subas al
repositorio ni los compartas.

### Instalación en un servidor propio

También se puede instalar en otro servidor: `npm ci` en `database/`, `backend/` y `frontend/`,
variables según los `.env.example`, `npm run db:migrate`, `npm run build` en `frontend/`, backend
con `NODE_ENV=production` y `frontend/dist` servido con HTTPS y reescritura de rutas a
`index.html`.

Si falta una variable obligatoria, el backend no arranca y muestra "Faltan variables de entorno
obligatorias: ...", sin mostrar ningún valor. Ante un error interno, la API responde "Ocurrió un
error inesperado. Intenta de nuevo más tarde." sin trazas.

## Pruebas

```powershell
cd backend;  npm test     # usa la base gym_access_test (se recrea en cada ejecución)
cd frontend; npm test
```

Las pruebas faciales del backend usan descriptores sintéticos y no necesitan cámara.

## Roles

| Rol | Puede |
|-----|-------|
| Administrador | Todo lo anterior, más dashboard, reportes y exportación, usuarios y roles, tipos de membresía, cambios de estado de membresías, historial general de pagos, adeudos y anulación de pagos |
| Recepcionista | Clientes, alertas de vencimiento, asignar y renovar membresías, registrar pagos, registrar información facial, abrir la estación de acceso y consultar accesos |
| Entrenador | Consultar clientes, estado de sus membresías y accesos, sin información financiera |
| Cliente | Consultar su información, su membresía, sus pagos, su adeudo y sus accesos |

Guías de validación:
[Sprint 1](specs/001-base-usuarios-clientes/quickstart.md) ·
[Sprint 2](specs/002-membresias-pagos-acceso/quickstart.md) ·
[Sprint 3](specs/003-dashboard-administrativo/quickstart.md) ·
[Sprint 4](specs/005-reportes-alertas/quickstart.md).
