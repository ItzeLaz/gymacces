---

description: "Lista de tareas de la feature 006: aviso de privacidad y consentimiento de datos personales"
---

# Tareas: Aviso de privacidad y consentimiento de datos personales

**Entrada**: documentos de diseño en `specs/006-privacidad-consentimientos/`

**Prerrequisitos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md),
[quickstart.md](./quickstart.md)

**Pruebas**: se incluyen porque la constitución (principio II) exige una prueba automática por cada
regla de negocio del backend y `npm test` en verde antes de cada commit de implementación.
- Cada tarea de prueba se escribe **antes** de su implementación y se comprueba en rojo.
- Backend con `node:test` y `supertest`; frontend con Vitest y Testing Library.
- Nombres de pruebas y mensajes de aserción en español.

**Organización**: por historia de usuario, en el orden de prioridad del spec:

1. US1 (P1): aviso público.
2. US2 (P1): consentimiento de datos personales en el alta y la modificación.
3. US3 (P1): consentimiento biométrico antes del registro facial.
4. US4 (P1): revocación con eliminación física de la información facial.
5. US5 (P2): aceptación del aviso por el personal.
6. US6 (P2): consulta de consentimientos, historial y filtro.

**Plazo**: la entrega es el lunes 2026-11-30. Las fases 1 a 6 (P1) son el mínimo entregable; las
fases 7 y 8 (P2) siguen después.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin dependencias pendientes).
- **[US1]…[US6]**: historia de usuario de `spec.md`.
- **US2-3** = historia 2, criterio de aceptación 3 del spec.
- Cada tarea indica el archivo que toca, **Atiende** (criterio, FR-xxx o R-xx) y **Verificación**.

## Convenciones obligatorias para todas las tareas

- **Backend**:
  - ES Modules con extensión `.js`.
  - SQL solo en `backend/src/models/`, con `execute(sql, params)` y consultas parametrizadas.
  - Reglas en `backend/src/services/`; controladores delgados.
  - Respuestas con `sendData` y `sendList` de `utils/response.js`; errores con `utils/AppError.js`.
- **Transacciones**: toda operación que cree o cambie un consentimiento usa `withTransaction` y
  bloquea primero la fila del titular (`clientModel.lockById` o el usuario con `FOR UPDATE`).
  También registra la auditoría con la misma conexión (`record(connection, …)`, research R-06).
- **Mensajes**: se copian textualmente de [contracts/api.md](./contracts/api.md) y de
  [data-model.md](./data-model.md) sección 4. Las pruebas comparan el texto exacto.
- **Tiempo**: `NOW()` se usa solo para elegir la versión vigente (`vigente_desde <= NOW()`) y en los
  `DEFAULT CURRENT_TIMESTAMP`, con el mismo reloj de la base que ya usan `rostros` y `auditoria`.
- **Datos sensibles**: ninguna consulta nueva selecciona `descriptor_cifrado`, `iv`, `auth_tag`,
  `accesos.similitud`, `usuarios.password` ni tokens (FR-020). La única lectura de columnas
  biométricas sigue siendo `listActiveEncrypted` de `face.model.js`.
- **Dependencias**: ninguna nueva (research R-09).
- **Base de desarrollo**: solo `npm run db:migrate`. **Nunca `db:reset` en `gym_access`.**
- **Antes de cada commit de implementación**: `cd backend && npm test` en verde; si se tocó
  `frontend/`, también `cd frontend && npm test`.

---

## Fase 1: Configuración inicial

- [X] T001 Ejecutar `cd backend && npm test` y `cd frontend && npm test` en la rama
  `006-privacidad-consentimientos`, antes de cambiar código, y anotar en el mensaje del primer commit de implementación la línea base (pruebas aprobadas en cada
  carpeta). **Atiende**: principio II. **Verificación**: 0 fallidas en ambas carpetas.
- [X] T002 [P] Agregar a `backend/.env.example` las variables opcionales `PRIVACY_CONTROLLER_NAME`
  y `PRIVACY_CONTROLLER_ADDRESS`, sin valores, con la descripción en español "Nombre (o domicilio)
  del responsable que aparece en el aviso de privacidad; si falta, se muestra [Responsable por
  configurar]". **Atiende**: FR-003, R-04. **Verificación**: revisión; sin valores sensibles.

---

## Fase 2: Fundamentos (prerrequisitos que bloquean todo)

**Propósito**: tablas, versión inicial del aviso, modelos base, errores, auditoría y helpers de
prueba. Ninguna historia empieza antes de terminar esta fase.

- [X] T003 Escribir en `backend/tests/database.test.js` la prueba
  `la_migracion_008_crea_avisos_y_consentimientos_con_sus_restricciones`. Comprueba:
  - Las tablas `avisos_privacidad` y `consentimientos` existen.
  - Hay filas `1.0` (con `vigente_desde` no nulo) y `previa` (con `vigente_desde` nulo).
  - Un `INSERT` con `id_cliente` e `id_usuario` a la vez falla por `CHECK`.
  - Dos consentimientos `vigente` del mismo cliente y tipo fallan por el índice único.
  - Un consentimiento `datos_biometricos` con `id_usuario` falla.
  - Un `UPDATE` que pasa a `revocado` un consentimiento `datos_personales` falla por el `CHECK`
    (FR-011).

  **Atiende**: FR-002, FR-005, FR-022, data-model 1 y 2. **Verificación**: la prueba falla antes de
  T004.
- [X] T004 Crear `database/migrations/008_consentimientos.sql` según
  [data-model.md](./data-model.md):
  - Tabla `avisos_privacidad`: `version VARCHAR(20)` PK, `vigente_desde DATETIME NULL UNIQUE`,
    `texto MEDIUMTEXT NOT NULL` y `creado_en`.
  - Tabla `consentimientos` con todas las columnas, las columnas generadas `STORED`
    `id_cliente_vigente` e `id_usuario_vigente`, los cuatro `CHECK`, los dos índices únicos, los dos
    índices de historial y las llaves foráneas `RESTRICT` a `clientes`, `usuarios` y
    `avisos_privacidad`.
  - Fila `1.0` con `vigente_desde = '2026-11-28 00:00:00'` y el texto completo en español. Usa
    títulos `## ` y los marcadores `{{RESPONSABLE_NOMBRE}}` y `{{RESPONSABLE_DOMICILIO}}`, con las
    secciones de data-model 1. La sección de datos biométricos dice que se usan **solo** para
    identificar al cliente en el punto de acceso y que se eliminan de forma permanente al revocar el
    consentimiento en recepción.
  - Fila `previa` con `vigente_desde = NULL` y el texto de data-model 1.
  - `INSERT ... SELECT` de un consentimiento `datos_biometricos`, `previa`, `vigente`, por cada
    cliente con al menos una fila en `rostros`, con `aceptado_en = MAX(creado_en)` y
    `registrado_por` del rostro más reciente.

  El archivo debe estar en UTF-8 y no modificar las migraciones 001 a 007. **Atiende**: FR-002,
  FR-021, FR-022, R-03, R-07. **Verificación**: T003 pasa; `cd database && npm run db:migrate &&
  npm run db:check-encoding` en `gym_access` termina sin errores.
- [X] T005 [P] Agregar a `backend/src/utils/AppError.js` las fábricas:
  - `consentRequired(message)` → 400 `CONSENT_REQUIRED`.
  - `noticeOutdated()` → 400 `PRIVACY_NOTICE_OUTDATED`, "El aviso de privacidad cambió; revisa la
    versión vigente.".
  - `noticePending()` → 403 `PRIVACY_NOTICE_PENDING`, "Debes aceptar el aviso de privacidad para
    continuar.".

  **Atiende**: contrato, códigos de error. **Verificación**: usadas por las pruebas de las fases
  siguientes.
- [X] T006 [P] Agregar a `AUDIT_ACTIONS` de `backend/src/services/audit.service.js` las acciones de
  data-model 3:
  - `CONSENT_PERSONAL_ACCEPT: 'consentimiento.datos_personales.aceptar'`
  - `CONSENT_BIOMETRIC_ACCEPT: 'consentimiento.biometrico.aceptar'`
  - `NOTICE_STAFF_ACCEPT: 'aviso.aceptar_personal'`
  - `CONSENT_BIOMETRIC_REVOKE: 'consentimiento.biometrico.revocar'`
  - `FACE_DELETE: 'rostro.eliminar'`

  **Atiende**: FR-019. **Verificación**: revisión.
- [X] T007 Crear `backend/src/models/privacyNotice.model.js` con:
  - `findCurrent(connection = pool)`: versión de mayor `vigente_desde` que sea `<= NOW()`; nunca
    `previa`.
  - `findByVersion(version, connection)`.

  **Atiende**: FR-001, R-03. **Verificación**: pruebas de US1.
- [X] T008 Crear `backend/src/models/consent.model.js` con:
  - `findCurrentByClient(idCliente, tipo, connection)`
  - `findCurrentByUser(idUsuario, connection)`
  - `findLatestByClient(idCliente, tipo, connection)`
  - `lockCurrentByClient(idCliente, tipo, connection)` (`FOR UPDATE`)
  - `insert({ id_cliente, id_usuario, tipo, version, registrado_por }, connection)`
  - `markReplaced(id, connection)`: `estado = 'reemplazado'`, `reemplazado_en = NOW()`.
  - `revoke(id, { revocado_por, motivo }, connection)`

  Ninguna selecciona columnas de otras tablas salvo el nombre de los usuarios. **Atiende**: FR-005,
  R-06. **Verificación**: pruebas de US2 a US4.
- [X] T009 Crear `backend/src/services/consents.service.js` con:
  - `visibleState(vigente, ultimo, versionVigente)`, que devuelve `vigente`, `por_actualizar`,
    `revocado` o `sin_consentimiento` según la tabla de data-model 2.
  - `acceptForClient(connection, idCliente, tipo, version, user)`:
    - Si la `version` no es la vigente, lanza `noticeOutdated()`.
    - Si ya hay un vigente de esa versión, lo devuelve sin crear otro.
    - Si hay un vigente de otra versión, lo marca `reemplazado`.
    - Inserta el nuevo y registra la auditoría `CONSENT_PERSONAL_ACCEPT` o
      `CONSENT_BIOMETRIC_ACCEPT` con la descripción `Cliente N; aviso X`.

  Recibe una conexión ya abierta para usarse dentro de otras transacciones. **Atiende**: FR-005,
  FR-010, R-06. **Verificación**: prueba unitaria `T010`.
- [X] T010 [P] Escribir `backend/tests/consent-state.unit.test.js` con
  `el_estado_visible_distingue_vigente_por_actualizar_revocado_y_sin_consentimiento`, que cubre las
  cuatro filas de data-model 2. **Atiende**: FR-010, US6-1. **Verificación**: falla antes de T009
  y pasa después.
- [X] T011 Modificar `backend/tests/helpers/db.js`:
  - `createUser` registra por omisión, con inserción directa, un consentimiento `datos_personales`
    vigente de la versión vigente para los roles `administrador`, `recepcionista` y `entrenador`.
    Se desactiva con `{ aceptaAviso: false }`.
  - Helpers nuevos `grantPersonalConsent(idCliente, { version } = {})` y
    `grantBiometricConsent(idCliente, { version } = {})`, que insertan directamente (por omisión, la
    versión vigente).
  - `publishNoticeVersion(version, vigenteDesde)`, que inserta una versión nueva para las pruebas de
    cambio de versión. Si no se pasa `vigenteDesde`, usa `DATE_SUB(NOW(), INTERVAL 1 SECOND)`:
    debe quedar **posterior** a la `1.0` (vigente desde `2026-11-28 00:00:00`). Por eso las pruebas
    nunca usan fechas fijas ni "ayer", que el 28 y el 29 de noviembre serían anteriores a la `1.0`.
    Para "fecha futura" se pasa `DATE_ADD(NOW(), INTERVAL 1 DAY)`.
    - Devuelve una función `unpublish()` que borra la versión y los consentimientos que la
      referencian (solo en la base de prueba). Las pruebas que publican versiones la llaman en
      `afterEach`, así la siguiente prueba vuelve a ver la `1.0` como vigente.
    - Cada prueba usa un número de versión distinto (`2.0`, `2.1`, `2.2`…) para no chocar con la
      llave primaria `version` ni con el `UNIQUE` de `vigente_desde`. Si una prueba publica dos
      versiones, pasa fechas explícitas distintas.

  **Atiende**: R-05 (impacto en pruebas). **Verificación**: `npm test` del backend sigue en verde
  (la migración 008 aún no bloquea nada).

**Punto de control**: migración aplicada en `gym_access_test` y `gym_access`; `npm test` en verde.
Commit `feat(consents): agregar migración 008, modelos y base de consentimientos (T001-T011)`.

---

## Fase 3: Historia de usuario 1 — Consulta pública del aviso de privacidad (Prioridad: P1) 🎯 MVP

**Objetivo**: cualquiera puede leer el aviso vigente con su versión y el responsable.

**Prueba independiente**: abrir `/privacy` sin sesión y ver texto, versión y fecha; enlaces en el
inicio de sesión, el pie, el alta y el registro facial.

### Pruebas de la historia 1

- [X] T012 [P] [US1] Escribir `backend/tests/privacy-notice.test.js` con:
  - `el_aviso_vigente_se_consulta_sin_autenticacion`: `GET /api/privacy-notice` responde 200 con
    `version: '1.0'`, `vigente_desde` y `texto`, sin cabecera `Authorization` (US1-1).
  - `el_aviso_sustituye_los_datos_del_responsable`: con `PRIVACY_CONTROLLER_NAME` y `_ADDRESS`
    asignados en `process.env` dentro de la prueba (y restaurados al terminar), el texto los contiene, no tiene `{{` y `responsable_configurado` es `true` (US1-6).
  - `sin_responsable_configurado_muestra_el_marcador`: el texto contiene
    "[Responsable por configurar]" y `responsable_configurado` es `false` (US1-7).
  - `el_aviso_vigente_es_la_version_publicada_mas_reciente`: tras `publishNoticeVersion('2.0')`
    (fecha por omisión, un segundo antes de ahora) responde `2.0`; con fecha futura sigue `1.0`
    (FR-002).
  - `el_aviso_menciona_datos_biometricos_y_su_finalidad_de_acceso` (US1-8).

  **Atiende**: US1-1, US1-6 a US1-8, FR-001 a FR-003. **Verificación**: fallan antes de T014.
- [X] T013 [P] [US1] Escribir `frontend/src/tests/PrivacyNotice.test.jsx`:
  - `muestra_version_fecha_y_secciones_del_aviso`: las líneas `## ` se pintan como encabezados y el
    resto como párrafos, sin HTML interpretado.
  - `el_pie_y_el_inicio_de_sesion_enlazan_al_aviso`.

  **Atiende**: US1-1 a US1-3. **Verificación**: fallan antes de T016 y T017.

### Implementación de la historia 1

- [X] T014 [US1] Crear `backend/src/services/privacyNotice.service.js` con `getCurrentNotice()`,
  que sustituye los marcadores y calcula `responsable_configurado`.
  - Lee `process.env.PRIVACY_CONTROLLER_NAME` y `process.env.PRIVACY_CONTROLLER_ADDRESS` **en cada
    llamada**, con una función `controllerData()` del servicio. No los lee del objeto congelado
    `env` de `config/env.js`, que se evalúa una sola vez al importar.
  - Un valor vacío o solo con espacios cuenta como no configurado.
  - Así T012 prueba los dos casos en el mismo proceso: asigna las variables en la prueba y las
    restaura en `afterEach`. **Atiende**: FR-001, FR-003, R-04.
  **Verificación**: T012.
- [X] T015 [US1] Crear `backend/src/controllers/privacyNotice.controller.js` y
  `backend/src/routes/privacyNotice.routes.js` con `GET /` público. Montarlo en
  `backend/src/routes/index.js` como `/privacy-notice`. **Atiende**: FR-001. **Verificación**:
  T012 en verde.
- [X] T016 [P] [US1] Crear `frontend/src/api/privacyNotice.js` (`getPrivacyNotice`), el componente
  `frontend/src/components/NoticeText.jsx` (divide por líneas en blanco y pinta `## ` como `<h2>`;
  solo texto React) y la página pública `frontend/src/pages/PrivacyNotice.jsx`, con versión y
  "Vigente desde DD/MM/AAAA". Agregar la ruta `/privacy` fuera de las rutas protegidas en
  `frontend/src/App.jsx`. **Atiende**: US1-1. **Verificación**: T013.
- [X] T017 [US1] Agregar el enlace "Aviso de privacidad" (a `/privacy`, con `target="_blank"`) en
  `frontend/src/pages/Login.jsx` y en un `<footer className="app-footer">` de
  `frontend/src/components/Layout.jsx`, con su estilo en `frontend/src/styles/global.css`. Comprobar
  que `Navigation.test.jsx` sigue en verde. **Atiende**: US1-2, US1-3, FR-004. **Verificación**:
  T013 en verde.

**Punto de control**: commits `feat(privacy): publicar el aviso de privacidad vigente (T012-T015)`
y `feat(frontend): agregar página pública del aviso y enlaces (T016-T017)`.

---

## Fase 4: Historia de usuario 2 — Consentimiento de datos personales en el alta (Prioridad: P1)

**Objetivo**: ningún cliente nuevo se crea sin consentimiento; los existentes pueden regularizarse
al modificarlos sin bloquear la edición.

**Prueba independiente**: alta con y sin casilla, por la interfaz y por la API; modificación con y
sin casilla.

### Pruebas de la historia 2

- [X] T018 [P] [US2] Escribir `backend/tests/consents-clients.test.js` con:
  - `el_alta_con_aceptacion_registra_el_consentimiento_de_datos_personales`: fila con versión
    `1.0`, `registrado_por` del usuario y una entrada de auditoría
    `consentimiento.datos_personales.aceptar` (US2-2).
  - `el_alta_sin_aceptacion_responde_400_y_no_crea_el_cliente`: código `CONSENT_REQUIRED`, mensaje
    "El cliente debe aceptar el aviso de privacidad." y el conteo de `clientes` sin cambios (US2-3).
  - `el_alta_con_version_anterior_responde_400_aviso_cambio`: tras `publishNoticeVersion('2.0')`,
    enviar `version_aviso: '1.0'` da `PRIVACY_NOTICE_OUTDATED` (US2-4).
  - `si_falla_el_consentimiento_no_queda_el_cliente`: llamar directamente a
    `clientsService.createClient(datos, { acepta_aviso: true, version_aviso: '1.0' }, user, {
    acceptConsent: async () => { throw new Error('fallo simulado') } })`. Comprobar que:
    - La promesa se rechaza.
    - No existe ningún cliente con el correo de la prueba y el conteo de `clientes` no cambió.
    - No hay filas nuevas en `consentimientos` (US2-5).
  - `modificar_con_aceptacion_registra_el_consentimiento_junto_con_los_cambios` (US2-7).
  - `modificar_sin_aceptacion_guarda_los_cambios_y_el_cliente_sigue_pendiente` (US2-8).
  - `modificar_con_aceptacion_ya_vigente_no_duplica_el_consentimiento`.

  **Atiende**: US2-2 a US2-8, FR-006, FR-007. **Verificación**: fallan antes de T020 y T021.
- [X] T019 [P] [US2] Ajustar las pruebas que crean clientes por la API para enviar
  `acepta_aviso: true, version_aviso: '1.0'`:
  - `backend/tests/clients-write.test.js` (2 `POST`).
  - `backend/tests/encoding.test.js` (1 `POST`).

  No se quita ninguna aserción. **Atiende**: plan, "Cambios que afectan a features anteriores".
  **Verificación**: siguen en verde tras T020.

### Implementación de la historia 2

- [X] T020 [US2] En `backend/src/validators/clients.validator.js`:
  - `createClientRules`: `acepta_aviso` es opcional y, si llega, debe ser booleano ("La aceptación
    del aviso no es válida."). El validador **no** exige que sea `true`: el middleware `validate`
    siempre responde `VALIDATION_ERROR` y el contrato exige `CONSENT_REQUIRED`. La regla la aplica
    `clients.service.createClient` (T021).
  - `version_aviso`: texto de 1 a 20 caracteres.
  - `updateClientRules`: ambos campos opcionales; un cuerpo con solo `acepta_aviso: true` es
    válido.
  - Quitar los dos campos de los datos que llegan a `clientModel.create` y `clientModel.update`.

  **Atiende**: US2-3, FR-006. **Verificación**: T018.
- [X] T021 [US2] En `backend/src/services/clients.service.js`:
  - `createClient(datos, { acepta_aviso, version_aviso }, user, { acceptConsent } = {})`:
    - Si `acepta_aviso !== true`, lanza `consentRequired('El cliente debe aceptar el aviso de
      privacidad.')` antes de abrir la transacción.
    - Con `withTransaction`, crea el cliente y llama a `acceptConsent(connection, id,
      'datos_personales', version_aviso, user)`, que por omisión es
      `consentsService.acceptForClient`. Si falla cualquiera de los dos, no queda nada.
    - `acceptConsent` es inyectable solo para probar la reversión (T018). Es el patrón de opciones
      inyectables de la feature 005: no se usa `mock.method` sobre un `import * as`, que en ES
      Modules es de solo lectura.
  - `updateClient` hace lo mismo cuando llega `acepta_aviso: true`. Si no llega, guarda como antes.
  - `clientModel.create` y `clientModel.update` aceptan una conexión.
  - `clients.controller.js` pasa `req.user`.

  **Atiende**: US2-2, US2-5, US2-7, US2-8, FR-006, FR-007. **Verificación**: T018 y T019 en verde.
- [X] T022 [P] [US2] Escribir en `frontend/src/tests/ClientForm.test.jsx`:
  - `el_alta_mantiene_deshabilitado_guardar_sin_la_casilla_del_aviso` (US2-1).
  - `el_alta_envia_la_aceptacion_con_la_version_vigente`.
  - `la_modificacion_de_un_cliente_pendiente_muestra_el_aviso_y_la_casilla` (US2-6).
  - `la_modificacion_se_guarda_sin_marcar_la_casilla` (US2-8).

  **Atiende**: US2-1, US2-6, US2-8. **Verificación**: fallan antes de T023.
- [X] T023 [US2] En `frontend/src/pages/ClientForm.jsx`:
  - Cargar el aviso vigente con `getPrivacyNotice`.
  - Mostrar la casilla "El cliente leyó y acepta el aviso de privacidad (versión X)" y el enlace al
    aviso.
  - En el alta, deshabilitar Guardar sin la casilla.
  - En la modificación, si `consentimientos.datos_personales.estado` no es `vigente`, mostrar
    "Este cliente no ha aceptado el aviso de privacidad vigente" y la casilla sin marcar.
  - Enviar `acepta_aviso` y `version_aviso`.
  - Ante `PRIVACY_NOTICE_OUTDATED`, mostrar el mensaje y recargar la versión.

  **Atiende**: US2-1, US2-6, US1-4, casos límite. **Verificación**: T022 en verde.

**Punto de control**: commits `feat(consents): exigir consentimiento de datos personales en el alta
(T018-T021)` y `feat(frontend): pedir la aceptación del aviso en el formulario de clientes
(T022-T023)`.

---

## Fase 5: Historia de usuario 3 — Consentimiento biométrico antes del registro facial (Prioridad: P1)

**Objetivo**: la información facial solo se guarda con un consentimiento biométrico vigente de la
versión actual.

**Prueba independiente**: cámara bloqueada sin la casilla; `PUT /face` sin consentimiento responde
400.

### Pruebas de la historia 3

- [X] T024 [P] [US3] Escribir `backend/tests/consents-biometric.test.js` con:
  - `registrar_consentimiento_biometrico_crea_uno_independiente_del_de_datos_personales` (US3-2).
  - `registrar_rostro_sin_consentimiento_biometrico_responde_400_y_no_guarda`: código
    `CONSENT_REQUIRED`, mensaje "El cliente no ha autorizado el tratamiento de sus datos
    biométricos." y conteo de `rostros` sin cambios (US3-3).
  - `consentimiento_biometrico_sin_datos_personales_responde_400`: mensaje "El cliente debe aceptar
    primero el aviso de privacidad." (US3-4).
  - `con_consentimiento_previo_se_pide_uno_nuevo_antes_de_registrar_el_rostro`: con un
    consentimiento `previa`, el `PUT /face` responde 400; tras `POST .../consents/biometric` con
    `1.0`, el `previa` queda `reemplazado` y el registro procede (US3-5).
  - `con_consentimiento_vigente_actual_no_se_registra_otro`: el `POST` responde 200 con el
    existente (US3-6).
  - `consentimiento_biometrico_de_cliente_inactivo_responde_422`.
  - `entrenador_y_cliente_reciben_403_al_registrar_consentimiento_biometrico`.

  **Atiende**: US3-2 a US3-6, FR-008, FR-009. **Verificación**: fallan antes de T026 a T028.
- [X] T025 [P] [US3] Agregar `await grantPersonalConsent(id)` y `await grantBiometricConsent(id)`
  antes de cada registro facial por la API en:
  - `backend/tests/faces.test.js`
  - `backend/tests/face-cache.test.js`
  - `backend/tests/biometric-exposure.test.js`
  - `backend/tests/dashboard-security.test.js`
  - `backend/tests/permissions-sprint2.test.js`

  Sin quitar aserciones. **Atiende**: plan, "Cambios que afectan a features anteriores".
  **Verificación**: siguen en verde tras T026.

### Implementación de la historia 3

- [X] T026 [US3] En `backend/src/services/faces.service.js`, dentro de la transacción de
  `registerFace` y después de `clientModel.lockById`, exigir
  `consentModel.findCurrentByClient(id, 'datos_biometricos')` con `version` igual a la vigente. Si
  no, lanzar `consentRequired('El cliente no ha autorizado el tratamiento de sus datos
  biométricos.')`. El validador `faces.validator.js` no cambia (research R-08). **Atiende**: US3-3,
  US3-5, FR-008. **Verificación**: T024 y T025.
- [X] T027 [US3] Agregar a `consents.service.js` `grantBiometric(idCliente, version, user)`, con
  `withTransaction` y `lockById`:
  - 404 si el cliente no existe y 422 "El cliente está inactivo." si está inactivo.
  - Exige `datos_personales` vigente de cualquier versión; si no, `consentRequired('El cliente debe
    aceptar primero el aviso de privacidad.')`.
  - Delega en `acceptForClient`.
  - Devuelve `{ estado, version, aceptado_en }` y si fue creado (201) o existente (200).

  **Atiende**: US3-2, US3-4, US3-6, FR-009. **Verificación**: T024.
- [X] T028 [US3] Crear `backend/src/validators/consents.validator.js` (`version` de 1 a 20
  caracteres; `motivo` con `trim` de 3 a 255 caracteres, mensaje "El motivo debe tener entre 3 y
  255 caracteres."), `backend/src/controllers/consents.controller.js` y
  `backend/src/routes/consents.routes.js`:
  - Router con `mergeParams`, montado en `routes/index.js` como `/clients/:id/consents` **antes**
    de `/clients`.
  - `POST /biometric` con `authorize(ADMIN, RECEPTIONIST)`.

  **Atiende**: contrato. **Verificación**: T024 en verde.
- [X] T029 [P] [US3] Escribir `frontend/src/tests/FaceRegister.test.jsx`:
  - `la_camara_no_se_activa_sin_registrar_el_consentimiento_biometrico` (US3-1).
  - `al_confirmar_la_casilla_registra_el_consentimiento_y_activa_la_camara` (US3-2).
  - `con_consentimiento_vigente_muestra_la_casilla_marcada_con_la_fecha` (US3-6).
  - `sin_datos_personales_muestra_el_mensaje_y_el_enlace_a_editar_el_cliente` (US3-4).

  Simular `CameraView` como en las pruebas existentes de la estación de acceso. **Atiende**: US3-1,
  US3-2, US3-4, US3-6. **Verificación**: fallan antes de T030.
- [X] T030 [US3] Crear `frontend/src/api/consents.js` (`grantBiometricConsent`,
  `revokeBiometricConsent`, `getConsentHistory`). En `frontend/src/pages/FaceRegister.jsx`:
  - Reemplazar la casilla actual por "El cliente autoriza expresamente el tratamiento de sus datos
    biométricos" y el botón "Registrar consentimiento y activar cámara".
  - No montar `CameraView` hasta tener un consentimiento vigente de la versión actual (leído de
    `GET /clients/:id`, campo `consentimientos`).
  - Agregar el enlace al aviso.
  - Si falta el consentimiento de datos personales, mostrar el mensaje y un enlace a
    `/clients/:id/edit`.

  **Atiende**: US3-1, US3-2, US3-4, US3-6, US1-5. **Verificación**: T029 en verde.

**Punto de control**: commits `feat(consents): exigir consentimiento biométrico antes del registro
facial (T024-T028)` y `feat(frontend): pedir el consentimiento biométrico antes de la cámara
(T029-T030)`.

---

## Fase 6: Historia de usuario 4 — Revocación y eliminación física de la información facial (Prioridad: P1)

**Objetivo**: el administrador revoca, se borran todas las filas de `rostros` del cliente, la
persona deja de ser reconocida sin reiniciar y el historial no cambia.

**Prueba independiente**: con un cliente reconocible, revocar; el siguiente intento se rechaza como
`rostro_no_identificado`; `rostros` sin filas del cliente; pagos, membresías y accesos iguales.

### Pruebas de la historia 4

- [X] T031 [P] [US4] Escribir `backend/tests/consents-revocation.test.js` con:
  - `revocar_elimina_fisicamente_todos_los_rostros_del_cliente`: con un rostro activo y uno
    desactivado (registrar y luego reemplazar), tras revocar `SELECT COUNT(*) FROM rostros WHERE
    id_cliente = ?` da 0 y la respuesta trae `registros_faciales_eliminados: 2` (US4-3, FR-014).
  - `revocar_marca_el_consentimiento_con_fecha_usuario_y_motivo` (US4-2).
  - `tras_revocar_el_siguiente_intento_de_acceso_no_identifica_al_cliente_sin_reiniciar`:
    1. Calentar la caché con un intento autorizado.
    2. Revocar sin llamar a `clearFaceCache`.
    3. Con el mismo descriptor, el intento responde `rechazado` con `rostro_no_identificado` y queda
       registrado (US4-4, US4-5, FR-015).
  - `revocar_conserva_pagos_membresias_accesos_y_consentimiento_de_datos_personales`: conteos
    iguales antes y después (US4-6, FR-016).
  - `revocar_sin_motivo_o_fuera_de_3_a_255_caracteres_responde_400_y_no_revoca` (US4-7).
  - `revocar_sin_consentimiento_vigente_responde_409` y
    `dos_revocaciones_simultaneas_solo_una_procede` (`Promise.all`: una 200 y otra 409) (US4-8).
  - `recepcionista_entrenador_y_cliente_reciben_403_al_revocar` (US4-9).
  - `tras_revocar_se_puede_otorgar_un_consentimiento_nuevo_y_el_revocado_se_conserva` (US4-10).
  - `revocar_registra_en_la_auditoria_la_revocacion_y_la_eliminacion_sin_datos_biometricos`:
    exactamente una fila de `consentimiento.biometrico.revocar` y una de `rostro.eliminar` (FR-019,
    SC-008).
  - `si_falla_la_auditoria_no_se_borra_ningun_rostro`: llamar directamente a
    `facesService.revokeBiometricConsent(id, { motivo }, admin, { recordAudit })`, con un
    `recordAudit` que delega en el real y lanza un error en su segunda llamada (la de
    `rostro.eliminar`, después del `DELETE`). Comprobar que:
    - La promesa se rechaza.
    - Las filas de `rostros` del cliente siguen.
    - El consentimiento sigue `vigente`.
    - No quedó ninguna fila de auditoría de la revocación.
    - Un intento de acceso con el mismo descriptor sigue identificando al cliente (la caché no
      cambió).

    No se usa `mock.method` sobre `auditModel` ni `consentModel` (son `import * as` de solo
    lectura).
  - `se_puede_revocar_el_consentimiento_de_un_cliente_inactivo`: desactivar al cliente y revocar;
    responde 200 y elimina sus rostros (caso límite del spec).

  **Atiende**: US4-2 a US4-10, FR-013 a FR-016, FR-019. **Verificación**: fallan antes de T033 y
  T034.
- [X] T032 [P] [US4] Agregar a `backend/tests/face-cache.test.js` la prueba
  `una_carga_de_cache_iniciada_antes_de_una_baja_no_reintroduce_el_rostro`. Con la caché vacía:
  1. Iniciar `identify` sin esperarlo.
  2. Revocar.
  3. Esperar el `identify`.
  4. Comprobar que una identificación posterior no encuentra al cliente.

  **Atiende**: R-02, FR-015. **Verificación**: falla antes de T033.

### Implementación de la historia 4

- [X] T033 [US4] En `backend/src/services/faces.service.js`:
  - Agregar un contador `generation` que incrementan `cacheReplace`, `cacheRemove` y
    `clearFaceCache`.
  - `getCandidates` guarda la generación antes de `loadCandidates()`. Si al terminar cambió,
    descarta el resultado y vuelve a cargar (como máximo 3 intentos; después usa la base sin
    guardar en caché).
  - Documentar en el comentario de la caché.

  **Atiende**: R-02. **Verificación**: T032 en verde y `access-performance.test.js` sigue por
  debajo de 200 ms.
- [X] T034 [US4] Agregar `deleteByClient(idCliente, connection)` a
  `backend/src/models/face.model.js` (`DELETE FROM rostros WHERE id_cliente = ?`, devuelve
  `affectedRows`).

  Agregar `revokeBiometricConsent(idCliente, { motivo }, user, { recordAudit = record } = {})` a
  `faces.service.js`. `recordAudit` es inyectable solo para la prueba de reversión de T031. En una
  transacción:
  1. `clientModel.lockById`: 404 si no existe.
  2. `consentModel.lockCurrentByClient(id, 'datos_biometricos')`: si no hay, `conflict('El cliente
     no tiene un consentimiento biométrico vigente.')`.
  3. `consentModel.revoke`.
  4. `faceModel.deleteByClient`.
  5. `record(... CONSENT_BIOMETRIC_REVOKE, 'consentimientos', id, 'Cliente N; motivo: …')`.
  6. `record(... FACE_DELETE, 'clientes', idCliente, 'Información facial eliminada; registros: K')`.

  **Después del commit**, `cacheRemove(idCliente)`. Devuelve `{ estado: 'revocado', revocado_en,
  registros_faciales_eliminados }`.

  **Atiende**: US4-2 a US4-6, FR-013 a FR-016, R-01, R-02. **Verificación**: T031.
- [X] T035 [US4] Agregar a `consents.routes.js` `POST /biometric/revocation` con
  `authorize(ADMIN)`, validación del motivo y el controlador que llama a `revokeBiometricConsent`.
  **Atiende**: US4-7, US4-9, FR-013. **Verificación**: T031 en verde.
- [X] T036 [P] [US4] Escribir `frontend/src/tests/ConsentSection.test.jsx`:
  - `el_administrador_ve_revocar_y_debe_confirmar_la_eliminacion_permanente` (US4-1).
  - `la_revocacion_pide_motivo_y_actualiza_el_estado_a_revocado` (US4-2).
  - `el_recepcionista_no_ve_el_boton_de_revocar`.

  **Atiende**: US4-1, US4-2, FR-013. **Verificación**: fallan antes de T037.
- [X] T037 [US4] Crear `frontend/src/components/ConsentSection.jsx`:
  - Muestra el estado de "Datos personales" y "Datos biométricos" con su versión y fecha, y la
    etiqueta "Previa al aviso" para `previa`.
  - Para el administrador, si el biométrico es `vigente` o `por_actualizar`, muestra el botón
    "Revocar consentimiento biométrico".
  - El botón abre `ConfirmDialog` con "La información facial del cliente se eliminará de forma
    permanente. Sus pagos, membresías y accesos se conservan." y después `ReasonDialog` para el
    motivo.
  - Al terminar, muestra "Consentimiento revocado e información facial eliminada." y recarga la
    ficha.

  Integrarla en `frontend/src/pages/ClientDetail.jsx` para el administrador y el recepcionista.
  Comprobar que las pruebas del frontend que montan `ClientDetail` o sus secciones siguen en verde
  (`grep -rln "ClientDetail" frontend/src/tests`). Si alguna monta la ficha completa como
  administrador, agregar a su simulación de `fetch` la respuesta de `GET
  /api/clients/:id/consents` (lista vacía). **Atiende**: US4-1, US4-2, US6-1, principio XIV.
  **Verificación**: T036 en verde y `cd frontend && npm test` completo en verde.

**Punto de control (mínimo entregable P1)**: commits `feat(consents): revocar el consentimiento
biométrico y eliminar la información facial (T031-T035)` y `feat(frontend): mostrar
consentimientos y revocar desde la ficha (T036-T037)`. Recorrer las secciones 3.1, 3.3, 3.5 y 3.6
del quickstart.

---

## Fase 7: Historia de usuario 5 — Aceptación del aviso por el personal (Prioridad: P2)

**Objetivo**: el personal no usa el sistema sin aceptar la versión vigente; el backend lo bloquea.

**Prueba independiente**: usuario del personal sin aceptación → pantalla de aceptación y 403 en la
API; tras aceptar, acceso normal.

### Pruebas de la historia 5

- [X] T038 [P] [US5] Agregar a `backend/tests/privacy-notice.test.js`:
  - `el_personal_sin_aceptacion_recibe_403_privacy_notice_pending_en_la_api`: con
    `createUser({ rol, aceptaAviso: false })` para los tres roles, `GET /api/clients` responde 403
    con el código y el mensaje del contrato (US5-2).
  - `el_personal_pendiente_puede_consultar_me_el_aviso_y_aceptar`: `GET /api/auth/me` responde 200
    con `aviso_pendiente: true` (US5-1, US5-2).
  - `al_aceptar_registra_la_aceptacion_y_desbloquea_sin_nuevo_login`: `POST
    /api/privacy-notice/acceptance` con `{ version: '1.0' }` responde 201 y deja la auditoría
    `aviso.aceptar_personal`; con el mismo token, `GET /api/clients` responde 200 (US5-3).
  - `al_publicarse_una_version_nueva_se_vuelve_a_pedir_la_aceptacion`: tras
    `publishNoticeVersion('2.0')` (fecha por omisión), la siguiente solicitud responde 403 y la aceptación `1.0`
    queda `reemplazado` al aceptar la `2.0` (US5-4, FR-010).
  - `el_rol_cliente_nunca_se_bloquea_y_no_puede_aceptar_como_personal` (Clarifications, pregunta 4).
  - `el_login_devuelve_aviso_pendiente`.

  **Atiende**: US5-1 a US5-5, FR-012. **Verificación**: fallan antes de T039 a T041.

### Implementación de la historia 5

- [X] T039 [US5] En `backend/src/models/user.model.js`, `findById` **y `findByEmail`** devuelven
  además `aviso_aceptado` (booleano) con un `LEFT JOIN` a `consentimientos` (vigente,
  `datos_personales`, `id_usuario`) y a la versión vigente.
  - Comparten el fragmento SQL, y cada función sigue siendo una sola consulta.
  - `findByEmail` lo necesita porque `auth.service.login` lo usa para responder `aviso_pendiente` en
    `POST /auth/login`. **Atiende**: R-05. **Verificación**: T038.
- [X] T040 [US5] En `backend/src/middlewares/authenticate.js`:
  - Exportar `authenticate`, que lanza `noticePending()` si el rol es del personal y
    `aviso_aceptado` es falso.
  - Exportar `authenticateAllowingPendingNotice`, que no bloquea.
  - `req.user.aviso_pendiente` refleja el estado.

  Usar la variante permisiva en `GET /auth/me` (`auth.routes.js`) y en `POST /acceptance`.
  `auth.service.js` agrega `aviso_pendiente` al login y a `me`. **Atiende**: US5-1, US5-2, FR-012.
  **Verificación**: T038.
- [X] T041 [US5] Agregar a `privacyNotice.service.js` `acceptAsStaff(user, version)`, con
  `withTransaction` y bloqueo del usuario:
  - Si la versión no es la vigente, `noticeOutdated()`.
  - Si ya aceptó esa versión, devuelve la existente (200).
  - Si no, reemplaza la anterior, inserta y registra `NOTICE_STAFF_ACCEPT` con `Usuario N; aviso X`.

  Ruta `POST /privacy-notice/acceptance` con `authorize(ADMIN, RECEPTIONIST, TRAINER)`.
  **Atiende**: US5-3, US5-4. **Verificación**: T038 en verde y `npm test` completo en verde (el
  bloqueo no rompe las demás pruebas gracias a T011).
- [X] T042 [P] [US5] Escribir `frontend/src/tests/PrivacyAcceptance.test.jsx` y agregar a
  `frontend/src/tests/ProtectedRoute.test.jsx`:
  - `el_personal_con_aviso_pendiente_solo_ve_la_pantalla_de_aceptacion` (US5-1).
  - `al_aceptar_se_actualiza_la_sesion_y_entra_a_la_pagina_principal` (US5-3).
  - `una_respuesta_privacy_notice_pending_lleva_a_la_pantalla_de_aceptacion` (US5-4).
  - `el_cliente_no_ve_la_pantalla_de_aceptacion`.

  **Atiende**: US5-1, US5-3, US5-4. **Verificación**: fallan antes de T043.
- [X] T043 [US5] Crear `frontend/src/pages/PrivacyAcceptance.jsx` (aviso con `NoticeText`, botones
  "Acepto el aviso de privacidad" y "Cerrar sesión") en la ruta `/privacy/accept`.
  - `ProtectedRoute.jsx` redirige ahí si `user.aviso_pendiente`.
  - `AuthContext.jsx` expone `refreshUser()`.
  - `frontend/src/api/client.js` dispara un evento al recibir `PRIVACY_NOTICE_PENDING`, y el
    contexto marca `aviso_pendiente` en el usuario.

  **Atiende**: US5-1, US5-3 a US5-5. **Verificación**: T042 en verde.

**Punto de control**: commits `feat(privacy): bloquear al personal hasta aceptar el aviso
(T038-T041)` y `feat(frontend): agregar la pantalla de aceptación del aviso (T042-T043)`.

---

## Fase 8: Historia de usuario 6 — Consulta de consentimientos e historial (Prioridad: P2)

**Objetivo**: demostrar el cumplimiento con estados, historial completo y filtro de pendientes.

**Prueba independiente**: ficha con consentimientos vigentes, por actualizar y revocados; historial
solo para el administrador; filtro "Consentimiento pendiente".

### Pruebas de la historia 6

- [X] T044 [P] [US6] Escribir `backend/tests/consents-history.test.js` con:
  - `la_ficha_muestra_estado_version_y_fecha_de_cada_tipo_al_administrador_y_recepcionista`: campo
    `consentimientos` en `GET /api/clients/:id`; el entrenador no lo recibe (US6-1, FR-017).
  - `el_historial_lista_todos_los_consentimientos_del_mas_reciente_al_mas_antiguo`, con quién
    registró y los datos de revocación (US6-2).
  - `recepcionista_entrenador_y_cliente_reciben_403_en_el_historial` (US6-3).
  - `el_filtro_consentimiento_pendiente_lista_solo_clientes_sin_datos_personales_vigentes_actuales`:
    incluye `sin_consentimiento` y `por_actualizar` y excluye `vigente`. Un valor inválido da 400
    y el entrenador con el parámetro recibe 403 (US6-4, FR-018).
  - `cada_aceptacion_revocacion_y_eliminacion_tiene_exactamente_un_registro_de_auditoria` (US6-5,
    SC-008).

  **Atiende**: US6-1 a US6-5, FR-017 a FR-019. **Verificación**: fallan antes de T045 y T046.
- [X] T045 [P] [US6] Agregar a `backend/tests/biometric-exposure.test.js` la prueba
  `consentimientos_aviso_y_auditoria_no_exponen_datos_biometricos`. Recorre las respuestas de `GET
  /privacy-notice`, `GET /clients/:id`, `GET /clients/:id/consents` y la revocación con
  `findBiometrics`, más la búsqueda de `similitud`, `password` y `token`. **Atiende**: US6-6,
  FR-020, RN-S5-06. **Verificación**: `npm test` en verde.

### Implementación de la historia 6

- [X] T046 [US6] Implementar:
  - En `consents.service.js`: `getClientConsents(idCliente)` (estado visible de los dos tipos) y
    `getHistory(idCliente)`.
  - En `consent.model.js`: `listByClient`, con el nombre de `registrado_por` y `revocado_por`,
    ordenado por `aceptado_en DESC, id DESC`.
  - `clients.service.js#getClient` agrega `consentimientos` para el administrador y el
    recepcionista.
  - Ruta `GET /clients/:id/consents` con `authorize(ADMIN)`.
  - En `clients.validator.js` y `client.model.js`, el filtro `consentimiento=pendiente` (`NOT
    EXISTS` de un vigente `datos_personales` de la versión vigente), rechazado con 403 para el
    entrenador en `clients.controller.js` o el servicio.

  **Atiende**: US6-1 a US6-4, FR-017, FR-018. **Verificación**: T044 en verde.
- [ ] T047 [P] [US6] Agregar a `frontend/src/tests/ConsentSection.test.jsx`
  `el_administrador_ve_el_historial_con_revocaciones`. Agregar una prueba del filtro en una prueba
  nueva `frontend/src/tests/Clients.test.jsx`: `el_filtro_consentimiento_pendiente_envia_el_parametro`.
  **Atiende**: US6-2, US6-4. **Verificación**: fallan antes de T048.
- [ ] T048 [US6] Mostrar el historial en `ConsentSection.jsx` (tabla con tipo, versión, estado,
  aceptado el, registrado por, revocado el, por quién y motivo; solo para el administrador). Agregar
  el selector "Consentimiento: Todos / Pendiente" en `frontend/src/pages/Clients.jsx` para el
  administrador y el recepcionista. **Atiende**: US6-2, US6-4, SC-007. **Verificación**: T047 en
  verde.

**Punto de control**: commits `feat(consents): consultar estado, historial y pendientes
(T044-T046)` y `feat(frontend): mostrar historial y filtro de consentimientos (T047-T048)`.

---

## Fase 9: Pulido y verificación transversal

- [ ] T049 [P] Revisión de seguridad:
  - `grep -rn "descriptor_cifrado\|auth_tag\|similitud" backend/src/models/consent.model.js
    backend/src/models/privacyNotice.model.js backend/src/services/consents.service.js
    backend/src/services/privacyNotice.service.js` no devuelve resultados.
  - Ninguna consulta nueva concatena valores del usuario.

  **Atiende**: principio III, FR-020. **Verificación**: comandos sin resultados.
- [ ] T050 [P] Actualizar el `README.md`:
  - Sección "Aviso de privacidad y consentimientos": aviso público, aceptación del personal,
    casillas, revocación con eliminación permanente y el filtro.
  - Las variables `PRIVACY_CONTROLLER_*`.
  - Cómo publicar una versión nueva (migración nueva con `INSERT` en `avisos_privacidad`).
  - Nota de que los respaldos anteriores a una revocación conservan información facial y deben
    tratarse como sensibles (research R-01).

  **Atiende**: R-01, R-03, principio VIII. **Verificación**: revisión.
- [ ] T051 [P] Actualizar `docs/project-context.md`:
  - Sección 4: ampliación del Sprint 5.
  - Sección 12: RN-S5-01 a RN-S5-07.
  - Sección 14: tablas `avisos_privacidad` y `consentimientos`.
  - Sección 16: "Sprint 5 - Aviso de privacidad y consentimientos", con objetivo y funcionalidades.

  **Atiende**: principio VIII, justificación de alcance del spec. **Verificación**: revisión contra
  `spec.md`.
- [ ] T052 Ejecutar `cd backend && npm test`, `cd frontend && npm test` y `npm run build`, y en
  `database` `npm run db:migrate && npm run db:check-encoding` (sin `db:reset`). Comprobar que
  `schema_migrations` lista `008_consentimientos.sql` en `gym_access`. **Atiende**: principio II y
  IV. **Verificación**: 0 fallidas y un total mayor que la línea base de T001.
- [ ] T053 Recorrer a mano las secciones 3.1 a 3.7 de [quickstart.md](./quickstart.md) y medir
  SC-005, SC-006 y SC-007. Registrar fecha, secciones aprobadas y tiempos en una sección nueva
  "Resultados de validación" de ese archivo. **Atiende**: SC-005 a SC-007. **Verificación**:
  revisión de la sección.
- [ ] T054 Cambiar el estado de `specs/006-privacidad-consentimientos/spec.md` de "Borrador" a
  "Implementada" y marcar como `[X]` las tareas terminadas. **Atiende**: principio VII.
  **Verificación**: revisión.

---

## Dependencias y orden de ejecución

- **Fase 1 → Fase 2**: T011 (helpers) es obligatorio antes de T040 (bloqueo del personal); T004 es
  obligatorio antes de todo.
- **US1 (fase 3)**: depende de la fase 2. US2 usa `getPrivacyNotice` (T016) en el frontend.
- **US2 (fase 4)**: depende de la fase 2. Su frontend depende de T016.
- **US3 (fase 5)**: depende de US2 en el backend (exige datos personales vigentes, T021).
- **US4 (fase 6)**: depende de US3 (necesita consentimientos biométricos y rostros con
  consentimiento) y del contador de generación (T033 antes de cerrar T031).
- **US5 (fase 7)**: depende solo de la fase 2. Puede hacerse en paralelo con US2 a US4 si hay otra
  persona, pero T040 cambia `authenticate`, así que conviene hacerla después de cerrar las P1.
- **US6 (fase 8)**: depende de US2 a US4 (estados que mostrar).
- **Fase 9**: al final.

```text
Fase 1 ─► Fase 2 ─┬─► US1 ─────────────┐
                  ├─► US2 ─► US3 ─► US4 ┼─► US6 ─► Fase 9
                  └─► US5 ──────────────┘
```

Dentro de cada historia: pruebas (en rojo) → modelos → servicios → rutas → frontend.

## Ejemplo de paralelismo: historia 4

```text
T031 consents-revocation.test.js   ┐  en paralelo (archivos distintos)
T032 face-cache.test.js            │
T036 ConsentSection.test.jsx       ┘
T033 → T034 → T035                    secuencial (mismo servicio)
T037                                  después de T035 (usa el endpoint)
```

## Estrategia de implementación

1. **Mínimo entregable para el lunes 30**: fases 1 a 6. Con eso se cumplen los **6 pasos** del
   flujo demostrable de `docs/sprint-5.md`. El paso 4 (el administrador ve en la ficha la fecha, la
   versión y el estado de cada consentimiento) lo cubre `ConsentSection` (T037) con los datos de
   `GET /clients/:id`.
2. **Después**: fase 7, aceptación del personal (US-S5-04; no forma parte del flujo demostrable).
3. **Después**: fase 8, historial y filtro (US-S5-06).
4. **Cierre**: fase 9.

Si el tiempo se acaba, la fase 8 puede reducirse al estado en la ficha (T046 sin historial ni
filtro). Habría que registrarlo como pendiente en el spec.

## Commits por grupo de tareas

| Grupo | Ejemplo de mensaje |
|---|---|
| T001-T011 | `feat(consents): agregar migración 008, modelos y base de consentimientos (T001-T011)` |
| T012-T015 | `feat(privacy): publicar el aviso de privacidad vigente (T012-T015)` |
| T016-T017 | `feat(frontend): agregar página pública del aviso y enlaces (T016-T017)` |
| T018-T021 | `feat(consents): exigir consentimiento de datos personales en el alta (T018-T021)` |
| T022-T023 | `feat(frontend): pedir la aceptación del aviso en el formulario de clientes (T022-T023)` |
| T024-T028 | `feat(consents): exigir consentimiento biométrico antes del registro facial (T024-T028)` |
| T029-T030 | `feat(frontend): pedir el consentimiento biométrico antes de la cámara (T029-T030)` |
| T031-T035 | `feat(consents): revocar el consentimiento biométrico y eliminar la información facial (T031-T035)` |
| T036-T037 | `feat(frontend): mostrar consentimientos y revocar desde la ficha (T036-T037)` |
| T038-T041 | `feat(privacy): bloquear al personal hasta aceptar el aviso (T038-T041)` |
| T042-T043 | `feat(frontend): agregar la pantalla de aceptación del aviso (T042-T043)` |
| T044-T046 | `feat(consents): consultar estado, historial y pendientes (T044-T046)` |
| T047-T048 | `feat(frontend): mostrar historial y filtro de consentimientos (T047-T048)` |
| T049-T054 | `test(consents): validar seguridad, documentación y quickstart (T049-T054)` |
