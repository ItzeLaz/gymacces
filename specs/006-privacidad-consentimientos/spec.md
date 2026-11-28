# Especificación de feature: Aviso de privacidad y consentimiento de datos personales

**Rama de feature**: `006-privacidad-consentimientos`

**Creada**: 2026-11-28

**Estado**: Implementada

**Entrada**: Descripción del usuario: "Sprint 5 de GymAccess según docs/sprint-5.md, tomando en
cuenta docs/project-context.md y docs/reglas.md. Aviso de privacidad versionado y público,
consentimiento de datos personales en el alta de clientes, consentimiento biométrico independiente
antes del registro facial, aceptación del aviso por el personal, revocación del consentimiento
biométrico con eliminación del descriptor facial y consulta de consentimientos. La migración nueva
es 008_consentimientos.sql. Importante: el backend tiene una caché en memoria de rostros
descifrados (faces.service.js, feature 005); al revocar el consentimiento biométrico también debe
sacarse el rostro de esa caché para que la persona deje de ser reconocida de inmediato."

## Clarifications

### Session 2026-11-28

- Q: ¿Qué pasa con el acceso facial de los clientes que ya tenían rostro registrado antes de esta
  feature, cuyo consentimiento solo es la casilla del Sprint 2 sin versión del aviso? → A: El
  acceso sigue funcionando; su consentimiento queda como versión "Previa al aviso" con estado "Por
  actualizar" y se pide uno nuevo al modificar o volver a registrar el rostro. Sin periodo de
  gracia ni bloqueo.
- Q: ¿Al modificar la ficha de un cliente sin consentimiento de datos personales de la versión
  vigente, el sistema debe impedir guardar los cambios hasta marcar la aceptación? → A: No bloquear:
  el formulario muestra un aviso y la casilla; si se marca, el consentimiento se registra junto con
  los cambios, y si no, los cambios se guardan y el cliente sigue pendiente.
- Q: ¿Dónde se configuran el nombre y el domicilio del responsable que aparecen en el aviso de
  privacidad? → A: En la configuración del servidor (variables de entorno documentadas en
  `.env.example`); cambiarlos requiere reiniciar el backend y no hay pantalla para editarlos.
- Q: ¿Los usuarios con rol cliente también deben aceptar el aviso vigente al iniciar sesión, como
  el personal? → A: No: el consentimiento del cliente solo lo registra el personal, en el alta, en
  la modificación de su ficha o en el registro facial.

## Escenarios de usuario y pruebas *(obligatorio)*

GymAccess guarda datos personales de clientes y del personal (nombre, teléfono, correo, dirección)
y datos biométricos de los clientes (la información facial que permite reconocerlos en el punto de
acceso). Hasta ahora solo existe una casilla de consentimiento en el registro facial, sin versión
del aviso ni historial. Esta feature agrega un aviso de privacidad público y versionado, registra
cada consentimiento con su versión, fecha y responsable, y permite revocar el consentimiento
biométrico eliminando la información facial sin tocar el historial financiero ni de accesos.

Términos usados en este documento:

- **Aviso vigente**: la versión más reciente publicada del aviso de privacidad.
- **Consentimiento vigente**: un consentimiento aceptado y no revocado. Si se aceptó una versión
  anterior del aviso, sigue vigente pero queda marcado como **por actualizar**.
- **Titular**: la persona dueña de los datos (un cliente o un usuario del personal).

### Historia de usuario 1 — Consulta pública del aviso de privacidad (Prioridad: P1)

Como visitante o usuario del sistema, quiero consultar el aviso de privacidad vigente para conocer
qué datos se recaban, con qué finalidad y cómo ejercer mis derechos.

**Por qué esta prioridad**: todos los consentimientos se otorgan sobre una versión concreta del
aviso; sin aviso publicado no hay nada que aceptar.

**Prueba independiente**: abrir la página del aviso sin iniciar sesión y comprobar que muestra el
texto, la versión y la fecha de vigencia; comprobar los enlaces desde el inicio de sesión, el pie
de la aplicación, el alta de clientes y el registro facial.

**Criterios de aceptación (EARS)**:

1. Cuando un visitante solicita el aviso de privacidad, el sistema DEBE devolver el texto, el
   identificador de versión y la fecha de vigencia del aviso vigente sin requerir autenticación.
2. El sistema DEBE mostrar un enlace al aviso de privacidad en la pantalla de inicio de sesión.
3. El sistema DEBE mostrar un enlace al aviso de privacidad en el pie de todas las páginas de la
   aplicación.
4. El sistema DEBE mostrar un enlace al aviso de privacidad en el formulario de alta de clientes.
5. El sistema DEBE mostrar un enlace al aviso de privacidad en la pantalla de registro facial.
6. El sistema DEBE mostrar en el aviso el nombre y el domicilio del responsable configurados por el
   gimnasio.
7. Si el gimnasio no configuró el nombre o el domicilio del responsable, entonces el sistema DEBE
   mostrar en su lugar un marcador visible "[Responsable por configurar]".
8. El sistema DEBE indicar en el aviso los datos que se recaban (de identificación y contacto, y
   biométricos), la finalidad de cada uno, que la información facial se usa solo para el control
   de acceso y cómo solicitar la revocación.

---

### Historia de usuario 2 — Consentimiento de datos personales en el alta de clientes (Prioridad: P1)

Como recepcionista o administrador, quiero registrar la aceptación del aviso de privacidad del
cliente al darlo de alta para cumplir con la obligación legal de contar con su consentimiento.

**Por qué esta prioridad**: es la regla legal básica de la feature (RN-S5-01). Sin ella, ningún alta
de cliente queda respaldada.

**Prueba independiente**: dar de alta un cliente con la casilla marcada y comprobar que su
consentimiento queda registrado con la versión, la fecha y el usuario; intentar el alta sin la
casilla, desde la interfaz y directamente contra la API, y comprobar el rechazo.

**Criterios de aceptación (EARS)**:

1. Mientras la casilla "El cliente leyó y acepta el aviso de privacidad (versión X)" no esté
   marcada, el sistema DEBE mantener deshabilitado el botón de guardar del alta de clientes.
2. Cuando se da de alta un cliente con la aceptación marcada, el sistema DEBE registrar un
   consentimiento de datos personales con el cliente, la versión vigente del aviso, la fecha y hora
   y el usuario que lo registró.
3. Si se intenta crear un cliente sin aceptación de datos personales, incluso directamente contra
   la API, entonces el sistema DEBE responder 400 con el mensaje "El cliente debe aceptar el aviso
   de privacidad." y no crear el cliente.
4. Si la aceptación enviada corresponde a una versión distinta de la vigente, entonces el sistema
   DEBE responder 400 con el mensaje "El aviso de privacidad cambió; revisa la versión vigente." y
   no crear el cliente.
5. Cuando se da de alta un cliente, el sistema DEBE guardar el cliente y su consentimiento juntos:
   si uno de los dos falla, ninguno queda guardado.
6. Mientras un cliente no tenga consentimiento de datos personales vigente de la versión actual, el
   sistema DEBE mostrar en el formulario de modificación el aviso "Este cliente no ha aceptado el
   aviso de privacidad vigente" y la casilla de aceptación sin marcar.
7. Cuando se modifica un cliente con la casilla de aceptación marcada, el sistema DEBE guardar los
   cambios y registrar el consentimiento de datos personales de la versión vigente en una sola
   operación.
8. Cuando se modifica un cliente sin consentimiento vigente de la versión actual y sin marcar la
   casilla, el sistema DEBE guardar los cambios y mantener al cliente como pendiente de
   consentimiento.

---

### Historia de usuario 3 — Consentimiento biométrico antes del registro facial (Prioridad: P1)

Como recepcionista o administrador, quiero solicitar un consentimiento independiente para el
tratamiento de datos biométricos antes de capturar el rostro del cliente para que la información
facial solo se almacene con su autorización expresa.

**Por qué esta prioridad**: los datos biométricos son datos sensibles; su consentimiento debe ser
expreso e independiente (RN-S5-02).

**Prueba independiente**: abrir el registro facial y comprobar que la cámara no se activa hasta
registrar el consentimiento biométrico; enviar información facial por la API sin consentimiento
biométrico vigente y comprobar el rechazo.

**Criterios de aceptación (EARS)**:

1. Mientras la casilla "El cliente autoriza expresamente el tratamiento de sus datos biométricos"
   no esté marcada, el sistema DEBE mantener deshabilitada la activación de la cámara en el
   registro facial.
2. Cuando el personal marca la casilla y confirma, el sistema DEBE registrar un consentimiento de
   datos biométricos con el cliente, la versión vigente del aviso, la fecha y hora y el usuario que
   lo registró, independiente del consentimiento de datos personales.
3. Si se intenta registrar información facial de un cliente sin consentimiento biométrico vigente,
   entonces el sistema DEBE responder 400 con el mensaje "El cliente no ha autorizado el
   tratamiento de sus datos biométricos." y no almacenar la información facial.
4. Si se intenta registrar un consentimiento biométrico de un cliente que no tiene consentimiento
   de datos personales vigente, entonces el sistema DEBE responder 400 con el mensaje "El cliente
   debe aceptar primero el aviso de privacidad." y no registrar el consentimiento.
5. Mientras el consentimiento biométrico del cliente sea de una versión anterior del aviso, el
   sistema DEBE pedir uno nuevo de la versión actual antes de registrar o reemplazar su información
   facial.
6. Cuando el cliente ya tiene consentimiento biométrico vigente de la versión actual, el sistema
   DEBE mostrar la casilla marcada con la fecha de aceptación y permitir activar la cámara sin
   registrar otro consentimiento.

---

### Historia de usuario 4 — Revocación del consentimiento biométrico y eliminación de la información facial (Prioridad: P1)

Como administrador, quiero revocar el consentimiento de un cliente y eliminar su información facial
para atender su derecho de cancelación sin perder el historial financiero.

**Por qué esta prioridad**: atender una solicitud de cancelación es una obligación legal y debe
tener efecto inmediato en el punto de acceso.

**Prueba independiente**: con un cliente reconocible en el punto de acceso, revocar su
consentimiento biométrico; comprobar que el siguiente intento de acceso ya no lo identifica, sin
reiniciar el sistema, que su información facial no existe y que sus pagos, membresías y accesos
siguen completos.

**Criterios de aceptación (EARS)**:

1. Cuando el administrador pulsa "Revocar consentimiento biométrico", el sistema DEBE pedir una
   confirmación que advierta que la información facial se eliminará de forma permanente.
2. Cuando el administrador confirma la revocación con un motivo, el sistema DEBE marcar el
   consentimiento biométrico como revocado, con la fecha y hora, el usuario y el motivo.
3. Cuando se revoca el consentimiento biométrico, el sistema DEBE eliminar de forma permanente toda
   la información facial del cliente, activa o desactivada.
4. Cuando se revoca el consentimiento biométrico, el sistema DEBE dejar de reconocer al cliente en
   el siguiente intento de acceso, sin necesidad de reiniciar el sistema.
5. Cuando una persona cuyo consentimiento biométrico fue revocado se presenta en el punto de
   acceso, el sistema DEBE rechazar el intento con el motivo "Rostro no identificado" y
   registrarlo.
6. Cuando se revoca el consentimiento biométrico, el sistema DEBE conservar sin cambios los pagos,
   las membresías, los accesos anteriores y el consentimiento de datos personales del cliente.
7. Si se intenta revocar el consentimiento sin motivo, o con un motivo de menos de 3 o más de 255
   caracteres, entonces el sistema DEBE responder 400 con un mensaje en español y no revocar.
8. Si el cliente no tiene consentimiento biométrico vigente, entonces el sistema DEBE responder 409
   con el mensaje "El cliente no tiene un consentimiento biométrico vigente." y no cambiar nada.
9. Si un usuario con rol recepcionista, entrenador o cliente intenta revocar un consentimiento,
   entonces el sistema DEBE responder 403.
10. Cuando un cliente con consentimiento revocado vuelve a autorizar el tratamiento biométrico, el
    sistema DEBE registrar un consentimiento nuevo y conservar el revocado en el historial.

---

### Historia de usuario 5 — Aceptación del aviso por el personal (Prioridad: P2)

Como usuario del personal (administrador, recepcionista o entrenador), quiero aceptar el aviso de
privacidad en mi primer inicio de sesión para que el tratamiento de mis datos de cuenta quede
respaldado.

**Por qué esta prioridad**: respalda los datos del personal, pero no bloquea el tratamiento de los
datos de los clientes, que es el riesgo principal.

**Prueba independiente**: iniciar sesión con un usuario del personal sin aceptación de la versión
vigente; comprobar que solo ve la pantalla de aceptación, que la API rechaza sus demás operaciones
y que, al aceptar, puede usar sus módulos.

**Criterios de aceptación (EARS)**:

1. Cuando un usuario del personal inicia sesión sin haber aceptado la versión vigente del aviso, el
   sistema DEBE mostrarle el aviso con el botón "Acepto el aviso de privacidad" antes de cualquier
   módulo.
2. Mientras un usuario del personal no haya aceptado la versión vigente, el sistema DEBE responder
   403 con el mensaje "Debes aceptar el aviso de privacidad para continuar." a sus solicitudes a la
   API, salvo consultar el aviso, consultar su propia sesión, aceptar el aviso y cerrar sesión.
3. Cuando el usuario del personal acepta el aviso, el sistema DEBE registrar la aceptación con el
   usuario, la versión y la fecha y hora, y permitirle usar sus módulos sin volver a iniciar
   sesión.
4. Cuando se publica una nueva versión del aviso, el sistema DEBE pedir la aceptación a cada usuario
   del personal en su siguiente solicitud o inicio de sesión.
5. Si el usuario del personal cierra sesión sin aceptar, entonces el sistema DEBE pedirle la
   aceptación de nuevo en su siguiente inicio de sesión.

---

### Historia de usuario 6 — Consulta de consentimientos e historial (Prioridad: P2)

Como administrador, quiero consultar el estado de consentimiento de cada cliente y el historial de
cambios para demostrar el cumplimiento ante una revisión.

**Por qué esta prioridad**: sirve para demostrar el cumplimiento, pero depende de que los
consentimientos ya se registren (historias 2 a 4).

**Prueba independiente**: abrir la ficha de un cliente con consentimientos aceptados, por
actualizar y revocados; comprobar el estado, la versión y la fecha de cada tipo y el historial
completo; filtrar la lista de clientes por consentimiento pendiente.

**Criterios de aceptación (EARS)**:

1. Cuando el administrador o el recepcionista consulta la ficha de un cliente, el sistema DEBE
   mostrar, para datos personales y para datos biométricos, el estado (Vigente, Por actualizar,
   Revocado o Sin consentimiento), la versión del aviso y la fecha de aceptación.
2. Cuando el administrador consulta la ficha de un cliente, el sistema DEBE mostrar el historial
   completo de sus consentimientos, del más reciente al más antiguo, con el tipo, la versión, la
   fecha de aceptación, el usuario que lo registró y, si se revocó, la fecha, el usuario y el
   motivo de la revocación.
3. Si un usuario con rol recepcionista, entrenador o cliente solicita el historial de
   consentimientos de un cliente, entonces el sistema DEBE responder 403.
4. Cuando el administrador o el recepcionista filtra la lista de clientes por "Consentimiento
   pendiente", el sistema DEBE mostrar solo los clientes sin consentimiento de datos personales
   vigente de la versión actual.
5. El sistema DEBE registrar en la auditoría cada aceptación de datos personales, cada
   consentimiento biométrico, cada aceptación del personal, cada revocación y cada eliminación de
   información facial, con el usuario, la fecha y hora y el cliente o usuario afectado.
6. El sistema NO DEBE incluir información facial ni la similitud de reconocimiento en las
   respuestas de consentimientos ni en la auditoría.

---

### Casos límite

- **Cambio de versión con formulario abierto**: si se publica una versión nueva mientras la
  recepcionista llena un alta, el envío con la versión anterior se rechaza (historia 2, criterio
  4) y el formulario muestra la versión vigente para aceptarla de nuevo.
- **Consentimientos de una versión anterior**: siguen vigentes y no impiden el acceso, pero se
  muestran como "Por actualizar" y se ofrece la versión actual en la siguiente modificación del
  cliente y se exige en el siguiente registro facial (RN-S5-04).
- **Clientes registrados antes de esta feature**: no tienen consentimiento de datos personales; se
  muestran como "Sin consentimiento" y aparecen en el filtro "Consentimiento pendiente".
- **Rostros registrados antes de esta feature**: el Sprint 2 ya exigía una casilla de
  consentimiento al registrar el rostro. Cada cliente con rostro (activo o desactivado) se conserva con un consentimiento
  biométrico de la versión "Previa al aviso", con la fecha y el usuario del registro original, y
  queda "Por actualizar"; el acceso sigue funcionando.
- **Revocación de un cliente sin rostro activo pero con rostros desactivados**: si tiene
  consentimiento biométrico vigente, la revocación procede y elimina también la información facial
  desactivada.
- **Revocación mientras se identifica a la persona**: un intento de acceso que empezó antes de
  confirmar la revocación puede terminar con el estado anterior; cualquier intento iniciado después
  ya no la identifica.
- **Doble revocación simultánea**: solo una de las dos procede; la otra recibe 409 (historia 4,
  criterio 8).
- **Desactivar el rostro (Sprint 2) no es revocar**: la desactivación conserva el consentimiento y
  la información facial cifrada; solo la revocación la elimina.
- **Cliente inactivo**: se puede revocar su consentimiento biométrico; no se puede registrar un
  consentimiento biométrico nuevo porque el registro facial ya exige un cliente activo.
- **Usuario del personal desactivado**: conserva su historial de aceptaciones.
- **Usuarios con rol cliente**: no se les pide aceptación al iniciar sesión ni se les bloquea la
  API por falta de consentimiento; su consentimiento lo registra el personal en el alta, en la
  modificación de su ficha o en el registro facial.
- **Aviso sin datos del responsable configurados**: se muestra el marcador "[Responsable por
  configurar]" (historia 1, criterio 7).

## Requisitos *(obligatorio)*

### Requisitos funcionales

**Aviso de privacidad**

- **FR-001**: El sistema DEBE ofrecer el aviso de privacidad vigente (texto, identificador de
  versión y fecha de vigencia) sin requerir autenticación.
- **FR-002**: El sistema DEBE conservar todas las versiones publicadas del aviso, con su texto, y
  cada consentimiento DEBE apuntar a la versión aceptada.
- **FR-003**: El nombre y el domicilio del responsable DEBEN configurarse en la configuración del
  servidor, sin modificar el texto del aviso ni existir una pantalla para editarlos; cambiarlos
  requiere reiniciar el servidor. Si faltan, se muestra "[Responsable por configurar]".
- **FR-004**: La interfaz DEBE enlazar el aviso desde el inicio de sesión, el pie de la aplicación,
  el alta de clientes y el registro facial.

**Consentimientos**

- **FR-005**: Cada consentimiento DEBE guardar el titular (cliente o usuario del personal), el tipo
  (`datos_personales` o `datos_biometricos`), la versión del aviso, la fecha y hora y el usuario que
  lo registró (RN-S5-03).
- **FR-006**: El alta de un cliente DEBE exigir, validado en el backend, la aceptación de la versión
  vigente del aviso, y guardar el cliente y su consentimiento en una sola operación (RN-S5-01).
- **FR-007**: La modificación de un cliente sin consentimiento de datos personales de la versión
  actual DEBE ofrecer la aceptación sin exigirla: si se marca, se registra junto con los cambios; si
  no, los cambios se guardan y el cliente sigue pendiente (RN-S5-04).
- **FR-008**: El registro de información facial DEBE exigir, validado en el backend, un
  consentimiento biométrico vigente de la versión actual, independiente del de datos personales
  (RN-S5-02).
- **FR-009**: Un consentimiento biométrico solo DEBE registrarse si el cliente tiene consentimiento
  de datos personales vigente.
- **FR-010**: Al publicarse una versión nueva del aviso, los consentimientos anteriores DEBEN
  conservarse sin cambios como historial y mostrarse como "Por actualizar" (RN-S5-04).
- **FR-011**: Solo el consentimiento biométrico se puede revocar en esta feature. El de datos
  personales no se revoca desde el sistema.

**Personal**

- **FR-012**: Los usuarios con rol administrador, recepcionista o entrenador DEBEN aceptar la
  versión vigente del aviso antes de usar cualquier otra función; mientras no lo hagan, el backend
  DEBE responder 403 a todo salvo consultar el aviso, consultar su sesión, aceptar el aviso y
  cerrar sesión.

**Revocación**

- **FR-013**: Solo el administrador DEBE poder revocar un consentimiento biométrico, con un motivo
  de 3 a 255 caracteres; el backend DEBE responder 403 a los demás roles.
- **FR-014**: La revocación DEBE eliminar de forma permanente toda la información facial del
  cliente (activa y desactivada), registrar la revocación con fecha, usuario y motivo, y hacer
  ambas cosas en una sola operación (RN-S5-05).
- **FR-015**: Tras confirmarse una revocación, el siguiente intento de acceso DEBE dejar de
  identificar al cliente sin reiniciar el sistema; esto incluye retirar su información facial de
  cualquier copia en memoria que use el punto de acceso.
- **FR-016**: La revocación NO DEBE eliminar ni modificar pagos, membresías, accesos ni el
  consentimiento de datos personales del cliente (RN-06, RN-S5-05).

**Consulta y auditoría**

- **FR-017**: La ficha del cliente DEBE mostrar al administrador y al recepcionista el estado, la
  versión y la fecha de cada tipo de consentimiento; el historial completo DEBE ser solo para el
  administrador.
- **FR-018**: La lista de clientes DEBE poder filtrarse por "Consentimiento pendiente".
- **FR-019**: Toda aceptación, consentimiento biométrico, aceptación del personal, revocación y
  eliminación de información facial DEBE registrarse en la auditoría (RN-S5-07).
- **FR-020**: Ninguna respuesta de consentimientos, del aviso ni de la auditoría DEBE incluir
  información facial ni la similitud de reconocimiento (RN-S5-06).

**Datos existentes**

- **FR-021**: Al aplicar la feature, cada cliente con información facial registrada antes (activa
  o desactivada) DEBE conservarse con un consentimiento biométrico de la versión "Previa al aviso",
  con la fecha y el usuario de su registro facial más reciente; los clientes existentes quedan sin
  consentimiento de datos personales (ajustado en `/speckit-plan`, research R-07).
- **FR-022**: Los cambios de base de datos DEBEN hacerse con la migración nueva
  `008_consentimientos.sql`, sin modificar migraciones ya aplicadas.

### Entidades clave

- **Versión del aviso de privacidad**: identificador de versión (por ejemplo "1.0"), fecha de
  vigencia y texto completo. La versión vigente es la de fecha de vigencia más reciente que ya
  empezó. Existe además la versión especial "Previa al aviso" para los rostros anteriores.
- **Consentimiento**: titular (un cliente o un usuario del personal, nunca ambos), tipo
  (`datos_personales` o `datos_biometricos`; el personal solo tiene `datos_personales`), versión
  aceptada, fecha y hora de aceptación, usuario que lo registró, y estado (vigente o revocado), con
  fecha, usuario y motivo de la revocación cuando aplique. Un titular tiene como máximo un
  consentimiento vigente por tipo; los demás forman su historial.
- **Datos del responsable**: nombre y domicilio que se insertan en el texto del aviso.
- **Información facial (existente)**: se elimina de forma permanente al revocar el consentimiento
  biométrico.
- **Auditoría (existente)**: recibe las acciones nuevas de aceptación, revocación y eliminación.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: El 100 % de los clientes dados de alta después de esta feature tiene un
  consentimiento de datos personales con versión, fecha y usuario.
- **SC-002**: El 100 % de los intentos de crear un cliente o registrar información facial sin el
  consentimiento correspondiente se rechazan, por la interfaz o directamente contra la API, y no
  dejan datos guardados.
- **SC-003**: Tras confirmar una revocación, el 100 % de los intentos de acceso posteriores de esa
  persona se rechazan como "Rostro no identificado", empezando por el primero y sin reiniciar el
  sistema.
- **SC-004**: Tras una revocación, el número de pagos, membresías y accesos del cliente es el mismo
  que antes, y no queda ninguna información facial suya.
- **SC-005**: Un visitante abre el aviso de privacidad sin iniciar sesión en menos de 2 segundos.
- **SC-006**: Un usuario del personal acepta el aviso y llega a su página principal en menos de
  1 minuto desde que inicia sesión.
- **SC-007**: El administrador encuentra el estado y el historial de consentimientos de un cliente
  en menos de 30 segundos desde la lista de clientes.
- **SC-008**: Cada aceptación, revocación y eliminación de información facial tiene exactamente un
  registro en la auditoría.

## Supuestos

Decisiones provisionales tomadas de la sección 9 de `docs/sprint-5.md`; se confirman o ajustan con
`/speckit-clarify`:

- **Quién otorga el consentimiento del cliente**: el personal marca la casilla en nombre del
  titular, en su presencia y después de mostrarle el aviso; queda registrado qué usuario lo marcó.
  No hay firma en un dispositivo del cliente (la firma está fuera de alcance).
- **Clientes y rostros existentes** (confirmado en Clarifications): no se bloquea el acceso facial. Los rostros conservan el
  consentimiento del Sprint 2 como versión "Previa al aviso" y quedan "Por actualizar" (FR-021).
  No hay periodo de gracia con fecha límite.
- **Dónde vive el aviso**: el texto de cada versión se publica junto con el sistema (por el equipo
  de desarrollo) y no se edita desde la interfaz; no hay un editor del aviso para el administrador.
- **Revocación de datos personales**: fuera de esta feature. Cancelar los datos personales choca con
  la conservación del historial financiero (RN-06) y se atiende fuera del sistema.
- **Responsable del gimnasio** (confirmado en Clarifications): su nombre y domicilio se fijan en la
  configuración del servidor (FR-003); el texto del aviso
  es una propuesta académica que debe revisar el responsable del proyecto.

Otros supuestos:

- Un intento de acceso de una persona revocada se rechaza como "Rostro no identificado" porque el
  sistema ya no tiene con qué identificarla; no se agrega un motivo de rechazo nuevo.
- Los usuarios con rol cliente no aceptan el aviso al iniciar sesión; su consentimiento lo registra
  el personal (confirmado en Clarifications).
- La consulta general de la auditoría no tiene pantalla propia en el sistema; el historial de
  consentimientos de la ficha del cliente sirve para demostrar el cumplimiento, y la auditoría
  queda en la base de datos.
- El reconocimiento facial, el punto de acceso y la desactivación del rostro del Sprint 2 se
  reutilizan; la desactivación conserva su comportamiento.

## Fuera de alcance

- Portal de autoservicio para que el cliente gestione sus derechos ARCO.
- Envío de correos o SMS de confirmación del consentimiento.
- Firma autógrafa o digital del aviso.
- Cifrado de campos adicionales de la base de datos más allá del existente.
- Dictamen jurídico del texto del aviso.
- Editor del aviso de privacidad dentro del sistema.
- Revocación del consentimiento de datos personales.
- Modo offline y caché local en el navegador.

## Justificación de alcance

- La protección de la información facial y su uso exclusivo para el control de acceso son
  principios de la constitución (III y XII) y reglas del contexto maestro (RN-12, sección 11). Esta
  feature los hace verificables con consentimientos registrados y la posibilidad de revocarlos.
- Es una ampliación posterior al MVP que se ejecuta antes de publicar el sistema en internet, como
  indica `docs/sprint-5.md`. La aprobación formal del equipo queda pendiente (principio VIII), y al
  cerrar el sprint DEBEN actualizarse `docs/project-context.md` (secciones 4, 14 y 16) y las reglas
  de negocio con RN-S5-01 a RN-S5-07.
