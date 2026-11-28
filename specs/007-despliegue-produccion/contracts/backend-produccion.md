# Contrato: comportamiento del backend y del frontend en producción

## Arranque del backend (`backend/src/config/env.js`)

Las reglas nuevas solo aplican con `NODE_ENV=production`. Fuera de producción, el arranque es el
de la feature 005.

| Condición | Salida en `stderr` | Código |
|---|---|---|
| Falta o está vacía `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME` o `PRIVACY_CONTROLLER_ADDRESS` (junto con las ya obligatorias) | `Faltan variables de entorno obligatorias: <NOMBRES>. Revisa backend/.env.` | 1 |
| `CORS_ORIGIN` no es URL, no usa `https://` o apunta a `localhost`, `127.0.0.1` o `::1` | `CORS_ORIGIN debe ser la URL HTTPS del frontend desplegado, sin localhost. Revisa backend/.env.` | 1 |
| `CORS_ORIGIN` con barra final | Arranca y usa el origen sin la barra | — |

Ningún mensaje incluye el valor de una variable.

## CORS

Con `CORS_ORIGIN=https://gymaccess.vercel.app`:

| Encabezado `Origin` de la solicitud | `Access-Control-Allow-Origin` de la respuesta |
|---|---|
| `https://gymaccess.vercel.app` | `https://gymaccess.vercel.app` |
| `https://otra.vercel.app` o `http://localhost:5173` | Distinto del origen solicitado, así que el navegador bloquea la respuesta |

## `POST /api/auth/login`

Sin cambios fuera de producción. En producción:

| Contraseña enviada | Respuesta |
|---|---|
| `Admin1234`, `admin1234` u otra variante de mayúsculas, aunque la cuenta tenga esa contraseña | `401` con el mismo cuerpo de credenciales inválidas de siempre |
| Cualquier otra | Comportamiento actual |

## `POST /api/users` y `PATCH /api/users/:id`

En producción, si `password` es `admin1234` en cualquier combinación de mayúsculas:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "field": "password", "message": "Esa contraseña no está permitida en producción." }] } }
```

Se usa la forma de `details` que ya tienen las respuestas `VALIDATION_ERROR` del proyecto.

## `GET /api/health` (existente)

Responde `200` sin autenticación. Railway lo usa como comprobación de salud.

## Hora de las conexiones (`backend/src/config/db.js`)

Cada conexión nueva del pool ejecuta `SET time_zone = '<±HH:MM>'`, con el desfase actual de
`APP_TIMEZONE` (research R-05). `NOW()` y `CURRENT_TIMESTAMP` dan la hora del gimnasio en cualquier
servidor.

## Frontend en Vercel (`frontend/vercel.json`)

| Ruta solicitada | Respuesta |
|---|---|
| `/`, `/login`, `/clients/5`, `/privacy`, `/privacy/accept` y cualquier ruta de React | `index.html` (200) |
| `/assets/<archivo>` existente | El archivo |
| `/models/<archivo>` existente | El archivo |
| `/models/<archivo>` inexistente | `404` (no `index.html`) |

## Railway (`railway.json` en la raíz)

| Clave | Valor |
|---|---|
| `build.builder` | `RAILPACK` |
| `build.buildCommand` | `npm ci --prefix database && npm ci --prefix backend` |
| `deploy.preDeployCommand` | `npm run db:migrate --prefix database` |
| `deploy.startCommand` | `npm start --prefix backend` |
| `deploy.healthcheckPath` | `/api/health` |
| `deploy.numReplicas` | `1` |
| `deploy.restartPolicyType` | `ON_FAILURE` |
