# Plan de implementación: Aviso de privacidad y consentimiento de datos personales

**Rama**: `006-privacidad-consentimientos` | **Fecha**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de `specs/006-privacidad-consentimientos/spec.md` (con 4 aclaraciones) e
indicaciones de la autora para `/speckit-plan`:

- Eliminar físicamente el descriptor al revocar, conservando el historial.
- Retirar el rostro de la caché en la misma operación y auditarlo.
- Cargar la versión inicial del aviso en `008_consentimientos.sql`.
- Mantener el alcance mínimo de `docs/sprint-5.md`; la entrega es el lunes 2026-11-30.

## Resumen

Se agregan dos tablas en la migración `008_consentimientos.sql`:

- `avisos_privacidad`: versiones del aviso. Incluye la `1.0` inicial y la especial `previa`.
- `consentimientos`: titular cliente o personal, tipo, versión, estado y datos de revocación.

Sobre ellas se construye lo siguiente:

1. **Aviso**: `GET /privacy-notice` es público y sustituye los datos del responsable desde
   variables de entorno opcionales.
2. **Clientes**: el alta exige el consentimiento de datos personales en la misma transacción que el
   cliente. La modificación lo ofrece sin exigirlo.
3. **Registro facial**: exige un consentimiento biométrico vigente de la versión actual, que se
   registra antes con un endpoint propio.
4. **Revocación** (solo el administrador), en una transacción:
   - Marca el consentimiento como revocado.
   - Hace `DELETE` de todas las filas de `rostros` del cliente. Ninguna tabla referencia `rostros`
     con llave foránea, así que accesos, pagos y membresías no cambian (research R-01).
   - Registra la auditoría.

   Después del commit, retira al cliente de la caché en memoria de `faces.service.js` y protege la
   carga de la caché contra datos obsoletos con un contador de generación (R-02).
5. **Personal**: `authenticate` bloquea con 403 `PRIVACY_NOTICE_PENDING` hasta que acepte la versión
   vigente (R-05).
6. **Interfaz**: página pública del aviso, pantalla de aceptación del personal, casillas en el alta y
   en el registro facial, sección de consentimientos en la ficha, revocación con confirmación y
   filtro "Consentimiento pendiente".

## Contexto técnico

**Lenguaje/versión**: JavaScript; Node.js 20+ con ES Modules (backend y scripts de `database/`);
React 19 con Vite (frontend).

**Dependencias principales**: Express 5, `mysql2`, `express-validator`, `jsonwebtoken` y `bcrypt`
(existentes). **No se agregan dependencias** (R-09).

**Almacenamiento**: MariaDB 10.4 de XAMPP (o MySQL 8). Migración nueva `008_consentimientos.sql`.
Columnas generadas `STORED` con índice único, el mismo patrón que `rostros` (R-06).

**Pruebas**: `node:test` y `supertest` en `backend/` (base `gym_access_test`); Vitest en `frontend/`.

**Plataforma**: navegador de escritorio (Chrome) y servidor Node en un solo proceso (la caché de
rostros lo requiere; feature 005).

**Tipo de proyecto**: aplicación web (backend, frontend y database).

**Objetivos de rendimiento**:
- El aviso abre en menos de 2 s sin sesión (SC-005).
- El bloqueo del personal añade un `JOIN` por índice a la consulta de usuario que ya hace
  `authenticate`.
- El intento de acceso mantiene los menos de 200 ms de la feature 005: la revocación quita una
  entrada de la caché y no la vacía.

**Restricciones**:
- La revocación borra físicamente los datos.
- El historial no cambia.
- La caché se actualiza sin reiniciar.
- Ningún dato biométrico sale en respuestas ni en la auditoría.
- No se modifican migraciones aplicadas.
- No se usa `db:reset` en `gym_access`.

**Escala/alcance**: unos 1 000 clientes y rostros (volumen de referencia de la feature 005), pocas
decenas de usuarios del personal, 7 endpoints nuevos o modificados y 4 pantallas o secciones nuevas.

## Revisión de la constitución

*Compuerta: debe pasar antes de la Fase 0 y revisarse después de la Fase 1.*

| Principio | Cumplimiento |
|---|---|
| I. Stack fijo | Cumple. No hay frameworks ni dependencias nuevas |
| II. Pruebas obligatorias | Cumple. Cada regla (RN-S5-01 a 07) lleva prueba de caso válido y de rechazo; el bloqueo del personal se prueba sin romper el resto gracias al helper `createUser` (R-05) |
| III. Seguridad | Cumple. Todas las validaciones y permisos están en el backend; no se expone información facial; el aviso público no revela datos internos |
| IV. Datos y migraciones | Cumple. Migración nueva 008 sin tocar 001 a 007; la base de desarrollo se actualiza con `db:migrate`; los datos existentes se migran en la propia 008 (R-07) |
| V. Estilo de código | Cumple. Identificadores en inglés, y comentarios y mensajes en español |
| VI. Requisitos en EARS | Cumple. El spec está en EARS; los criterios nuevos de la pregunta 2 también |
| VII. Trazabilidad | Cumple. Un commit por paso de Spec Kit y por grupo de tareas, sin squash |
| VIII. Alcance | Cumple con justificación. Es una ampliación posterior al MVP pedida por `docs/sprint-5.md`, con justificación en el spec; se dejan fuera el editor del aviso, el portal ARCO y la revocación de datos personales |
| IX. Arquitectura separada | Cumple. La revocación vive en `faces.service.js`, único dueño de la caché y de los datos biométricos (R-02); los consentimientos tienen su modelo y servicio |
| X. Roles y permisos | Cumple. Revocar e historial son solo para el administrador; registrar consentimientos, para administrador y recepcionista; el entrenador no ve consentimientos |
| XI. Integridad de reglas | Cumple. Pagos, membresías y accesos no se borran (RN-06); los accesos se siguen registrando |
| XII. Reconocimiento facial | Cumple. Se refuerza el uso exclusivo para el acceso y el consentimiento previo |
| XIII. API y errores | Cumple. Mismo formato de error, con códigos nuevos documentados en el contrato |
| XIV. UX/UI | Cumple. La eliminación pide confirmación (`ConfirmDialog`) y motivo (`ReasonDialog`); hay mensajes de éxito y error |

**Resultado**: pasa sin violaciones. No hace falta "Seguimiento de complejidad".

**Revisión posterior a la Fase 1**: el diseño (data-model, contrato y quickstart) mantiene el
cumplimiento. El único ajuste fue ampliar FR-021 (R-07) para que los clientes con rostros
desactivados también puedan revocar y borrar sus datos; se actualizó `spec.md`.

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/006-privacidad-consentimientos/
├── spec.md
├── plan.md              # Este archivo
├── research.md          # Fase 0
├── data-model.md        # Fase 1
├── quickstart.md        # Fase 1
├── contracts/api.md     # Fase 1
├── checklists/requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Código fuente

```text
database/
└── migrations/008_consentimientos.sql        # nueva: tablas, aviso 1.0 y previa, datos existentes

backend/
├── .env.example                              # PRIVACY_CONTROLLER_NAME / _ADDRESS (opcionales)
├── src/
│   ├── config/env.js                         # lee los datos del responsable
│   ├── models/privacyNotice.model.js         # nuevo: versión vigente
│   ├── models/consent.model.js               # nuevo: vigente por titular, historial, alta, reemplazo, revocación
│   ├── models/face.model.js                  # + deleteByClient
│   ├── models/user.model.js                  # findById con la versión aceptada vigente
│   ├── models/client.model.js                # filtro consentimiento=pendiente
│   ├── services/privacyNotice.service.js     # nuevo: aviso con responsable, aceptación del personal
│   ├── services/consents.service.js          # nuevo: estados, biométrico, historial, acceptPersonal(connection, …)
│   ├── services/faces.service.js             # revokeBiometricConsent, exigir consentimiento en registerFace, generación de la caché
│   ├── services/clients.service.js           # alta y modificación con consentimiento en transacción
│   ├── services/auth.service.js              # aviso_pendiente en login y me
│   ├── services/audit.service.js             # 5 acciones nuevas
│   ├── middlewares/authenticate.js           # bloqueo PRIVACY_NOTICE_PENDING + variante permisiva
│   ├── utils/AppError.js                     # consentRequired, noticeOutdated, noticePending
│   ├── validators/consents.validator.js      # nuevo: version, motivo
│   ├── validators/clients.validator.js       # acepta_aviso, version_aviso, consentimiento
│   ├── controllers/privacyNotice.controller.js, consents.controller.js   # nuevos
│   └── routes/privacyNotice.routes.js, consents.routes.js, index.js       # nuevas y montaje
└── tests/
    ├── helpers/db.js                         # createUser acepta el aviso por omisión; helpers de consentimiento
    ├── privacy-notice.test.js                # US1 y US5
    ├── consents-clients.test.js              # US2 y filtro
    ├── consents-biometric.test.js            # US3
    ├── consents-revocation.test.js           # US4 (borrado físico, caché, historial intacto, 403/409)
    ├── consents-history.test.js              # US6 y auditoría
    ├── face-cache.test.js                    # + carrera de generación
    └── (ajustes) clients-write, encoding, faces, face-cache, biometric-exposure,
        dashboard-security, permissions-sprint2: consentimientos previos

frontend/src/
├── api/privacyNotice.js, api/consents.js     # nuevos
├── pages/PrivacyNotice.jsx                   # pública /privacy
├── pages/PrivacyAcceptance.jsx               # aceptación del personal
├── components/NoticeText.jsx                 # pinta "## " y párrafos sin HTML
├── components/ConsentSection.jsx             # ficha: estados, historial y revocación
├── components/Layout.jsx                     # pie con enlace
├── components/ProtectedRoute.jsx             # redirige si aviso_pendiente
├── context/AuthContext.jsx, api/client.js    # aviso_pendiente y manejo de PRIVACY_NOTICE_PENDING
├── pages/Login.jsx                           # enlace al aviso
├── pages/ClientForm.jsx                      # casilla de alta y aviso en modificación
├── pages/FaceRegister.jsx                    # casilla biométrica antes de la cámara
├── pages/ClientDetail.jsx, pages/Clients.jsx # sección y filtro
├── App.jsx                                   # rutas /privacy y /privacy/accept
└── tests/                                    # PrivacyNotice, PrivacyAcceptance, ClientForm, FaceRegister, ConsentSection, ProtectedRoute
```

**Decisión de estructura**: se mantiene la estructura de tres carpetas y la organización por capas
del backend (rutas → controladores → servicios → modelos). Los consentimientos se montan en
`/clients/:id/consents` antes del router de clientes, como las demás subrutas.

## Cambios que afectan a features anteriores

- **Sprint 1 (clientes)**: `POST /clients` exige `acepta_aviso` y `version_aviso`. Las pruebas que
  crean clientes por la API (`clients-write`, `encoding`) se ajustan; las que usan el helper
  `createClient` (inserción directa) no cambian.
- **Sprint 1 (autenticación)**: el personal queda bloqueado hasta aceptar. El helper `createUser`
  registra la aceptación por omisión; las cuentas reales de `gym_access` aceptarán en su siguiente
  inicio de sesión.
- **Sprint 2 (registro facial)**: el `PUT` del rostro exige el consentimiento biométrico vigente.
  Hay 5 archivos de prueba que registran rostros y usarán un helper `grantBiometricConsent`.
- **Feature 005 (caché)**: contador de generación en la carga de la caché (R-02).
- **Documentación**: al cerrar, actualizar `README.md` (aviso, variables, revocación y respaldos),
  `docs/project-context.md` (secciones 4, 12 con RN-S5-01 a 07, 14 y 16) y `backend/.env.example`.

## Riesgos por el plazo (entrega 2026-11-30)

| Riesgo | Mitigación |
|---|---|
| El bloqueo del personal rompe cientos de pruebas | Cambio único en `createUser` antes de tocar `authenticate` (primera tarea fundacional) |
| Texto del aviso extenso | Versión académica breve de unos 5 KB; la revisión jurídica queda fuera de alcance |
| Interfaz con varias pantallas | Prioridad P1 primero (aviso, alta, biométrico y revocación); P2 (aceptación del personal e historial) solo con su backend probado |

## Seguimiento de complejidad

No aplica: la revisión de la constitución no tiene violaciones.
