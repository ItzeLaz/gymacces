# Contrato de API: Aviso de privacidad y consentimientos

**Feature**: `006-privacidad-consentimientos` · Base: `/api` · Formato de error existente:
`{ "error": { "code", "message", "details?" } }`

Las respuestas nunca incluyen información facial ni la similitud de reconocimiento (FR-020).

## Códigos de error nuevos

| Código | HTTP | Cuándo |
|---|---|---|
| `CONSENT_REQUIRED` | 400 | Falta el consentimiento que exige la operación |
| `PRIVACY_NOTICE_OUTDATED` | 400 | La `version_aviso` enviada no es la vigente |
| `PRIVACY_NOTICE_PENDING` | 403 | Usuario del personal sin aceptación de la versión vigente |

## Bloqueo del personal (todas las rutas autenticadas)

Si el usuario tiene rol `administrador`, `recepcionista` o `entrenador` y no ha aceptado la versión
vigente, toda ruta autenticada responde:

```json
403 { "error": { "code": "PRIVACY_NOTICE_PENDING", "message": "Debes aceptar el aviso de privacidad para continuar." } }
```

Excepciones: `GET /privacy-notice` (pública), `GET /auth/me` y `POST /privacy-notice/acceptance`.
El rol `cliente` nunca se bloquea.

---

## GET /privacy-notice — público

`200`

```json
{ "data": {
    "version": "1.0",
    "vigente_desde": "2026-11-28T06:00:00.000Z",
    "texto": "## Responsable\n\nGimnasio Ejemplo, con domicilio en …",
    "responsable_configurado": true
} }
```

Los marcadores del responsable ya vienen sustituidos. Si falta la configuración, se sustituyen por
`[Responsable por configurar]` y `responsable_configurado` es `false`.

## POST /privacy-notice/acceptance — administrador, recepcionista, entrenador

Body: `{ "version": "1.0" }`

- `201` → `{ "data": { "version": "1.0", "aceptado_en": "…" } }`. El consentimiento anterior del
  usuario, si existe, pasa a `reemplazado`.
- `400 PRIVACY_NOTICE_OUTDATED` si la versión no es la vigente.
- Si el usuario ya aceptó la versión vigente, responde `200` con la aceptación existente (operación
  idempotente).
- `403` para el rol `cliente`.

## GET /auth/me y POST /auth/login — cambio

Agregan al usuario: `"aviso_pendiente": true|false`. Para el rol cliente siempre es `false`.

---

## POST /clients — cambio (administrador, recepcionista)

Body actual más:

```json
{ "acepta_aviso": true, "version_aviso": "1.0" }
```

- `201`: el cliente se crea y el consentimiento `datos_personales` se registra en la misma
  transacción, con auditoría `consentimiento.datos_personales.aceptar`.
- `400 CONSENT_REQUIRED` si `acepta_aviso` falta o es `false`. No se crea el cliente.
- `400 VALIDATION_ERROR` si `acepta_aviso` llega con un valor que no es booleano (por ejemplo
  `"si"`).
- `400 PRIVACY_NOTICE_OUTDATED` si la versión no es la vigente.

## PATCH /clients/:id — cambio (administrador, recepcionista)

Acepta los mismos dos campos, opcionales (Clarifications, pregunta 2):

- Con `acepta_aviso: true`, se guardan los cambios y se registra el consentimiento en la misma
  transacción. Si ya tiene uno vigente de la versión vigente, no se registra otro.
- Sin ellos, se guardan los cambios y el cliente sigue pendiente.
- Un `acepta_aviso: true` solo (sin otros campos) es válido.

## GET /clients/:id — cambio

Para el administrador y el recepcionista agrega:

```json
"consentimientos": {
  "datos_personales":  { "estado": "vigente", "version": "1.0", "aceptado_en": "…" },
  "datos_biometricos": { "estado": "por_actualizar", "version": "previa", "aceptado_en": "…" }
}
```

`estado` toma uno de estos valores: `vigente`, `por_actualizar`, `revocado` o
`sin_consentimiento`. Con `sin_consentimiento`, `version` y `aceptado_en` son `null`. El entrenador
no recibe este campo.

## GET /clients?consentimiento=pendiente — cambio

Filtro nuevo, opcional: solo los clientes cuyo `datos_personales` no está en `vigente`. Cualquier
otro valor de `consentimiento` devuelve `400 VALIDATION_ERROR`. Lo usan el administrador y el
recepcionista; el entrenador recibe `403` si envía el parámetro.

---

## POST /clients/:id/consents/biometric — administrador, recepcionista

Body: `{ "version": "1.0" }`

- `201` → `{ "data": { "estado": "vigente", "version": "1.0", "aceptado_en": "…" } }`. Un vigente
  anterior (por ejemplo `previa`) pasa a `reemplazado`. Auditoría
  `consentimiento.biometrico.aceptar`.
- `200` con el existente si ya tenía uno vigente de la versión vigente.
- `400 CONSENT_REQUIRED` "El cliente debe aceptar primero el aviso de privacidad." si no tiene
  `datos_personales` vigente.
- `400 PRIVACY_NOTICE_OUTDATED`, `404` si el cliente no existe, `422 BUSINESS_RULE` si está
  inactivo, y `403` para los demás roles.

## POST /clients/:id/consents/biometric/revocation — solo administrador

Body: `{ "motivo": "El cliente solicitó la cancelación de sus datos biométricos." }`

En una sola transacción:

1. Bloquea el cliente.
2. Marca el consentimiento vigente como `revocado`.
3. Ejecuta `DELETE` de todas las filas de `rostros` del cliente.
4. Registra en la auditoría `consentimiento.biometrico.revocar` y `rostro.eliminar`.

Después del commit, retira al cliente de la caché de rostros.

- `200` → `{ "data": { "estado": "revocado", "revocado_en": "…", "registros_faciales_eliminados": 2 } }`
- `400 VALIDATION_ERROR` si el motivo tiene menos de 3 o más de 255 caracteres.
- `409 CONFLICT` "El cliente no tiene un consentimiento biométrico vigente.".
- `404` si el cliente no existe.
- `403` para el recepcionista, el entrenador y el cliente.

## GET /clients/:id/consents — solo administrador

`200` → historial del más reciente al más antiguo:

```json
{ "data": [
  { "id_consentimiento": 7, "tipo": "datos_biometricos", "version": "1.0", "estado": "revocado",
    "aceptado_en": "…", "registrado_por": { "id_usuario": 2, "nombre": "Recepción" },
    "revocado_en": "…", "revocado_por": { "id_usuario": 1, "nombre": "Administración" },
    "motivo_revocacion": "…" }
] }
```

`403` para los demás roles y `404` si el cliente no existe.

---

## PUT /clients/:id/face — cambio de regla, no de forma

Sigue recibiendo `{ consentimiento: true, version_modelo, muestras }`. Ahora además exige un
consentimiento biométrico vigente **de la versión vigente** (research R-08). Sin él, responde
`400 CONSENT_REQUIRED` "El cliente no ha autorizado el tratamiento de sus datos biométricos." y no
guarda nada.

## POST /access/attempts — sin cambios de contrato

Un cliente revocado ya no está en la caché ni en `rostros`, así que el intento se registra como
`rechazado` con motivo `rostro_no_identificado`.
