# Especificación de feature: Despliegue en producción y cierre del proyecto

**Rama de feature**: `007-despliegue-produccion`

**Creada**: 2026-11-28

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Sprint 6 de GymAccess según docs/sprint-6.md, tomando en
cuenta docs/project-context.md y docs/reglas.md. Preparar el código para producción y documentar el
despliegue con costo cero y sin tarjeta: frontend en Vercel (plan Hobby gratuito) y backend + MySQL
en Railway (prueba de 30 días y luego plan gratuito), con un solo proceso de backend por la caché de
rostros de la feature 005. Revisa primero qué dejó hecho la historia US6 de la feature 005
(variables obligatorias, errores sin trazas, README) para no repetirlo. Incluye: rechazo de la
contraseña de desarrollo Admin1234 en producción y una forma segura de crear el administrador de
producción, CORS por variable de entorno, variables PRIVACY_CONTROLLER_*, configuración de Vercel
para que las rutas de React funcionen al recargar, script de respaldo y restauración de MySQL que no
guarde archivos en el repositorio, y una plantilla de matriz de pruebas. No hay migraciones nuevas
salvo que sea indispensable."

## Clarifications

### Session 2026-11-28

- Q: ¿Con qué cuentas va a entrar el profesor al sistema desplegado? → A: Con cuentas de
  demostración distintas de la del administrador principal: una de administrador, una de
  recepcionista y una de entrenador, con contraseñas fuertes y que se desactivan al terminar la
  evaluación.
- Q: ¿Dónde se va a restaurar el respaldo para demostrar que funciona? → A: En la computadora de la
  desarrolladora, en una base local nueva del MariaDB de XAMPP (por ejemplo `gym_access_restore`),
  distinta de `gym_access` y de `gym_access_test`.
- Q: ¿Desde dónde se ejecutan las migraciones en la base de producción de Railway? → A: En Railway,
  de forma automática: un comando previo al despliegue ejecuta `db:migrate` antes de iniciar el
  backend.

## Punto de partida: lo que ya existe (feature 005, historia 6)

Esta feature **no repite** lo que ya está implementado y probado:

| Ya existe | Dónde | Qué falta en esta feature |
|---|---|---|
| El backend no arranca si falta `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_NAME`, `JWT_SECRET`, `CORS_ORIGIN` o `FACE_DATA_KEY`, con un mensaje en español y sin mostrar valores | `backend/src/config/env.js`, `backend/tests/env.test.js` | Exigir además, **solo en producción**, `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME` y `PRIVACY_CONTROLLER_ADDRESS`, y validar que `CORS_ORIGIN` sea HTTPS |
| `JWT_SECRET` de al menos 32 caracteres y `FACE_DATA_KEY` de 32 bytes | `env.js` | Nada |
| Errores internos con mensaje genérico, sin `stack` ni `sql` | manejador de errores y `errorHandler.unit.test.js` | Nada |
| CORS configurado con la variable `CORS_ORIGIN` (no fijo en `localhost`) | `backend/src/app.js` | Rechazar en producción un origen `http://` o `localhost` |
| Sección "Despliegue" genérica del `README.md` y limitación de un solo proceso | `README.md` | Guía concreta para Vercel y Railway, respaldo y restauración |
| Semilla del administrador que exige `ADMIN_CORREO` y `ADMIN_PASSWORD` con 8 a 72 caracteres, una letra y un número | `database/seeds/001_admin_inicial.js` | Rechazar `Admin1234` y contraseñas débiles en producción, y una forma de crear el administrador sin dejar la contraseña en archivos |
| Prueba de rendimiento del acceso facial (menos de 200 ms con 1 000 rostros) | `backend/tests/access-performance.test.js` | Medirlo también sobre el sistema desplegado |

La contraseña `Admin1234` no aparece en el código: es el valor que se usaba en los `.env` locales de
desarrollo. Esta feature impide que llegue a producción.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Configuración de producción segura (Prioridad: P1)

Como administrador de sistemas, quiero que el backend se niegue a iniciar en producción con valores
de desarrollo o incompletos para no exponer el sistema con una configuración insegura.

**Por qué esta prioridad**: es el requisito previo de cualquier despliegue público. Un servidor en
internet con secretos de desarrollo, sin contraseña de base de datos o con un aviso de privacidad sin
responsable incumple las reglas de seguridad (sección 11) y la ley de datos personales.

**Prueba independiente**: arrancar el backend con `NODE_ENV=production` quitando una variable a la
vez, o con un `CORS_ORIGIN` `http://localhost:5173`, y comprobar que termina con un mensaje claro;
con la configuración completa, arranca y `/api/health` responde.

**Criterios de aceptación (EARS)**:

1. Mientras el modo sea producción, si falta `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME` o
   `PRIVACY_CONTROLLER_ADDRESS`, entonces el sistema DEBE negarse a iniciar con un mensaje en español
   que nombre las variables faltantes sin mostrar ningún valor.
2. Mientras el modo sea producción, si `CORS_ORIGIN` no empieza con `https://` o apunta a
   `localhost` o `127.0.0.1`, entonces el sistema DEBE negarse a iniciar con un mensaje en español.
3. Mientras el modo no sea producción, el sistema DEBE iniciar sin `DB_PASSWORD` ni las variables
   `PRIVACY_CONTROLLER_*`, como hasta ahora.
4. Cuando el frontend desplegado hace una solicitud, el sistema DEBE aceptarla solo si su origen es
   exactamente el configurado en `CORS_ORIGIN`.
5. Si una solicitud llega desde un origen distinto al configurado, entonces el sistema DEBE
   responderla sin autorizar ese origen (el encabezado de origen permitido no coincide con él), de
   modo que el navegador la bloquee.
6. Mientras el servidor de la base de datos o del backend esté en una zona horaria distinta de la
   del gimnasio, cuando se registra un acceso, un pago o cualquier fecha con la hora del servidor,
   el sistema DEBE guardarla y agruparla con la fecha y hora del gimnasio (`APP_TIMEZONE`).

---

### Historia de usuario 2 - Administrador de producción sin credenciales de desarrollo (Prioridad: P1)

Como administrador de sistemas, quiero crear la cuenta administradora de producción de forma segura
y que la contraseña de desarrollo `Admin1234` no sirva en producción para que nadie entre con
credenciales conocidas.

**Por qué esta prioridad**: el flujo demostrable empieza con el inicio de sesión del administrador
con credenciales de producción (RN-S6-02). Sin esta historia no hay forma segura de entrar al
sistema desplegado.

**Prueba independiente**: en una base vacía con modo producción, ejecutar el comando de creación del
administrador con `Admin1234` y comprobar que se niega; con una contraseña fuerte, crea la cuenta e
iniciar sesión funciona. Intentar iniciar sesión en producción con `Admin1234` devuelve
"credenciales inválidas".

**Criterios de aceptación (EARS)**:

1. Mientras el modo sea producción, cuando se ejecuta la creación del administrador con la
   contraseña `Admin1234`, el sistema DEBE negarse a crearlo con un mensaje en español.
2. Mientras el modo sea producción, si la contraseña del administrador tiene menos de 12
   caracteres, o le falta una mayúscula, una minúscula o un número, entonces el sistema DEBE negarse
   a crearlo y explicar la regla.
3. Cuando se ejecuta la creación del administrador de producción, el sistema DEBE pedir la
   contraseña dos veces sin mostrarla en pantalla y crear la cuenta solo si ambas coinciden.
4. El sistema DEBE crear el administrador sin escribir la contraseña en ningún archivo del
   repositorio ni en la salida del comando.
5. Si ya existe un administrador, entonces el sistema DEBE informar que no creó otro, como hasta
   ahora.
6. Mientras el modo sea producción, si alguien intenta iniciar sesión con la contraseña
   `Admin1234`, entonces el sistema DEBE rechazarla con el mismo mensaje genérico de credenciales
   inválidas, aunque exista una cuenta con esa contraseña.
7. Mientras el modo sea producción, cuando el administrador crea o cambia la contraseña de un
   usuario a `Admin1234`, el sistema DEBE rechazarla con un error de validación.

---

### Historia de usuario 3 - Acceso público con HTTPS en Vercel y Railway (Prioridad: P1)

Como administrador, quiero abrir GymAccess desde una URL pública con HTTPS para operar el gimnasio en
línea y poder usar la cámara del navegador.

**Por qué esta prioridad**: es el entregable central del curso (sistema desplegado y funcionando).
La captura facial solo funciona en un contexto seguro (RN-S6-06).

**Prueba independiente**: siguiendo solo la guía de despliegue, otra persona publica el frontend en
Vercel y el backend y MySQL en Railway, abre la URL `https://…vercel.app`, inicia sesión, recarga
la página en `/clients` y la ruta sigue funcionando, y la estación de acceso activa la cámara.

**Criterios de aceptación (EARS)**:

1. Cuando un usuario abre la URL pública del frontend, el sistema DEBE responder por HTTPS con la
   pantalla de inicio de sesión conectada al backend.
2. Cuando un usuario recarga o abre directamente cualquier ruta de la aplicación (por ejemplo
   `/clients/5` o `/privacy`), el sistema DEBE mostrar esa pantalla en lugar de un error 404.
3. Cuando la estación de acceso abre la cámara en la URL pública, el sistema DEBE cargar los modelos
   de reconocimiento facial desde el mismo sitio del frontend.
4. El sistema DEBE ejecutar en producción una sola instancia del backend, y la guía DEBE explicar
   que no se deben agregar réplicas por la caché de rostros en memoria.
5. Cuando el proveedor del backend consulta `/api/health`, el sistema DEBE responder que está
   disponible.
6. El sistema DEBE contar con una guía en el `README.md` con los comandos de compilación del
   frontend, de inicio del backend, de migración y de creación del administrador, y con la lista de
   variables que se configuran en cada proveedor.

---

### Historia de usuario 4 - Base de datos de producción con respaldo y restauración (Prioridad: P2)

Como administrador de sistemas, quiero aplicar las migraciones en la base de producción y poder
respaldarla y restaurarla para recuperar la información ante una falla.

**Por qué esta prioridad**: el flujo demostrable incluye mostrar el respaldo y su restauración
(paso 4). El sistema puede operar sin él unos días, pero no debe entregarse sin él.

**Prueba independiente**: aplicar las migraciones 001 a 008 en una base vacía, registrar datos,
ejecutar el respaldo, restaurarlo en una base de prueba distinta y comprobar que tiene las mismas
tablas y la misma cantidad de filas, con tildes correctas.

**Criterios de aceptación (EARS)**:

1. Cuando se aplican las migraciones sobre una base vacía, el sistema DEBE dejar las migraciones
   001 a 008 registradas, con el esquema completo y los índices del Sprint 4.
2. Cuando Railway despliega una versión nueva del backend, el sistema DEBE aplicar las migraciones
   pendientes antes de iniciarla y no volver a aplicar las ya registradas.
3. Si una migración falla durante el despliegue, entonces el sistema DEBE detener el despliegue y
   dejar en servicio la versión anterior del backend.
4. Cuando se ejecuta el respaldo, el sistema DEBE generar un archivo con la estructura y los datos
   de la base, con la fecha y hora en el nombre, y mostrar su ruta.
5. Si la carpeta de destino del respaldo está dentro del repositorio, entonces el sistema DEBE
   negarse a escribir el archivo y explicar por qué.
6. Cuando no se indica la carpeta de destino, el sistema DEBE guardar el respaldo en una carpeta
   del usuario fuera del repositorio.
7. Cuando se restaura un respaldo, el sistema DEBE pedir de forma explícita el nombre de la base de
   destino y cargar en ella la estructura y los datos del archivo.
8. Si la base de destino de la restauración es la configurada como base de la aplicación
   (`DB_NAME`) o la de pruebas (`DB_NAME_TEST`), entonces el sistema DEBE negarse a restaurar en
   ella.
9. Cuando la base de destino de la restauración no existe, el sistema DEBE crearla con `utf8mb4`
   antes de cargar el respaldo.
10. Si la base de destino de la restauración ya tiene tablas, entonces el sistema DEBE negarse a
   restaurar salvo que se confirme de forma explícita que se reemplazarán.
11. Cuando termina una restauración, el sistema DEBE mostrar el número de tablas restauradas y
   comprobar que el texto con tildes y eñes se conserva.
12. El sistema DEBE ejecutar el respaldo y la restauración sin mostrar la contraseña de la base en
   pantalla ni dejarla en el archivo de respaldo.

---

### Historia de usuario 5 - Matriz de pruebas y evidencia (Prioridad: P2)

Como líder de proyecto, quiero una plantilla de matriz de pruebas para ejecutarla sobre el sistema
desplegado y registrar los resultados que sustentan el cierre en Jira y en Notion.

**Por qué esta prioridad**: el cierre exige evidencia que coincida con el estado real (RN-S6-07). La
plantilla se llena después del despliegue.

**Prueba independiente**: abrir la plantilla, comprobar que cubre el flujo principal y las reglas
de seguridad, y llenar un caso con resultado y evidencia.

**Criterios de aceptación (EARS)**:

1. El sistema DEBE incluir una plantilla de matriz de pruebas con, por caso: identificador,
   requisito o regla que verifica, rol, pasos, resultado esperado, resultado (Aprobado o No
   aprobado), evidencia y fecha.
2. La plantilla DEBE incluir casos para cada paso del flujo principal (registro de cliente con
   consentimiento, membresía, pago, registro facial, acceso facial, consulta de accesos, dashboard y
   reporte exportado), para el respaldo y la restauración, y para RN-S6-01 a RN-S6-06.
3. La plantilla DEBE incluir casos de permisos con cada cuenta de demostración (administrador,
   recepcionista y entrenador), por ejemplo que el entrenador no ve información financiera.
4. La plantilla DEBE incluir un caso para medir el tiempo del acceso facial en el sistema
   desplegado y registrar el percentil 95.
5. Cuando un caso no se aprueba, la plantilla DEBE tener un espacio para el defecto encontrado y su
   seguimiento.

---

### Historia de usuario 6 - Auditoría del código, deuda técnica y paquete de entrega (Prioridad: P3)

Como desarrolladora, quiero auditar el código (ES Modules, consultas parametrizadas, secretos y
rendimiento), documentar la deuda técnica con un dictamen de producción y reunir el paquete de
entrega para el profesor.

**Por qué esta prioridad**: son entregables documentales del cierre. Dependen de que el sistema ya
esté desplegado y probado.

**Prueba independiente**: revisar el documento de auditoría y comprobar que cada hallazgo indica
archivo, riesgo y decisión, y que el dictamen es coherente con los resultados de la matriz.

**Criterios de aceptación (EARS)**:

1. El sistema DEBE incluir un documento de auditoría con el resultado de cada revisión: uso de
   `require` o `module.exports` en el backend, consultas SQL armadas con texto del usuario, secretos
   en el repositorio y rendimiento del acceso facial.
2. El documento DEBE listar la deuda técnica conocida, incluido el modo sin conexión (GYM-12) como
   riesgo aceptado y la limitación de un solo proceso del backend.
3. El documento DEBE terminar con un dictamen de producción (apto, apto con riesgos aceptados o no
   apto) justificado con la matriz de pruebas.
4. El sistema DEBE incluir una lista del paquete de entrega (URL, cómo se entregan las credenciales,
   video y enlaces a Notion y Jira) sin ninguna credencial escrita.

---

### Casos límite

- **Variable presente pero vacía** (por ejemplo `PRIVACY_CONTROLLER_NAME=` en Railway): cuenta como
  faltante en producción.
- **`CORS_ORIGIN` con barra final** (`https://gymaccess.vercel.app/`): el navegador envía el origen
  sin barra; la validación lo normaliza o lo rechaza con un mensaje que lo explique, pero no lo deja
  pasar sin que funcione.
- **URLs de vista previa de Vercel** (cada rama genera otra URL): no se aceptan; solo el origen de
  producción configurado.
- **`Admin1234` con otras mayúsculas** (`admin1234`): también se rechaza en producción; la
  comparación no distingue mayúsculas.
- **Terminal que no permite ocultar lo que se escribe** (por ejemplo Git Bash en Windows): la
  creación del administrador se niega a pedir la contraseña y explica que se ejecute en PowerShell
  o CMD. Nunca acepta la contraseña como argumento ni desde un archivo.
- **Archivo de conexión de producción incompleto**: si al archivo `.env` local de producción le
  falta una variable de conexión, el comando se niega a continuar en lugar de usar los valores de
  desarrollo de `database/.env`.
- **Respaldo con la base inaccesible** (credenciales o red incorrectas): el comando termina con un
  mensaje claro y no deja un archivo vacío o a medias.
- **Restaurar sobre la base de producción o de desarrollo por error**: la restauración se hace en una
  base local nueva (por ejemplo `gym_access_restore`); se niega a usar `DB_NAME` o `DB_NAME_TEST`,
  y la confirmación explícita del criterio 10 de la historia 4 protege cualquier otra base con tablas.
- **Respaldo de MySQL de Railway restaurado en MariaDB local**: el respaldo debe cargar en el
  MariaDB de XAMPP; las tablas ya usan `utf8mb4_unicode_ci`, que ambos aceptan. Si el volcado trae
  una sintaxis que MariaDB no admite, la restauración lo reporta con un mensaje claro.
- **Respaldo contra un servidor de otra versión** (MySQL 8+ de Railway respaldado desde una
  computadora con MariaDB): el respaldo usa la conexión de la aplicación y no depende de
  herramientas de volcado instaladas. Si el servidor rechaza la conexión, el comando lo informa con
  el código de error.
- **Fin de la prueba de Railway**: al pasar al plan gratuito los recursos bajan; si el servicio se
  suspende por falta de crédito, la guía explica cómo comprobarlo y que es un riesgo aceptado.
- **Arranque en frío**: después de un reinicio, la caché de rostros se recarga antes del primer
  acceso (comportamiento de la feature 005); la medición del percentil 95 se toma con la caché
  cargada.
- **El navegador niega la cámara** en la URL pública: la estación muestra el mensaje existente de
  permiso denegado.

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: Mientras `NODE_ENV` sea `production`, el backend DEBE exigir, además de las variables
  ya obligatorias, `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME` y `PRIVACY_CONTROLLER_ADDRESS`, y no
  iniciar si falta alguna o está vacía.
- **FR-002**: Mientras `NODE_ENV` sea `production`, el backend DEBE rechazar al iniciar un
  `CORS_ORIGIN` que no use `https://` o que apunte a `localhost` o `127.0.0.1`.
- **FR-003**: Los mensajes de arranque fallido DEBEN estar en español, nombrar las variables y no
  mostrar sus valores.
- **FR-004**: Fuera de producción, el arranque y las pruebas DEBEN funcionar como hasta ahora, sin
  exigir las variables nuevas.
- **FR-005**: La creación del administrador en producción DEBE rechazar `Admin1234` (sin distinguir
  mayúsculas) y cualquier contraseña de menos de 12 caracteres o sin mayúscula, minúscula y número.
- **FR-006**: La creación del administrador de producción DEBE ejecutarse desde la computadora de
  la desarrolladora con la conexión pública de MySQL de Railway escrita en un archivo `.env` local
  ignorado por Git; DEBE pedir la contraseña dos veces sin mostrarla, no aceptarla como argumento
  ni guardarla, y mostrar la base de destino (sin la contraseña) para confirmarla antes de crear la
  cuenta.
- **FR-007**: En producción, el inicio de sesión DEBE rechazar la contraseña `Admin1234` con el
  mensaje genérico de credenciales inválidas, y el alta y la modificación de usuarios DEBEN
  rechazarla con un error de validación.
- **FR-008**: El frontend DEBE incluir la configuración de Vercel para que cualquier ruta de la
  aplicación devuelva la aplicación al recargar, sin afectar los archivos estáticos ni los modelos
  faciales.
- **FR-009**: El backend DEBE incluir la configuración de Railway con el comando previo al
  despliegue que aplica las migraciones, el comando de inicio, la comprobación de salud en
  `/api/health` y una sola réplica.
- **FR-010**: El proyecto DEBE incluir un comando de respaldo de MySQL que genere un archivo con
  estructura y datos en `utf8mb4`, con fecha y hora en el nombre, en una carpeta fuera del
  repositorio, y que se niegue a escribir dentro del repositorio.
- **FR-011**: El proyecto DEBE incluir un comando de restauración que exija el nombre de la base de
  destino, se niegue a usar `DB_NAME` o `DB_NAME_TEST`, cree la base si no existe, se niegue a
  reemplazar una base con tablas sin confirmación explícita y reporte las
  tablas restauradas.
- **FR-012**: Los comandos de respaldo y restauración DEBEN leer las credenciales de las variables
  de entorno de `database/` y no mostrarlas ni escribirlas en el respaldo.
- **FR-013**: `.gitignore` DEBE excluir los archivos de respaldo (`*.sql.gz` y carpetas de
  respaldo) por si alguien los copia al repositorio.
- **FR-014**: El `README.md` DEBE reemplazar la guía genérica de despliegue por una guía para Vercel
  y Railway: crear los servicios, variables de cada uno (sin valores reales), migraciones, creación
  del administrador, compilación, comprobación final, respaldo y restauración, límites del plan
  gratuito y la limitación de un solo proceso.
- **FR-015**: `backend/.env.example`, `database/.env.example` y `frontend/.env.example` DEBEN
  documentar las variables de producción nuevas sin valores sensibles.
- **FR-016**: El proyecto DEBE incluir una plantilla de matriz de pruebas con los campos y casos de
  la historia 5.
- **FR-017**: El proyecto DEBE incluir el documento de auditoría, deuda técnica y dictamen, y la
  lista del paquete de entrega, de la historia 6.
- **FR-018**: Esta feature NO DEBE agregar migraciones nuevas, salvo que la auditoría encuentre un
  defecto de esquema que lo haga indispensable; en ese caso se justifica en el documento de
  auditoría.
- **FR-019**: Ningún archivo del repositorio DEBE contener secretos, contraseñas reales, URLs de
  conexión con contraseña ni respaldos.
- **FR-020**: La guía de despliegue y el paquete de entrega DEBEN indicar crear tres cuentas de
  demostración para el profesor (administrador, recepcionista y entrenador), distintas de la cuenta
  del administrador principal, con contraseñas de al menos 12 caracteres con mayúscula, minúscula y
  número, y desactivarlas al terminar la evaluación.
- **FR-021**: Las conexiones del backend a la base de datos DEBEN usar la zona horaria del gimnasio
  (`APP_TIMEZONE`), de modo que las fechas y horas guardadas con la hora del servidor y las
  agrupaciones por día coincidan con las del gimnasio aunque el servidor esté en UTC.

### Entidades clave

No hay entidades nuevas ni cambios de esquema. Se usan:

- **Usuario administrador** (`usuarios`): la cuenta de producción que se crea con el comando seguro.
- **Respaldo**: archivo fuera del repositorio con la estructura y los datos de la base, nombrado
  con la base, la fecha y la hora.
- **Caso de la matriz de pruebas**: fila de la plantilla con requisito, pasos, resultado esperado,
  resultado, evidencia y fecha.
- **Hallazgo de auditoría**: archivo, descripción, riesgo y decisión (corregido, aceptado o
  pendiente).

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: El 100 % de las combinaciones de variables faltantes o inválidas de producción (cada
  variable obligatoria por separado y cada origen inválido) impiden el arranque con un mensaje en
  español que no muestra valores.
- **SC-002**: En producción, el 100 % de los intentos de crear el administrador o iniciar sesión
  con `Admin1234` se rechazan.
- **SC-003**: Una persona que no participó en el desarrollo despliega el sistema completo siguiendo
  solo la guía del `README.md` en menos de 2 horas. *Si nadie externo lo realiza antes de la
  entrega, se registra como "no medido por otra persona".*
- **SC-004**: La URL pública responde por HTTPS y el 100 % de las rutas de la aplicación probadas
  en la matriz se abren correctamente al recargar.
- **SC-005**: El 95 % de las validaciones de acceso facial en el sistema desplegado se resuelven en
  menos de 200 ms, medidas en el servidor con la caché cargada.
- **SC-006**: Un respaldo restaurado en una base de prueba tiene las mismas tablas y la misma
  cantidad de filas por tabla que el original, y el texto con tildes se conserva.
- **SC-007**: El flujo principal completo (cliente, membresía, pago, rostro, acceso, consultas y
  reporte exportado) se recorre en el sistema desplegado en menos de 10 minutos.
- **SC-008**: Las suites de pruebas del backend y del frontend pasan al 100 % antes de la entrega.
- **SC-009**: El costo del despliegue durante el periodo del curso es de $0 y no requiere registrar
  una tarjeta.
- **SC-010**: Cero secretos, credenciales reales o respaldos en el repositorio, verificados con una
  búsqueda antes de la entrega.

## Supuestos

- **Proveedores**: frontend en Vercel (plan Hobby gratuito) y backend + MySQL en Railway (prueba de
  30 días y después plan gratuito), sin tarjeta. El HTTPS lo dan los subdominios de cada proveedor
  (`*.vercel.app` y `*.up.railway.app`); no se compra un dominio propio.
- **Riesgo aceptado del plan gratuito**: al terminar la prueba de Railway los recursos y el crédito
  mensual bajan, y el servicio puede suspenderse si se agota. Se documenta como riesgo aceptado; el
  costo que se registra en Notion es $0.
- **Un solo proceso**: el backend corre en una sola instancia de Railway por la caché de rostros de
  la feature 005. Balanceo, alta disponibilidad y escalado quedan fuera de alcance.
- **Modelos faciales**: se sirven desde el mismo sitio de Vercel; los copia el `postinstall` del
  frontend durante la compilación, como en local. No se usa un CDN.
- **Nombres de variables**: `docs/sprint-6.md` menciona `DB_NOMBRE`, `DB_USUARIO` y
  `DB_CONTRASENA`; el código usa `DB_NAME`, `DB_USER` y `DB_PASSWORD` desde el Sprint 1. Se conservan
  los nombres del código y RN-S6-01 se interpreta con ellos.
- **Migraciones en producción**: las aplica Railway en cada despliegue con un comando previo al
  inicio del backend (`db:migrate`), usando las variables del servicio; no hace falta un
  `database/.env` con credenciales de producción en la computadora de la desarrolladora.
- **Administrador en producción**: se crea una sola vez desde la computadora de la desarrolladora,
  con la conexión pública de MySQL de Railway en un archivo `.env` local ignorado por Git (por
  ejemplo `database/.env.production`). El mismo archivo sirve para el respaldo de producción.
- **Frecuencia de respaldos**: manual, antes de cada despliegue y una vez por semana durante el
  curso, guardados en la computadora de la desarrolladora fuera del repositorio.
- **Prueba de restauración**: se demuestra en la computadora de la desarrolladora, restaurando el
  respaldo de producción en una base local nueva del MariaDB de XAMPP (por ejemplo
  `gym_access_restore`). No se crea una segunda base en Railway. Los respaldos
  automáticos programados quedan fuera de alcance.
- **Regla de contraseña de producción** (12 caracteres con mayúscula, minúscula y número) solo
  aplica al comando de creación del administrador en producción. La regla general de usuarios del
  Sprint 1 no cambia, salvo el rechazo de `Admin1234` en producción.
- **Datos de demostración**: en producción se cargan solo datos ficticios creados desde la
  aplicación (clientes de prueba con consentimiento). Las credenciales para el profesor se entregan
  por un canal privado, nunca en el repositorio ni en Notion público.
- **Cuentas del profesor**: el administrador principal crea desde la aplicación tres cuentas de
  demostración (administrador, recepcionista y entrenador), distintas de la suya, con contraseñas
  de producción (FR-020).
- **Matriz de pruebas**: la plantilla vive en el repositorio en Markdown; sus resultados se copian a
  Notion (bitácora de calidad) y se enlazan desde Jira. Llenar Notion y Jira, grabar el video y
  personalizar el sitio de Notion son entregables del curso fuera del código.
- **Modo sin conexión** (GYM-12): fuera de alcance; se documenta como deuda técnica y riesgo
  aceptado.
- **Fecha límite**: 30 de noviembre de 2026; el alcance se mantiene mínimo.
