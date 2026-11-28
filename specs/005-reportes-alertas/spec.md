# Especificación de feature: Reportes, alertas de vencimiento y optimización para despliegue

**Rama de feature**: `005-reportes-alertas`

**Creada**: 2026-11-27

**Estado**: Implementada (falta la validación manual de T087)

**Entrada**: Descripción del usuario: "Sprint 4 de reportes de GymAccess según
docs/sprint-4-reportes.md, tomando en cuenta docs/project-context.md y docs/reglas.md. Es una
feature nueva, distinta de 004-reservas-clases que ya está implementada. Reportes de ingresos y de
accesos con filtros por fecha, alertas de membresías que vencen en 5 días o menos, exportación a
PDF y CSV, e índices de base de datos. La migración nueva debe ser 007_reportes_indices.sql."

## Clarifications

### Session 2026-11-27

- Q: ¿El indicador "por vencer" del dashboard del Sprint 3 (de 0 a 6 días) debe cambiar a 0–5 días
  como las alertas nuevas, o cada pantalla conserva su ventana? → A: Unificar en 0–5 días: el
  dashboard, el panel de alertas y el módulo de membresías usan la misma definición de membresía por
  vencer; se ajustan FR-003 y FR-004 del dashboard y sus pruebas.
- Q: En el reporte de accesos, ¿las horas pico se agrupan por franjas de una hora exacta o por
  turnos del día? → A: Por 24 franjas de una hora exacta (00:00–00:59 a 23:00–23:59); la hora pico
  es la franja con más accesos y no hay subtotales por turno.
- Q: ¿El reporte de accesos es solo para el administrador, o también pueden consultarlo el
  recepcionista y el entrenador? → A: Solo el administrador lo consulta y lo exporta; el
  recepcionista y el entrenador conservan únicamente la consulta de accesos existente del Sprint 2.
- Q: ¿El límite de 200 ms de la validación de acceso cubre solo la búsqueda del cliente y su
  membresía, o todo el intento en el servidor? → A: Todo el procesamiento del intento en el
  servidor (comparación del rostro, validación de la membresía y registro del acceso), sin incluir
  la captura en el navegador ni la red.
  - Nota de `/speckit-plan` (2026-11-27): la medición de research R-01 mostró unos 770 ms por
    intento con 1 000 rostros; el plan agrega una caché en memoria de los rostros activos (R-02).
    La medición de R-05 mostró que un PDF con más de 5 000 filas tarda más de 2 s en generarse, por
    eso se agregaron los criterios 12 y 13 de la historia 4.
- Q: ¿El CSV de cada reporte trae solo el detalle de registros o también los totales y desgloses?
  → A: Solo el detalle (una fila de encabezados y una fila por registro); los totales y desgloses
  van únicamente en el PDF.

## Escenarios de usuario y pruebas *(obligatorio)*

Todos los criterios de aceptación siguen los patrones EARS del principio VI de la constitución
(Ubicuo, CUANDO, MIENTRAS, SI... ENTONCES, DONDE).

Términos usados en este documento:

- **Periodo**: rango de fechas del reporte, de una fecha inicial a una fecha final, ambas incluidas,
  según la zona horaria del gimnasio.
- **Ingreso**: pago registrado y no anulado (estado "pagado") cuya fecha de pago cae en el periodo.
  Los pagos anulados no cuentan como ingreso.
- **Membresía por vencer**: membresía activa, de un cliente activo, cuya fecha de fin está entre hoy
  y 5 días después, ambos incluidos (de 0 a 5 días restantes), y sin otra membresía del mismo
  cliente que empiece después (los clientes que ya renovaron no aparecen).
- **Hora pico**: franja de una hora exacta (por ejemplo, 08:00 a 08:59) con más accesos del
  periodo.
- **Exportación**: archivo descargable (PDF o CSV) con los mismos filtros que el reporte en
  pantalla. El PDF lleva los totales, los desgloses y, hasta 5 000 registros, el detalle; el CSV
  lleva solo el detalle (historia 4).

### Historia de usuario 1 — Reporte financiero de ingresos (Prioridad: P1)

Como administrador, quiero consultar un reporte de ingresos por rango de fechas, desglosado por tipo
de membresía y método de pago, para auditar las finanzas del gimnasio.

**Por qué esta prioridad**: es el reporte con mayor valor para el negocio y el centro del flujo
demostrable del sprint; sin él no hay nada financiero que exportar.

**Prueba independiente**: con pagos registrados en distintos métodos y tipos de membresía, el
administrador elige el mes actual, genera el reporte y comprueba que el total y cada desglose
coinciden con la suma de los pagos no anulados del mes; un recepcionista intenta abrir el mismo
reporte y el sistema lo rechaza.

**Criterios de aceptación (EARS)**:

1. CUANDO el administrador abra el módulo de Reportes, el sistema DEBE proponer como periodo el mes
   actual (del día 1 a hoy).
2. CUANDO el administrador genere el reporte financiero con un periodo válido, el sistema DEBE
   mostrar el total recaudado en el periodo, igual a la suma de los ingresos del periodo.
3. CUANDO el administrador genere el reporte financiero con un periodo válido, el sistema DEBE
   mostrar el total y el número de pagos por cada método de pago (efectivo, tarjeta,
   transferencia).
4. CUANDO el administrador genere el reporte financiero con un periodo válido, el sistema DEBE
   mostrar el total y el número de pagos por cada tipo de membresía.
5. CUANDO el administrador genere el reporte financiero con un periodo válido, el sistema DEBE
   mostrar el detalle de los pagos del periodo con fecha, cliente, tipo de membresía, método de pago
   y monto, ordenado del más reciente al más antiguo.
6. DONDE el administrador elija un método de pago como filtro, el sistema DEBE incluir en el
   reporte solo los pagos de ese método.
7. SI un pago del periodo está anulado, ENTONCES el sistema NO DEBE sumarlo en ningún total ni
   mostrarlo en el detalle.
8. SI el periodo no tiene ingresos, ENTONCES el sistema DEBE mostrar los totales en cero y una tabla
   vacía con la leyenda "No hay registros para este periodo", sin errores en la pantalla.
9. SI la fecha inicial es posterior a la fecha final, ENTONCES el sistema DEBE rechazar la consulta
   y mostrar el mensaje "La fecha inicial no puede ser posterior a la fecha final".
10. SI el periodo abarca más de 366 días, ENTONCES el sistema DEBE rechazar la consulta y mostrar el
    mensaje "El periodo no puede ser mayor a un año".
11. SI un usuario con rol recepcionista, entrenador o cliente solicita el reporte financiero,
    ENTONCES el sistema DEBE rechazar la solicitud con un error de permisos (403) y no devolver
    ningún dato financiero.
12. CUANDO el administrador genere el reporte financiero, el sistema DEBE registrar en la auditoría
    el usuario, la fecha y hora y el periodo consultado.

---

### Historia de usuario 2 — Reporte de accesos y horas pico (Prioridad: P1)

Como administrador, quiero consultar el historial consolidado de accesos autorizados y rechazados,
con filtros por fecha y por cliente, para analizar las horas pico y los patrones de asistencia.

**Por qué esta prioridad**: el control de acceso es el núcleo del sistema; conocer la concurrencia
permite planear personal y horarios, y es el segundo reporte exportable del sprint.

**Prueba independiente**: con accesos registrados a distintas horas, el administrador genera el
reporte de la semana y comprueba los totales de autorizados y rechazados, los rechazos por motivo y
que la hora con más accesos aparece marcada como hora pico; al filtrar por un cliente solo ve sus
accesos.

**Criterios de aceptación (EARS)**:

1. CUANDO el administrador genere el reporte de accesos con un periodo válido, el sistema DEBE
   mostrar el total de accesos, el total de autorizados y el total de rechazados del periodo.
2. CUANDO el administrador genere el reporte de accesos con un periodo válido, el sistema DEBE
   mostrar el número de rechazos por cada motivo de rechazo.
3. CUANDO el administrador genere el reporte de accesos con un periodo válido, el sistema DEBE
   mostrar el número de accesos en cada una de las 24 franjas de una hora exacta (00:00–00:59 a
   23:00–23:59), sumando todos los días del periodo e incluyendo las franjas con cero accesos.
4. CUANDO el administrador genere el reporte de accesos con accesos en el periodo, el sistema DEBE
   destacar como "Hora pico" la franja (o las franjas empatadas) con más accesos.
5. CUANDO el administrador genere el reporte de accesos con un periodo válido, el sistema DEBE
   mostrar el detalle de los accesos con fecha y hora, cliente (o "No identificado"), resultado y
   motivo de rechazo, ordenado del más reciente al más antiguo.
6. DONDE el administrador elija un cliente como filtro, el sistema DEBE incluir en totales, franjas
   y detalle solo los accesos de ese cliente.
7. DONDE el administrador elija un resultado (autorizado o rechazado) como filtro, el sistema DEBE
   incluir en totales, franjas y detalle solo los accesos con ese resultado.
8. SI el periodo no tiene accesos, ENTONCES el sistema DEBE mostrar los totales en cero, ninguna
   hora pico y una tabla vacía con la leyenda "No hay registros para este periodo", sin errores en
   la pantalla.
9. SI la fecha inicial es posterior a la fecha final o el periodo abarca más de 366 días, ENTONCES
   el sistema DEBE rechazar la consulta con el mismo mensaje del reporte financiero.
10. SI un usuario con rol recepcionista, entrenador o cliente solicita el reporte de accesos,
    ENTONCES el sistema DEBE rechazar la solicitud con un error de permisos (403).
11. El sistema NO DEBE incluir en el reporte de accesos descriptores faciales, imágenes ni el valor
    de similitud del reconocimiento.

---

### Historia de usuario 3 — Alertas de membresías por vencer (Prioridad: P1)

Como recepcionista o administrador, quiero ver un panel de alertas con los clientes cuya membresía
vence en los próximos 5 días para gestionar su renovación a tiempo.

**Por qué esta prioridad**: es la única historia que usa recepción a diario y ayuda directamente a
conservar clientes; es independiente de los reportes.

**Prueba independiente**: con clientes cuya membresía vence hoy, en 5 días y en 6 días, y uno que ya
renovó, un recepcionista abre la página principal y ve solo a los dos primeros, destacados en
amarillo y con los días restantes; un entrenador no puede ver el panel.

**Criterios de aceptación (EARS)**:

1. CUANDO un administrador o recepcionista abra la página principal, el sistema DEBE mostrar el
   panel "Alertas de vencimiento próximo" con los clientes que tienen una membresía por vencer.
2. El sistema DEBE mostrar en cada alerta el nombre del cliente, su teléfono, el tipo de membresía,
   la fecha de fin y los días restantes.
3. SI la membresía vence hoy, ENTONCES el sistema DEBE mostrar "Vence hoy" en lugar de los días
   restantes.
4. El sistema DEBE ordenar las alertas por fecha de fin, de la más próxima a la más lejana, y luego
   por apellido.
5. SI la fecha de fin de la membresía está a más de 5 días de hoy, ENTONCES el sistema NO DEBE
   mostrarla en el panel.
6. SI el cliente ya tiene registrada otra membresía que empieza después de la que vence, ENTONCES
   el sistema NO DEBE mostrarlo en el panel.
7. SI la membresía está suspendida, cancelada o vencida, o el cliente está inactivo, ENTONCES el
   sistema NO DEBE mostrarla en el panel.
8. CUANDO un administrador o recepcionista abra la sección de membresías de la ficha del cliente,
   el sistema DEBE destacar en color amarillo de alerta, con un texto que indique "Por vencer", las
   membresías por vencer.
9. SI no hay membresías por vencer, ENTONCES el sistema DEBE mostrar en el panel la leyenda "No hay
   membresías por vencer en los próximos 5 días".
10. SI un usuario con rol entrenador o cliente solicita las alertas de vencimiento, ENTONCES el
    sistema DEBE rechazar la solicitud con un error de permisos (403).
11. CUANDO el usuario elija una alerta, el sistema DEBE abrir la ficha del cliente para iniciar la
    renovación con el flujo existente.
12. CUANDO el administrador abra el dashboard, el sistema DEBE mostrar como número de clientes "por
    vencer" el mismo número de clientes que muestra el panel de alertas (de 0 a 5 días restantes).
13. CUANDO el administrador abra el dashboard, el sistema DEBE listar como "por vencer" las primeras
    20 alertas del panel, en el mismo orden.

---

### Historia de usuario 4 — Exportación de reportes a PDF y CSV (Prioridad: P2)

Como administrador, quiero descargar los reportes financiero y de accesos en PDF y en CSV para
archivarlos o presentarlos fuera del sistema.

**Por qué esta prioridad**: depende de que existan las historias 1 y 2; agrega valor para
presentación y archivo, pero los reportes ya son útiles en pantalla.

**Prueba independiente**: el administrador genera el reporte financiero del mes, descarga el PDF y
el CSV, y comprueba que el PDF tiene los mismos totales y filas que la pantalla y el CSV las mismas
filas; abre el CSV en una
hoja de cálculo y los nombres con tildes y eñes se ven correctamente.

**Criterios de aceptación (EARS)**:

1. CUANDO el administrador pulse "Exportar PDF" en un reporte generado, el sistema DEBE descargar un
   documento con el encabezado "GymAccess", el nombre del reporte, el periodo, los filtros
   aplicados, la fecha y hora de generación y el nombre de quien lo generó.
2. CUANDO el administrador exporte el reporte financiero a PDF, el sistema DEBE incluir el total
   recaudado, los desgloses por método de pago y por tipo de membresía y el detalle de pagos.
3. CUANDO el administrador exporte el reporte de accesos a PDF, el sistema DEBE incluir los totales,
   los rechazos por motivo, los accesos por franja horaria con la hora pico y el detalle de accesos.
4. CUANDO el administrador pulse "Exportar CSV" en un reporte generado, el sistema DEBE descargar un
   archivo CSV con una fila de encabezados con los nombres de las columnas en español y una fila por
   cada registro del detalle, sin filas de totales ni desgloses.
5. El sistema DEBE generar el CSV de forma que una hoja de cálculo muestre correctamente las tildes
   y eñes al abrirlo.
6. El sistema DEBE nombrar cada archivo con el tipo de reporte y el periodo, por ejemplo
   `reporte-ingresos_2026-11-01_2026-11-30.pdf`.
7. El sistema DEBE incluir en cada exportación exactamente los registros del reporte con los mismos
   filtros (y, en el PDF, los mismos totales y desgloses), aunque el detalle en pantalla esté
   paginado.
8. SI el reporte generado no tiene registros, ENTONCES el sistema DEBE desactivar los botones de
   exportación y mantener visible la leyenda "No hay registros para este periodo".
9. El sistema NO DEBE dejar guardado en el servidor ningún archivo exportado después de entregarlo.
10. CUANDO el administrador exporte un reporte, el sistema DEBE registrar en la auditoría el usuario,
    la fecha y hora, el tipo de reporte, el formato y el periodo.
11. SI un usuario que no es administrador solicita una exportación, ENTONCES el sistema DEBE
    rechazar la solicitud con un error de permisos (403).
12. SI el detalle del reporte tiene más de 5 000 registros, ENTONCES el sistema DEBE generar el PDF
    con el encabezado, los totales y los desgloses, sin la tabla de detalle, y con la nota "El
    detalle tiene N registros; descárgalo en CSV".
13. SI el detalle del reporte tiene más de 100 000 registros, ENTONCES el sistema DEBE desactivar
    "Exportar CSV" y mostrar el mensaje "El reporte tiene demasiados registros para exportar.
    Reduce el periodo".

---

### Historia de usuario 5 — Respuestas rápidas en acceso facial y reportes (Prioridad: P2)

Como desarrollador del sistema, quiero que la base de datos tenga índices en las columnas que se
filtran con frecuencia para que la validación de acceso facial y los reportes respondan rápido.

**Por qué esta prioridad**: no agrega funciones visibles, pero garantiza que el acceso en la
entrada del gimnasio siga siendo inmediato cuando crezcan los datos.

**Prueba independiente**: con una base de datos de prueba cargada con volumen de referencia, se
miden la validación de acceso y la generación de cada reporte, y se comprueba que la base de datos
se reconstruye desde cero con todas las migraciones.

**Criterios de aceptación (EARS)**:

1. CUANDO el servidor reciba un intento de acceso por reconocimiento facial, el sistema DEBE
   comparar el rostro, validar la membresía del cliente identificado, registrar el acceso y
   responder en menos de 200 milisegundos, medidos en el servidor desde que recibe el intento hasta
   que envía la respuesta, con el volumen de referencia.
2. El sistema DEBE contar con un índice explícito en cada llave foránea y en cada columna de filtro
   frecuente de los reportes y alertas (cliente, fecha de pago, fecha y hora de acceso, estado y
   fecha de fin de membresía).
3. El sistema DEBE agregar los índices faltantes en una nueva migración
   `database/migrations/007_reportes_indices.sql`, sin modificar las migraciones 001 a 006 ni
   duplicar los índices que ya existen.
4. CUANDO se reconstruya la base de datos desde cero con las migraciones 001 a 007 y las semillas,
   el sistema DEBE quedar funcional y con todas las pruebas automáticas aprobadas.

---

### Historia de usuario 6 — Preparación para despliegue (Prioridad: P3)

Como desarrollador del sistema, quiero que la configuración de producción y los pasos de
compilación estén documentados para instalar GymAccess en otro equipo sin depender de valores de
desarrollo.

**Por qué esta prioridad**: cierra el ciclo de desarrollo, pero no cambia el comportamiento que ven
los usuarios.

**Prueba independiente**: siguiendo solo la documentación del repositorio, otra persona del equipo
configura las variables de entorno, compila el frontend, inicia el backend en modo producción y
entra al sistema.

**Criterios de aceptación (EARS)**:

1. El sistema DEBE documentar en `.env.example` todas las variables de entorno que usa el backend,
   sin valores sensibles y con una descripción de cada una.
2. SI falta una variable de entorno obligatoria al iniciar el backend, ENTONCES el sistema DEBE
   detener el arranque y mostrar un mensaje en español que indique qué variable falta, sin mostrar
   su valor.
3. Mientras el backend se ejecuta en modo producción, el sistema NO DEBE incluir detalles técnicos
   internos ni trazas de error en las respuestas.
4. El sistema DEBE ofrecer un comando para compilar el frontend para producción y otro para iniciar
   el backend en modo producción, ambos descritos en el `README.md`.

---

### Casos límite

- Un pago registrado el último día del periodo a las 23:59 cuenta en el periodo; uno del día
  siguiente a las 00:00 no cuenta. Los límites del día usan la zona horaria del gimnasio.
- Un pago anulado después de generar el reporte deja de contar en la siguiente consulta; las
  exportaciones ya descargadas no cambian.
- Un pago parcial (abono) cuenta como ingreso por su monto en la fecha en que se registró, no por el
  precio completo de la membresía.
- Un acceso rechazado por rostro no identificado no tiene cliente: aparece como "No identificado" y
  no aparece al filtrar por un cliente.
- Si hay varias franjas con el mismo número máximo de accesos, todas se destacan como hora pico.
- El periodo puede ser de un solo día (fecha inicial igual a la final).
- Una fecha final posterior a hoy se acepta; los días futuros simplemente no tienen registros.
- Una membresía que vence hoy aparece en las alertas con "Vence hoy"; al día siguiente ya está
  vencida y deja de aparecer.
- Un cliente con dos membresías activas por vencer aparece una sola vez, con la que vence antes.
- Un cliente sin teléfono registrado aparece en las alertas con el teléfono "Sin teléfono".
- Si la consulta de un reporte o de las alertas falla, se muestra un mensaje claro en español y
  ningún total a medias.
- Si la sesión del administrador expira mientras genera o exporta un reporte, el sistema pide
  iniciar sesión de nuevo y no descarga ningún archivo.

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: Solo el administrador DEBE poder consultar y exportar el reporte financiero y el
  reporte de accesos; el sistema DEBE validarlo en el servidor y ocultar el módulo de Reportes a los
  demás roles.
- **FR-002**: El reporte financiero DEBE calcular, para un periodo y un método de pago opcional, el
  total recaudado, el total y número de pagos por método de pago y por tipo de membresía, y el
  detalle de pagos, contando solo pagos no anulados.
- **FR-003**: El reporte de accesos DEBE calcular, para un periodo, un cliente opcional y un
  resultado opcional, los totales de autorizados y rechazados, los rechazos por motivo, los accesos
  por franja de una hora con la hora pico y el detalle de accesos.
- **FR-004**: Los reportes DEBEN validar que ambas fechas existan y sean válidas, que la inicial no
  sea posterior a la final y que el periodo no supere 366 días.
- **FR-005**: El detalle de cada reporte en pantalla DEBE paginarse (50 registros por página por
  defecto) y los totales DEBEN calcularse sobre todo el periodo, no solo sobre la página visible.
- **FR-006**: Cuando un reporte no tenga registros, el sistema DEBE mostrar totales en cero y la
  leyenda "No hay registros para este periodo".
- **FR-007**: El sistema DEBE exportar cada reporte a PDF y a CSV con el contenido descrito en la
  historia 4, sin almacenar archivos de forma permanente en el servidor. El PDF incluye la tabla de
  detalle hasta 5 000 registros y el CSV admite hasta 100 000 (criterios 12 y 13 de la historia 4).
- **FR-008**: El panel de alertas DEBE listar las membresías por vencer (de 0 a 5 días restantes,
  según la definición de este documento) a administradores y recepcionistas, y rechazar a los demás
  roles.
- **FR-009**: La sección de membresías de la ficha del cliente DEBE destacar visualmente las
  membresías por vencer con color de alerta y un texto, de modo que el aviso no dependa solo del
  color. (No existe una lista global de membresías; la ruta `/memberships` del frontend es el
  catálogo de tipos de membresía.)
- **FR-010**: El sistema DEBE registrar en la auditoría cada generación del reporte financiero y
  cada exportación de cualquier reporte, con usuario, fecha y hora, tipo de reporte, formato cuando
  aplique y periodo.
- **FR-011**: Las respuestas y exportaciones de reportes y alertas NO DEBEN contener contraseñas,
  tokens, secretos, descriptores faciales, imágenes ni valores de similitud.
- **FR-012**: El procesamiento completo de un intento de acceso facial en el servidor (comparación
  del rostro, validación de la membresía y registro del acceso) DEBE tardar menos de 200 ms con el
  volumen de referencia. La captura del rostro y el cálculo del descriptor en el navegador, así como
  el tiempo de red, quedan fuera de esta medición.
- **FR-013**: La migración `007_reportes_indices.sql` DEBE agregar solo los índices que falten para
  las consultas de reportes, alertas y validación de acceso, sin modificar las migraciones 001 a
  006.
- **FR-014**: El repositorio DEBE documentar las variables de entorno de producción en
  `.env.example` y los comandos de compilación e inicio en el `README.md`, y el backend DEBE
  detener su arranque si falta una variable obligatoria.
- **FR-015**: Todos los mensajes, encabezados de reportes y columnas de exportación DEBEN estar en
  español, y los errores NO DEBEN revelar información técnica interna.
- **FR-016**: El indicador y la lista "por vencer" del dashboard del Sprint 3 DEBEN usar la misma
  definición de membresía por vencer de este documento (de 0 a 5 días restantes) en lugar de 0 a 6
  días; el resto de las reglas del dashboard no cambia y sus pruebas DEBEN actualizarse.

### Entidades clave

- **Reporte financiero** (calculado, no se almacena): periodo, filtro de método de pago, total
  recaudado, desglose por método de pago, desglose por tipo de membresía y detalle de pagos. Se
  obtiene de pagos, membresías, tipos de membresía y clientes.
- **Reporte de accesos** (calculado, no se almacena): periodo, filtros de cliente y resultado,
  totales por resultado, rechazos por motivo, conteo por franja horaria, hora pico y detalle. Se
  obtiene de accesos y clientes.
- **Alerta de vencimiento** (calculada, no se almacena): cliente, teléfono, tipo de membresía, fecha
  de fin y días restantes. Se obtiene de membresías, tipos de membresía y clientes.
- **Registro de auditoría** (existente): se agrega un registro por cada generación del reporte
  financiero y por cada exportación.
- **Índices de base de datos** (migración 007): índices faltantes sobre las columnas de filtro de
  pagos, accesos y membresías.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: El administrador obtiene el reporte financiero del mes actual en menos de 2 segundos
  desde que pulsa "Generar", con el volumen de referencia.
- **SC-002**: El total del reporte financiero coincide al centavo con la suma manual de los pagos no
  anulados del periodo en el 100 % de las pruebas.
- **SC-003**: El administrador descarga el PDF o el CSV de un reporte en menos de 5 segundos; los
  totales del PDF y el número de filas del CSV coinciden con los de la pantalla en el 100 % de las
  pruebas.
- **SC-004**: El 100 % de las solicitudes de reportes y exportaciones hechas por roles distintos de
  administrador son rechazadas, y el 100 % de las solicitudes de alertas hechas por entrenador o
  cliente son rechazadas.
- **SC-005**: El panel de alertas muestra el 100 % de las membresías por vencer y ninguna fuera de
  la ventana de 0 a 5 días, en un conjunto de prueba que cubra hoy, 5, 6 días, renovadas,
  suspendidas y canceladas.
- **SC-006**: El 95 % de los intentos de acceso facial se procesan por completo en el servidor
  (identificación, validación y registro) en menos de 200 ms, con el volumen de referencia.
- **SC-007**: Un recepcionista identifica en menos de 10 segundos, al abrir la página principal,
  qué clientes deben renovar esta semana.
- **SC-008**: Una persona del equipo instala y arranca el sistema en modo producción siguiendo solo
  la documentación, sin pedir ayuda.

## Supuestos

- **Volumen de referencia** para las métricas de rendimiento: 1 000 clientes, todos con rostro
  registrado y activo, 3 000 membresías,
  10 000 pagos y 100 000 accesos, en el equipo local de desarrollo (MySQL local).
- La ventana de "por vencer" (0 a 5 días) es única en todo el sistema: panel de alertas, resaltado
  de la sección de membresías de la ficha del cliente y dashboard del Sprint 3, que hoy usa de 0 a 6 días (FR-003 y FR-004 de
  `specs/003-dashboard-administrativo/spec.md`) y se ajusta en esta feature (FR-016).
- Las horas pico se agrupan por franjas de una hora exacta (decidido en la sesión de
  clarificación del 2026-11-27); la agrupación por turnos (mañana, tarde, noche) queda fuera.
- Si el PDF se genera en el navegador o en el servidor es una decisión técnica que se tomará en
  `/speckit-plan`; cualquiera de las dos cumple esta especificación siempre que no queden archivos
  guardados en el servidor.
- "Excel" se cubre con el formato CSV; no se genera el formato nativo de Excel.
- El reporte de accesos es exclusivo del administrador. El recepcionista y el entrenador conservan
  la consulta de accesos existente (Sprint 2), que no cambia.
- El panel de alertas aparece en la página principal de administradores y recepcionistas; el
  dashboard del Sprint 3 sigue siendo exclusivo del administrador.
- La renovación desde una alerta usa el flujo de renovación existente; esta feature no cambia sus
  reglas.
- La consulta del reporte de accesos no se audita; sí se auditan el reporte financiero (información
  sensible) y todas las exportaciones.
- El reporte de clientes morosos o con adeudo que menciona el contexto del sprint no forma parte de
  esta feature: la consulta de adeudos ya existe (Sprint 2) y no hay historia de usuario para un
  reporte nuevo.
- Quedan fuera de alcance: envío de correos, SMS o WhatsApp; pasarelas de pago en línea; aplicación
  móvil; gráficas nuevas; reportes programados o enviados automáticamente; y la elección de
  servicio de hosting.
- Toda dependencia nueva para generar PDF DEBE justificarse en el `plan.md` (principio I de la
  constitución).

## Justificación de alcance

- Los reportes forman parte del MVP definido en la constitución (principio VIII) y en el contexto
  maestro (sección 7.9 y US-G17). Esta feature los completa con filtros, desgloses y exportación.
- Las alertas de vencimiento amplían la consulta de membresías existente (sección 7.4) sin nuevas
  reglas de acceso ni envíos externos.
- Los índices y la preparación para despliegue no agregan funciones nuevas; atienden la decisión
  pendiente "Método de despliegue del sistema" y el principio IV (cambios de base de datos mediante
  migraciones nuevas).
- El formato de los reportes y de su exportación (decisiones pendientes de la constitución y de la
  sección 18 del contexto maestro) se fija en esta feature y DEBE quedar documentado en `docs/` al
  cerrar el sprint.
