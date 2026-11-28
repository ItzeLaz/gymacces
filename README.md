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

## Despliegue

Pasos para instalar GymAccess en un servidor de producción (research R-11 de
`specs/005-reportes-alertas/`):

1. Instala las dependencias exactas del `package-lock.json` en cada carpeta:

   ```powershell
   cd database; npm ci; cd ..
   cd backend;  npm ci; cd ..
   cd frontend; npm ci; cd ..
   ```

2. Configura `backend/.env`, `database/.env` y `frontend/.env` a partir de sus `.env.example`. El
   bloque "Producción" de `backend/.env.example` explica qué cambia: `NODE_ENV=production`,
   `CORS_ORIGIN` con la URL real del frontend, un usuario de MySQL distinto de `root` y secretos
   nuevos. En `frontend/.env`, `VITE_API_URL` debe tener la URL pública de la API **antes** de
   compilar.
3. Aplica las migraciones (001 a 007) y, la primera vez, crea el administrador inicial:

   ```powershell
   cd database; npm run db:migrate; npm run db:seed
   ```

4. Compila el frontend; el resultado queda en `frontend/dist`:

   ```powershell
   cd frontend; npm run build
   ```

5. Inicia el backend en modo producción:

   ```bash
   cd backend && NODE_ENV=production npm start
   ```

   En PowerShell: `cd backend; $env:NODE_ENV='production'; npm start`.

6. Sirve `frontend/dist` con un servidor estático (por ejemplo Nginx, Apache o IIS), configurado para
   devolver `index.html` en cualquier ruta de la aplicación. Sírvelo con HTTPS: el navegador solo
   permite la cámara en un contexto seguro.

Si falta una variable obligatoria, el backend no arranca y muestra "Faltan variables de entorno
obligatorias: ...", sin mostrar ningún valor. Ante un error interno, la API responde "Ocurrió un
error inesperado. Intenta de nuevo más tarde." sin trazas.

**Limitación**: ejecuta **un solo proceso** del backend. La información facial activa se guarda en
memoria para que el acceso responda en menos de 200 ms con 1 000 rostros, y se actualiza al
registrar o desactivar un rostro. Un segundo proceso (un clúster o varias réplicas) no vería esos
cambios hasta reiniciarse.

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
