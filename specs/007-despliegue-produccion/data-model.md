# Modelo de datos (Fase 1): Despliegue en producción y cierre del proyecto

**Feature**: `007-despliegue-produccion` | **Fecha**: 2026-11-28

## Sin cambios de esquema

Esta feature **no agrega migraciones** (FR-018). Las tablas de las migraciones `001` a `008` no
cambian. En producción se aplican en orden sobre la base `railway` con el comando previo al
despliegue (research R-02). Si la prueba de compatibilidad con MySQL 8+ (R-06) encuentra un defecto
de **esquema**, se corrige con `009_...sql` y se justifica en `docs/auditoria-produccion.md`. Las
consultas se corrigen en el código, sin migración.

Las tablas que toca la operación:

| Tabla | Uso en esta feature |
|---|---|
| `usuarios` | `db:create-admin` inserta el administrador de producción (`rol = 'administrador'`, `password` con hash bcrypt). Las tres cuentas de demostración se crean desde la aplicación (FR-020) |
| `schema_migrations` | Registra `001` a `008` en producción. Se incluye en el respaldo para que la base restaurada sepa qué migraciones tiene |
| Todas | Entran en el respaldo y la restauración |

## Entidades de operación (no son tablas)

### Configuración de producción del backend

Variables del servicio `backend` de Railway. Las nuevas exigencias solo aplican con
`NODE_ENV=production` (research R-10).

| Variable | Obligatoria en producción | Regla |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_NAME` | Sí (ya lo era) | Referencias a `${{MySQL.*}}` |
| `DB_PASSWORD` | **Sí (nuevo)** | No vacía |
| `JWT_SECRET` | Sí (ya lo era) | 32 caracteres o más, distinto del de desarrollo |
| `FACE_DATA_KEY` | Sí (ya lo era) | 32 bytes en base64, distinta de la de desarrollo |
| `CORS_ORIGIN` | Sí (ya lo era) | **Nuevo**: `https://`, sin `localhost`, `127.0.0.1` ni `::1`; se quita la barra final |
| `PRIVACY_CONTROLLER_NAME` | **Sí (nuevo)** | No vacía |
| `PRIVACY_CONTROLLER_ADDRESS` | **Sí (nuevo)** | No vacía |
| `APP_TIMEZONE` | No (`America/Mexico_City`) | Zona IANA válida (ya lo era) |
| `TZ` | No, pero se recomienda | `America/Mexico_City` (R-05) |
| `PORT` | La pone Railway | — |

### Archivo de conexión de producción (local)

`database/.env.production`, en la computadora de la desarrolladora. Está ignorado por Git (`.env.*`)
y se usa con `--env` en `db:create-admin` y `db:backup` (R-09).

- **Claves exigidas, no vacías**: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`. Son
  los datos de la conexión **pública** de MySQL de Railway.
- **Claves que no debe tener**: `ADMIN_PASSWORD`. Si aparece, el comando advierte que se ignora y
  recomienda borrarla.

### Contraseña de producción

Regla de `checkProductionPassword` (R-09), que aplica a `db:create-admin` y a `db:seed` con
`NODE_ENV=production`:

| Regla | Mensaje en español (resumen) |
|---|---|
| Al menos 12 caracteres y como máximo 72 bytes en UTF-8 (límite de bcrypt, igual que `passwordField`) | "La contraseña debe tener al menos 12 caracteres y no más de 72 bytes." |
| Al menos una mayúscula, una minúscula y un número | "La contraseña debe incluir una mayúscula, una minúscula y un número." |
| Distinta de `admin1234`, sin distinguir mayúsculas | "Esa contraseña es la de desarrollo y no se permite en producción." |
| Las dos capturas coinciden | "Las contraseñas no coinciden." |

En el backend, `isForbiddenProductionPassword` solo prohíbe `admin1234` (FR-007). La regla general
de usuarios del Sprint 1 no cambia.

### Respaldo

Archivo `<base>_<AAAAMMDD-HHMMSS>.sql.gz` en `~/gymaccess-respaldos` o en la carpeta de `--out`,
siempre **fuera del repositorio** (R-07).

| Parte | Contenido |
|---|---|
| Encabezado | `-- GymAccess respaldo v1`, base de origen, versión del servidor y fecha (sin host ni credenciales) |
| Preámbulo | `SET NAMES utf8mb4;` `SET FOREIGN_KEY_CHECKS = 0;` |
| Por tabla | `DROP TABLE IF EXISTS`, `SHOW CREATE TABLE` e `INSERT` por lotes de 500, sin columnas generadas |
| Separador | Cada sentencia termina en `;` y una línea `-- @gymaccess-fin` |
| Cierre | `SET FOREIGN_KEY_CHECKS = 1;` y `-- @gymaccess-filas {"tabla": n, ...}` |

**Estados del archivo**: mientras se escribe existe solo `*.sql.gz.parcial`. Al terminar se renombra
a `*.sql.gz`. Si hay un error, el parcial se borra.

### Restauración

| Campo | Regla |
|---|---|
| `--file` | Obligatorio; archivo `.sql.gz` con el encabezado `GymAccess respaldo v1` |
| `--target` | Obligatorio; `^[A-Za-z0-9_]{1,64}$`; distinto de `DB_NAME` y de `DB_NAME_TEST` (o `<DB_NAME>_test`) |
| `--replace` | Opcional; necesario si la base de destino ya tiene tablas |
| Conversión | `utf8mb4_0900_[a-z_]+` → `utf8mb4_unicode_ci`; se quita `/*!80016 DEFAULT ENCRYPTION='N' */` |
| Verificación | Las filas por tabla coinciden con `@gymaccess-filas`, sin texto dañado (lógica de `check-encoding`) |

### Caso de la matriz de pruebas

Fila de `docs/matriz-pruebas.md` (historia 5):

| Campo | Valores |
|---|---|
| ID | `MP-001`, `MP-002`, ... |
| Requisito | FR, SC, RN o paso del flujo que verifica |
| Rol o cuenta | Administrador principal, demo administrador, demo recepcionista, demo entrenador o visitante |
| Pasos | Lista breve |
| Resultado esperado | Texto |
| Resultado | `Aprobado` o `No aprobado` (vacío en la plantilla) |
| Evidencia | Enlace a captura, video o salida del comando |
| Fecha | AAAA-MM-DD |
| Defecto y seguimiento | Solo si no se aprueba: descripción y enlace a Jira |

### Hallazgo de auditoría

Fila de `docs/auditoria-produccion.md` (historia 6):

| Campo | Valores |
|---|---|
| ID | `AU-01`, `AU-02`, ... |
| Revisión | ES Modules, SQL parametrizado, secretos, rendimiento, MySQL 8+ o configuración |
| Archivo | Ruta del repositorio o "ninguno" |
| Descripción y riesgo | Texto; riesgo `Alto`, `Medio` o `Bajo` |
| Decisión | `Corregido`, `Riesgo aceptado` o `Pendiente (deuda técnica)` |
| Comando de verificación | La búsqueda o prueba que lo comprueba |
