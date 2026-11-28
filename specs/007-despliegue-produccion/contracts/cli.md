# Contrato: comandos de `database/` y `backend/`

Todos los mensajes van en español. Ninguno muestra contraseñas, llaves ni URLs de conexión con
credenciales. Un comando que termina bien devuelve código de salida 0 y uno que falla devuelve 1.

## `npm run db:create-admin -- --env <archivo>` (en `database/`)

Crea el administrador de producción (historia 2, research R-09).

| Paso | Comportamiento |
|---|---|
| 1 | Sin `--env`: "Indica el archivo de conexión de producción con --env, por ejemplo --env .env.production." Sale con 1 |
| 2 | El archivo no existe, o le falta o tiene vacía una clave `DB_*` exigida: "Faltan variables de conexión en <archivo>: DB_PASSWORD, ..." Sale con 1, **sin usar `database/.env`** |
| 3 | La terminal no permite ocultar lo que se escribe: "Esta terminal no permite ocultar la contraseña. Ejecuta el comando en PowerShell o CMD." Sale con 1 |
| 4 | Muestra `Base de destino: <host>:<puerto>/<base>` y pide "Escribe el nombre de la base para confirmar:". Si no coincide: "Operación cancelada." Sale con 1 |
| 5 | Si ya existe un administrador: "Ya existe un administrador; no se creó otro." Sale con 0 |
| 6 | Pide "Nombre:" y "Correo:". Valida el formato del correo |
| 7 | Pide "Contraseña:" y "Repite la contraseña:" sin eco. Si no cumple `checkProductionPassword`, muestra el mensaje de la regla y vuelve a pedirla, hasta 3 intentos |
| 8 | Crea la cuenta con bcrypt: "Administrador de producción creado: <correo>". Sale con 0 |

Nunca acepta la contraseña como argumento ni la lee de variables o archivos.

## `npm run db:seed` (en `database/`, existente)

Sin cambios fuera de producción. Con `NODE_ENV=production`, aplica `checkProductionPassword` a
`ADMIN_PASSWORD`, de modo que `Admin1234` se rechaza.

## `npm run db:backup -- [--env <archivo>] [--out <carpeta>]` (en `database/`)

Genera un respaldo (historia 4, research R-07).

| Situación | Comportamiento |
|---|---|
| Sin `--env` | Usa `database/.env` (desarrollo) |
| Con `--env` | Carga solo ese archivo, con la misma validación de `create-admin` |
| `--out` dentro del repositorio | "No se puede guardar el respaldo dentro del repositorio: <ruta>. Usa una carpeta fuera, por ejemplo ~/gymaccess-respaldos." Sale con 1 sin escribir nada |
| Sin `--out` | `~/gymaccess-respaldos` (la crea si no existe) |
| Base inaccesible | "No se pudo conectar a la base de datos: <código de error de mysql2>." Sale con 1, sin archivo |
| Error a la mitad | Borra el `.parcial`: "El respaldo no se completó; no se guardó ningún archivo." Sale con 1 |
| Éxito | "Respaldo guardado: <ruta completa> (<n> tablas, <m> filas)." Sale con 0 |

## `npm run db:restore -- --file <respaldo> --target <base> [--env <archivo>] [--replace]` (en `database/`)

Restaura un respaldo (historia 4, research R-08).

| Situación | Comportamiento |
|---|---|
| Falta `--file` o `--target` | Explica el uso. Sale con 1 |
| `--target` inválido | "El nombre de la base solo puede tener letras, números y guiones bajos (máximo 64)." Sale con 1 |
| `--target` igual a `DB_NAME` o a la base de pruebas | "No se puede restaurar sobre la base de la aplicación ni la de pruebas. Usa una base nueva, por ejemplo gym_access_restore." Sale con 1 |
| El archivo no es un respaldo de GymAccess | "El archivo no es un respaldo de GymAccess." Sale con 1 |
| El destino tiene tablas y falta `--replace` | "La base <base> ya tiene <n> tablas. Agrega --replace para reemplazarlas." Sale con 1 |
| Una sentencia falla | "Falló la sentencia <n> (tabla <tabla>): <mensaje de MySQL>." Sale con 1 |
| Filas distintas | "La tabla <tabla> tiene <x> filas y el respaldo indicaba <y>." Sale con 1 |
| Texto dañado | Lista los campos dañados, como `db:check-encoding`. Sale con 1 |
| Éxito | "Restauración completa en <base>: <n> tablas, <m> filas, sin texto dañado." Sale con 0 |

## `npm run measure:access` (en `backend/`)

Mide el percentil 95 de la identificación facial en el servidor (SC-005, research R-11). Se ejecuta
con `railway ssh` dentro del contenedor.

| Situación | Comportamiento |
|---|---|
| Sin rostros registrados | "No hay rostros activos para medir." Sale con 1 |
| Éxito | "Rostros en caché: <n>. Intentos: 200. Mediana: <x> ms. Percentil 95: <y> ms." Sale con 0 |

No inserta accesos ni registros de auditoría, ni imprime descriptores o datos de clientes.

## `npm run db:migrate` (en `database/`, existente)

Sin cambios. En Railway se ejecuta como `preDeployCommand`. Si sale con 1, Railway no publica la
versión nueva (R-02).
