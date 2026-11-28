# Modelo de datos (Fase 1): Aviso de privacidad y consentimientos

**Feature**: `006-privacidad-consentimientos` · **Migración**: `database/migrations/008_consentimientos.sql`

La migración no modifica las migraciones 001 a 007 (principio IV). Todas las tablas usan InnoDB y
`utf8mb4_unicode_ci`.

## 1. `avisos_privacidad` (nueva)

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `version` | `VARCHAR(20)` | PK | Identificador visible: `1.0`, `2.0`… y la especial `previa` |
| `vigente_desde` | `DATETIME` | `NULL` solo para `previa`; `UNIQUE` | Momento desde el que la versión es la vigente |
| `texto` | `MEDIUMTEXT` | `NOT NULL` | Texto plano; títulos con `## `; marcadores `{{RESPONSABLE_NOMBRE}}` y `{{RESPONSABLE_DOMICILIO}}` |
| `creado_en` | `DATETIME` | `DEFAULT CURRENT_TIMESTAMP` | Momento en que se publicó la fila |

- **Versión vigente**: `SELECT ... WHERE vigente_desde <= NOW() ORDER BY vigente_desde DESC LIMIT 1`.
- **Datos iniciales**:
  - `1.0`, con `vigente_desde = '2026-11-28 00:00:00'` y el texto completo. Secciones: responsable;
    datos que se recaban; datos biométricos y su finalidad exclusiva de control de acceso;
    finalidades; transferencias (ninguna); conservación; derechos y revocación del consentimiento
    biométrico en recepción; cambios al aviso.
  - `previa`, con `vigente_desde = NULL` y el texto "Consentimiento otorgado con la casilla del
    registro facial antes de la publicación del aviso de privacidad (Sprint 2)."
- Las filas no se modifican ni se borran. Una versión nueva se publica con otra migración.

## 2. `consentimientos` (nueva)

| Columna | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id_consentimiento` | `INT UNSIGNED` | PK, `AUTO_INCREMENT` | |
| `id_cliente` | `INT UNSIGNED` | `NULL`, FK → `clientes` `RESTRICT` | Titular cliente |
| `id_usuario` | `INT UNSIGNED` | `NULL`, FK → `usuarios` `RESTRICT` | Titular del personal |
| `tipo` | `ENUM('datos_personales','datos_biometricos')` | `NOT NULL` | |
| `version` | `VARCHAR(20)` | `NOT NULL`, FK → `avisos_privacidad.version` | Versión aceptada |
| `estado` | `ENUM('vigente','reemplazado','revocado')` | `NOT NULL DEFAULT 'vigente'` | |
| `aceptado_en` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | |
| `registrado_por` | `INT UNSIGNED` | `NOT NULL`, FK → `usuarios` | Quién marcó la casilla; para el personal, el propio usuario |
| `reemplazado_en` | `DATETIME` | `NULL` | Cuando se aceptó otra versión |
| `revocado_en` | `DATETIME` | `NULL` | |
| `revocado_por` | `INT UNSIGNED` | `NULL`, FK → `usuarios` | |
| `motivo_revocacion` | `VARCHAR(255)` | `NULL` | De 3 a 255 caracteres, validado en el backend |
| `id_cliente_vigente` | `INT UNSIGNED` | generada `STORED`: `IF(estado = 'vigente', id_cliente, NULL)` | Para la unicidad |
| `id_usuario_vigente` | `INT UNSIGNED` | generada `STORED`: `IF(estado = 'vigente', id_usuario, NULL)` | Para la unicidad |

**Restricciones**

- `CHECK ((id_cliente IS NULL) <> (id_usuario IS NULL))`: exactamente un titular.
- `CHECK (id_usuario IS NULL OR tipo = 'datos_personales')`: el personal no tiene consentimiento
  biométrico.
- `CHECK ((estado = 'revocado') = (revocado_en IS NOT NULL AND revocado_por IS NOT NULL AND
  motivo_revocacion IS NOT NULL))`.
- `CHECK (estado <> 'revocado' OR tipo = 'datos_biometricos')`: solo se revoca el biométrico
  (FR-011).
- `UNIQUE (id_cliente_vigente, tipo)` y `UNIQUE (id_usuario_vigente, tipo)`: como máximo un
  consentimiento vigente por titular y tipo.
- Índices: `(id_cliente, aceptado_en)` y `(id_usuario, aceptado_en)` para el historial.

**Datos iniciales** (research R-07): un consentimiento `datos_biometricos`, versión `previa`,
`vigente`, por cada cliente con al menos una fila en `rostros`. Toma `aceptado_en =
MAX(rostros.creado_en)` y `registrado_por` del rostro más reciente.

### Transiciones de estado

```text
           aceptar otra versión
 vigente ───────────────────────────► reemplazado   (se crea uno nuevo vigente)
    │
    │ revocar (solo datos_biometricos, solo administrador)
    ▼
 revocado                                          (se puede crear uno nuevo vigente después)
```

`reemplazado` y `revocado` son finales.

### Estado mostrado (derivado, no se guarda)

| Condición | `estado_visible` |
|---|---|
| Existe vigente y `version` = versión vigente | `vigente` |
| Existe vigente de otra versión | `por_actualizar` |
| No hay vigente y el más reciente es `revocado` | `revocado` |
| No hay ninguno | `sin_consentimiento` |

"Consentimiento pendiente" en la lista de clientes significa que el estado de
`datos_personales` no es `vigente`.

## 3. Cambios en tablas existentes

- **`rostros`**: sin cambios de esquema. La revocación hace `DELETE` de todas sus filas del cliente
  (research R-01). Ninguna tabla la referencia con llave foránea. `consentimiento` se conserva por
  compatibilidad.
- **`clientes`, `usuarios`, `accesos`, `pagos`, `membresias`**: sin cambios.
- **`auditoria`**: sin cambios de esquema; acciones nuevas en `AUDIT_ACTIONS`:

| Acción | `entidad` / `id_registro` | Descripción (sin datos biométricos) |
|---|---|---|
| `consentimiento.datos_personales.aceptar` | `consentimientos` / id | `Cliente N; aviso X` |
| `consentimiento.biometrico.aceptar` | `consentimientos` / id | `Cliente N; aviso X` |
| `aviso.aceptar_personal` | `consentimientos` / id | `Usuario N; aviso X` |
| `consentimiento.biometrico.revocar` | `consentimientos` / id | `Cliente N; motivo: …` |
| `rostro.eliminar` | `clientes` / id_cliente | `Información facial eliminada; registros: K` |

## 4. Reglas de validación (backend)

| Regla | Dónde | Error |
|---|---|---|
| Alta sin `acepta_aviso: true` | `POST /clients` | 400 `CONSENT_REQUIRED` "El cliente debe aceptar el aviso de privacidad." |
| `version_aviso` distinta de la vigente | alta, modificación, biométrico, personal | 400 `PRIVACY_NOTICE_OUTDATED` "El aviso de privacidad cambió; revisa la versión vigente." |
| Rostro sin biométrico vigente de la versión vigente | `PUT /clients/:id/face` | 400 `CONSENT_REQUIRED` "El cliente no ha autorizado el tratamiento de sus datos biométricos." |
| Biométrico sin datos personales vigente (cualquier versión) | `POST /clients/:id/consents/biometric` | 400 `CONSENT_REQUIRED` "El cliente debe aceptar primero el aviso de privacidad." |
| Biométrico para un cliente inactivo | ídem | 422 `BUSINESS_RULE` "El cliente está inactivo." |
| Motivo de revocación fuera de 3 a 255 caracteres | revocación | 400 `VALIDATION_ERROR` |
| Revocar sin biométrico vigente | revocación | 409 `CONFLICT` "El cliente no tiene un consentimiento biométrico vigente." |
| Personal sin aceptación vigente | toda la API autenticada salvo las excepciones | 403 `PRIVACY_NOTICE_PENDING` "Debes aceptar el aviso de privacidad para continuar." |
