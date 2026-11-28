# Investigación (Fase 0): Aviso de privacidad y consentimientos

**Feature**: `006-privacidad-consentimientos` · **Fecha**: 2026-11-28 · **Plan**: [plan.md](./plan.md)

Cada decisión sigue el formato: decisión, justificación y alternativas consideradas. Todas se
tomaron revisando el código actual (`backend/src`, `database/migrations`) y con el alcance mínimo de
`docs/sprint-5.md`, porque la entrega es el lunes 2026-11-30.

---

## R-01 — Eliminación física de la información facial al revocar

**Revisión de llaves foráneas.** Ninguna tabla tiene una llave foránea hacia `rostros`:

| Tabla | Llaves foráneas | ¿Apunta a `rostros`? |
|---|---|---|
| `accesos` (migración 004) | `id_cliente` → `clientes`, `id_membresia` → `membresias`, `registrado_por` → `usuarios` | No. El acceso guarda el cliente, no el rostro con el que se identificó |
| `auditoria` (004) | `id_usuario` → `usuarios`. `entidad` + `id_registro` son una referencia lógica sin llave foránea | No |
| `pagos`, `membresias` (002 y 003) | Hacia `clientes`, `membresias` y `usuarios` | No |
| `rostros` (004) | `id_cliente` → `clientes` y `registrado_por` → `usuarios`, con `ON DELETE RESTRICT` | Es la tabla que se borra; sus llaves apuntan hacia fuera, así que no bloquean el `DELETE` |

**Decisión**: la revocación ejecuta `DELETE FROM rostros WHERE id_cliente = ?`, que borra todas las
filas del cliente, activas e inactivas, con su `descriptor_cifrado`, `iv` y `auth_tag`. No se
desactiva el registro ni se deja el descriptor vacío.

- El historial se conserva sin cambios de esquema: los accesos siguen ligados al cliente por
  `accesos.id_cliente`, y los pagos y membresías no dependen de `rostros`.
- Las filas de `auditoria` con `entidad = 'rostros'` se conservan con su `id_registro`. No contienen
  datos biométricos (prueba existente `la_auditoria_no_contiene_datos_biometricos`) y documentan que
  el rostro existió y cuándo se eliminó.
- El borrado, la revocación del consentimiento y los registros de auditoría van en **una sola
  transacción**. Si algo falla, no se borra nada.
- La columna `rostros.consentimiento` (casilla del Sprint 2, `CHECK consentimiento = 1`) se conserva
  por compatibilidad. El consentimiento válido pasa a ser el de la tabla `consentimientos`.

**Justificación**: es la única opción que cumple "eliminar físicamente" (RN-S5-05) sin tocar el
historial. Como no hay referencias entrantes, el `DELETE` no necesita cambios de llaves ni cascadas.

**Alternativas consideradas**:
- Poner el descriptor en `NULL` o en bytes vacíos: rechazada por la autora, y además
  `descriptor_cifrado` es `NOT NULL`.
- Desactivar el rostro (comportamiento del Sprint 2): conserva el dato cifrado, así que no atiende
  la cancelación.
- Agregar `accesos.id_rostro` para saber con qué rostro entró: no hace falta y complicaría el
  borrado.

**Límite conocido**: el `DELETE` quita el dato de las tablas. Las copias de seguridad y los
registros internos de MariaDB (binlog, si se activa) quedan fuera de esta feature. Se documenta en el
`README.md` que los respaldos anteriores a la revocación deben tratarse como información sensible.

---

## R-02 — Retirar el rostro de la caché en memoria en la misma operación

`faces.service.js` (feature 005, R-02) guarda en memoria los rostros activos descifrados.
`deactivateFace` ya llama a `cacheRemove(idCliente)` después del commit.

**Decisión**: la revocación vive en `faces.service.js`, como función `revokeBiometricConsent`,
porque es el único módulo que toca los datos biométricos y la caché. Orden:

1. Transacción: bloquear el cliente (`clientModel.lockById ... FOR UPDATE`), bloquear y revocar el
   consentimiento vigente, borrar las filas de `rostros` y registrar la auditoría.
2. Commit.
3. `cacheRemove(idCliente)` inmediatamente después del commit, antes de responder. Si la
   transacción falla, la caché no cambia, igual que en `registerFace`.

**Carrera detectada y corrección mínima**: si la caché está vacía (`cache === null`, por ejemplo
justo después de `clearFaceCache`) y una identificación empieza a cargarla desde la base antes del
commit, la carga podría terminar después de `cacheRemove` con el rostro ya borrado. Para evitarlo:

- Se agrega un contador de generación: `cacheRemove`, `cacheReplace` y `clearFaceCache` lo
  incrementan.
- `getCandidates` descarta el resultado de una carga si la generación cambió mientras cargaba y
  vuelve a cargar.

Son unas 6 líneas y llevan una prueba unitaria.

**Justificación**: cumple FR-015 ("el siguiente intento no lo identifica, sin reiniciar") con el
mecanismo que ya existe. Un intento que ya tenía la lista anterior en la mano puede terminar con
ella; el spec acepta ese caso límite.

**Alternativas consideradas**:
- Vaciar toda la caché (`clearFaceCache`): funciona, pero obliga a descifrar los 1 000 rostros en
  el siguiente intento (unos 770 ms) y rompe el objetivo de 200 ms de la feature 005.
- Revocar desde un servicio nuevo de consentimientos: tendría que exportar la caché fuera de
  `faces.service.js`, cuyo principio es que la caché nunca sale del módulo.

---

## R-03 — Dónde se guarda el aviso y cómo se versiona

**Decisión**: tabla nueva `avisos_privacidad` (`version`, `vigente_desde`, `texto`).

- La migración `008_consentimientos.sql` inserta la versión inicial `1.0`, con `vigente_desde =
  '2026-11-28 00:00:00'`.
- También inserta la versión especial `previa` (`vigente_desde = NULL`) para los rostros
  anteriores.
- La **versión vigente** es la de mayor `vigente_desde` que sea menor o igual a la hora actual.
  `previa` nunca es vigente.
- Publicar una versión nueva es agregar una migración nueva (`009_...`) con un `INSERT`. No hay
  editor en la interfaz (Clarifications del spec).

**Justificación**: cada consentimiento necesita apuntar a una versión que exista (llave foránea), y
la autora pidió cargar la versión inicial en la migración 008. Con una tabla, el historial de
versiones queda en la base y las pruebas pueden insertar una versión 2.0 para probar el cambio de
versión.

**Alternativas consideradas**: un archivo Markdown en el repositorio leído por el backend. Es más
fácil de editar, pero el consentimiento no podría tener llave foránea a la versión y el texto
histórico dependería de Git.

**Formato del texto**: texto plano en español con títulos marcados con `## ` al inicio de la línea y
párrafos separados por una línea en blanco. El frontend lo pinta como encabezados y párrafos sin
librerías y sin `dangerouslySetInnerHTML`. Ocupa unos 5 KB, muy por debajo del
`max_allowed_packet` de 1 MB de XAMPP.

---

## R-04 — Datos del responsable configurables

**Decisión**: dos variables de entorno **opcionales**, `PRIVACY_CONTROLLER_NAME` y
`PRIVACY_CONTROLLER_ADDRESS`, documentadas en `backend/.env.example`. "Controller" es el término
técnico para el responsable del tratamiento.

- El texto guardado lleva los marcadores `{{RESPONSABLE_NOMBRE}}` y `{{RESPONSABLE_DOMICILIO}}`,
  que el backend sustituye al responder.
- Si falta una variable, el marcador se sustituye por `[Responsable por configurar]` y la respuesta
  incluye `responsable_configurado: false`.
- No se agregan a `REQUIRED`: el sistema debe arrancar sin ellas y mostrar el marcador.

**Alternativas consideradas**: una pantalla de configuración (rechazada en Clarifications) o el
nombre fijo en el texto (impide reutilizar la versión).

---

## R-05 — Bloqueo del personal hasta aceptar el aviso

`authenticate.js` ya vuelve a leer el usuario en cada solicitud (research R-04 del Sprint 1).

**Decisión**: `authenticate` revisa también si el usuario del personal (administrador,
recepcionista o entrenador) tiene un consentimiento `datos_personales` vigente de la versión
vigente.

- La consulta de usuario se amplía con un `LEFT JOIN` a `consentimientos`, así que sigue siendo una
  sola consulta por solicitud.
- Si no lo tiene, responde `403` con el código `PRIVACY_NOTICE_PENDING` y el mensaje "Debes aceptar
  el aviso de privacidad para continuar.".
- Se exporta una variante `authenticateAllowingPendingNotice` que deja pasar. Solo la usan
  `GET /auth/me` y `POST /privacy-notice/acceptance`.
- `GET /privacy-notice` es público.
- Cerrar sesión es local en el frontend (no hay endpoint), así que no necesita excepción.
- `POST /auth/login` y `GET /auth/me` devuelven `aviso_pendiente: true|false` para que el frontend
  muestre la pantalla de aceptación.
- El rol cliente nunca se bloquea (Clarifications).

**Justificación**: un solo punto de control cubre todas las rutas actuales y futuras (FR-012). Está
en el backend, como exige el principio III, y el coste es un `JOIN` por índice en la consulta que ya
se hace.

**Alternativas consideradas**:
- Un middleware aparte en cada router: es fácil olvidarlo en una ruta nueva.
- Guardar la aceptación en el JWT: no se actualiza al publicar otra versión sin reemitir el token.

**Impacto en las pruebas existentes**: casi todas las pruebas del backend crean usuarios del
personal con `createUser` de `tests/helpers/db.js`. Sin cambios, todas recibirían 403. El helper
registrará por omisión la aceptación de la versión vigente (opción `aceptaAviso: false` para las
pruebas del bloqueo). Es un solo cambio en el helper, no en cada prueba.

---

## R-06 — Modelo de consentimiento y unicidad del vigente

**Decisión**: tabla `consentimientos` con un titular exclusivo (`id_cliente` o `id_usuario`), `tipo`,
`version`, `estado` (`vigente`, `reemplazado`, `revocado`) y los datos de registro y revocación.

- Al aceptar una versión nueva, el vigente anterior pasa a `reemplazado` en la misma transacción y
  se conserva como historial (RN-S5-04).
- Unicidad: columnas generadas `id_cliente_vigente` / `id_usuario_vigente` (valen el id solo si
  `estado = 'vigente'`), con índices únicos `(id_cliente_vigente, tipo)` y `(id_usuario_vigente,
  tipo)`. Es el mismo patrón que `rostros.id_cliente_activo`, que ya funciona en MariaDB 10.4.
- Los estados que ve la persona se derivan del consentimiento vigente:

  | Situación | Estado mostrado |
  |---|---|
  | Hay vigente y su versión es la vigente | Vigente |
  | Hay vigente de otra versión (incluida `previa`) | Por actualizar |
  | No hay vigente y el más reciente está revocado | Revocado |
  | No hay ninguno | Sin consentimiento |

- La concurrencia se resuelve bloqueando la fila del cliente (`SELECT ... FOR UPDATE`) en todas las
  operaciones de consentimiento y en `registerFace`. Así una revocación y un registro facial
  simultáneos se ejecutan en orden, y la doble revocación devuelve 409 a la segunda. Para el
  personal se bloquea la fila del usuario. Si aun así choca el índice único (dos aceptaciones
  simultáneas), el servicio responde 409.

**Alternativas consideradas**: dos tablas, una de clientes y otra de personal. Duplicaría consultas y
auditoría sin ganar nada.

---

## R-07 — Datos existentes al aplicar la migración 008

**Decisión**: la migración inserta un consentimiento `datos_biometricos` de versión `previa`,
`estado = 'vigente'`, por cada **cliente con al menos una fila en `rostros`** (activa o inactiva).
Toma `aceptado_en` y `registrado_por` del rostro más reciente del cliente.

- Los clientes sin rostro no reciben nada y quedan "Sin consentimiento".
- El personal no recibe nada: aceptará en su siguiente inicio de sesión.

**Ajuste al spec**: FR-021 decía "cada rostro activo". Se amplía a los clientes con rostros
desactivados porque también dieron el consentimiento del Sprint 2 y conservan datos cifrados. Sin
ese consentimiento `previa`, el administrador no podría revocarlo y borrar sus datos (la revocación
exige un consentimiento vigente). Se actualiza FR-021 en `spec.md`.

**Nota de despliegue**: en `gym_access` (desarrollo) basta con `npm run db:migrate`. No se usa
`db:reset`.

---

## R-08 — Contrato del registro facial

**Decisión**: `PUT /clients/:id/face` no cambia de forma.

- Sigue aceptando `consentimiento: true`, que el frontend ya envía, para no romper el contrato.
- Además, `registerFace` comprueba dentro de su transacción que exista un consentimiento
  biométrico vigente **de la versión vigente**. Si no lo hay, responde 400 con el código
  `CONSENT_REQUIRED`.
- El consentimiento se registra antes, con `POST /clients/:id/consents/biometric`, cuando la
  recepción marca la casilla y pulsa "Registrar consentimiento y activar cámara".

**Alternativa considerada**: registrar el consentimiento dentro del mismo `PUT` del rostro. Es más
simple, pero contradice el criterio de la historia 3 (la cámara no se activa sin un consentimiento
ya registrado).

---

## R-09 — Sin dependencias nuevas

No se agregan librerías al backend ni al frontend.

- El aviso se pinta con React a partir de texto plano (R-03).
- La confirmación y el motivo de la revocación reutilizan `ConfirmDialog.jsx` y `ReasonDialog.jsx`.
- Las validaciones usan `express-validator`.
