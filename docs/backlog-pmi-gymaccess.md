# GymAccess: backlog con estructura PMI para Jira (versión 2)

- **Proyecto:** GymAccess, Sistema de Control de Acceso y Gestión de Membresías (Gimnasio Vida Fitness)
- **Jira:** sitio huauchinango-team-r6725qzq.atlassian.net, espacio Scrum **GymAccess (clave GYM)**
- **Repositorio:** https://github.com/ItzeLaz/gymacces
- **Periodo:** 1 de septiembre al 30 de noviembre de 2026
- **Fase actual:** Monitoreo y control, en paralelo con lo que queda de Ejecución.
- **Ya existe en Jira:** la épica GYM-1 "004 Reservas de clases" con 14 historias (GYM-2 a GYM-15) y el sprint "QA Pre - Reservas de clases" (2 al 9 nov). **No se deben duplicar.**

## 1. Avance real

| Indicador | Valor | Cómo se calcula |
|---|---|---|
| Funcionalidades terminadas | 14 de 15 (93 %) | Historias de PMI 3 en Listo o validado |
| Avance de Ejecución por horas | 77 % | 37 h hechas de 48 h estimadas |
| Avance total del proyecto por horas | 73 % | 65 h registradas de 89 h estimadas |
| Costo real a la fecha | $9,750 MXN | 65 h × $150 por hora |
| Costo estimado al cierre | $13,350 MXN | 89 h × $150 por hora |
| Presupuesto de horas aprobado | 60 h ($9,000) | 35 h de prompting + 25 h de depuración |
| Desviación | +29 h (+$4,350) | Privacidad, despliegue, cierre y el rediseño 2.0 no estaban presupuestados |

Falta 1 funcionalidad: los criterios EARS de membresías.

Horas y costo al 4 dic 2026, según Jira:

| Épica | Registradas | Estimadas | Costo real | Costo estimado |
|---|---|---|---|---|
| PMI 1 - Inicio | 7 h | 7 h | $1,050 | $1,050 |
| PMI 2 - Planificación | 15 h | 15 h | $2,250 | $2,250 |
| PMI 3 - Ejecución | 37 h | 48 h | $5,550 | $7,200 |
| PMI 4 - Monitoreo y control | 6 h | 14 h | $900 | $2,100 |
| PMI 5 - Cierre | 0 h | 5 h | $0 | $750 |
| **Total** | **65 h** | **89 h** | **$9,750** | **$13,350** |

Las 8 h de la 3.10 (reservas de clases) se cuentan aunque no estén cargadas en Jira: sus historias GYM-2 a GYM-15 no tienen horas. Todo lo demás coincide con la estimación y el tiempo registrado de cada historia en Jira.

## 2. Reglas para la IA

- Tarifa: $150 MXN por hora.
- Cada historia lleva **estimación original** y **tiempo registrado** (worklog). En las historias Por hacer solo va la estimación.
- **Estados:** Por hacer, En curso, Listo y validado (el estado final en Jira).
- Las fechas marcadas con (est.) son estimadas: se corrigen antes de subir.
- La historia 3.10 no se desglosa ni se crea: su detalle está en GYM-1.

## 3. Épicas (una por fase del PMI)

| Épica | Nombre en Jira | Inicio | Fin | Estado |
|---|---|---|---|---|
| PMI 1 | PMI 1 - Inicio | 1 sep | 14 sep | Listo |
| PMI 2 | PMI 2 - Planificación | 7 sep (est.) | 21 sep (est.) | Listo |
| PMI 3 | PMI 3 - Ejecución | 22 sep (est.) | 28 nov | En curso |
| PMI 4 | PMI 4 - Monitoreo y control | 22 sep (est.) | 28 nov | En curso |
| PMI 5 | PMI 5 - Cierre | 24 nov | 30 nov | Por hacer |

## 4. Sprints

Los sprints se crean a mano en Jira, como los espacios: el MCP puede no tener permiso para crearlos.

| Sprint | Fechas | Historias |
|---|---|---|
| Sprint 0 - Inicio y planificación | 1 sep a 21 sep (est.) | 1.1 a 1.3 y 2.1 a 2.8 |
| Sprint 1 - Usuarios y clientes (001) | 22 sep a 28 sep (est.) | 3.1 y 3.2 |
| Sprint 2 - Membresías, pagos y acceso (002) | 29 sep a 5 oct (est.) | 3.3 a 3.6 |
| Sprint 3 - Dashboard y entrenadores (003) | 6 oct a 11 oct (est.) | 3.7 y 3.8 |
| Sprint 4 - Rediseños y reservas (004) | 12 oct a 19 oct | 3.9, 3.10, 3.14 y 4.1 |
| QA Pre - Reservas de clases | 2 nov a 9 nov | 4.2 (ya existe, con GYM-2 a GYM-15) |
| Sprint 5 - Control y privacidad | 10 nov a 23 nov | 3.11, 3.12, 4.3 a 4.7 |
| Sprint 6 - Despliegue y cierre | 24 nov a 30 nov | 3.13, 3.15 y 5.1 a 5.4 |

## 5. Historias de usuario

Formato: **Como** [rol], **quiero** [qué], **para** [para qué]. Cada historia lleva su criterio de aceptación, su estado, la estimación y el tiempo registrado (Est. / Reg.), y su fecha.

### PMI 1 - Inicio (Listo) · 7 h

**1.1 Acta de constitución**
Como dueño del gimnasio, quiero un acta de constitución con objetivos, alcance del MVP y responsables, para autorizar formalmente el proyecto.
- Criterio: el acta define tres objetivos: cero accesos con membresía vencida, verificación en menos de 3 s y sincronización del 100 % de pagos y altas.
- Listo · Est. 3 h / Reg. 3 h · 14 sep

**1.2 Registro de interesados**
Como director del proyecto, quiero un registro de interesados con su influencia, interés y estrategia, para saber cómo comunicarme con cada uno.
- Criterio: hay 7 interesados con matriz de poder e interés.
- Listo · Est. 2 h / Reg. 2 h · 14 sep

**1.3 Concepción arquitectónica**
Como equipo de desarrollo, quiero definir el stack y la arquitectura por capas, para construir todos los módulos sobre una base común.
- Criterio: el stack está documentado (Node.js con Express 5, MySQL 8, React 19 con Vite) y la arquitectura sigue las capas ruta → validador → controlador → servicio → modelo.
- Listo · Est. 2 h / Reg. 2 h · 14 sep

### PMI 2 - Planificación (Listo) · 15 h

Aquí va todo lo que se instaló y configuró antes de programar.

**2.1 Entorno de desarrollo**
Como equipo de desarrollo, quiero instalar y configurar Node.js 24, MySQL 8 en el puerto 3306, VS Code, Git y GitHub CLI, para que todos trabajen con las mismas herramientas.
- Criterio: node -v, mysql y gh auth status responden sin error; MySQL arranca como servicio.
- Listo · Est. 4 h / Reg. 4 h · 15 sep (est.)

**2.2 Herramientas de IA**
Como equipo de desarrollo, quiero instalar Claude Code, uv y GitHub Spec Kit, para desarrollar con especificaciones (SDD).
- Criterio: el proyecto se inicializa con specify init --integration claude y los comandos /speckit-* funcionan.
- Listo · Est. 2 h / Reg. 2 h · 15 sep (est.)

**2.3 Repositorio y estructura**
Como equipo de desarrollo, quiero un repositorio en GitHub con las carpetas backend, frontend y database, para versionar el trabajo de todos.
- Criterio: el repositorio ItzeLaz/gymacces existe con esa estructura y .env fuera del control de versiones.
- Listo · Est. 1 h / Reg. 1 h · 16 sep (est.)

**2.4 Base de datos**
Como Product Architect, quiero el modelo de datos en MySQL con utf8mb4 y migraciones versionadas, para guardar clientes, membresías, pagos y accesos sin perder acentos.
- Criterio: las migraciones crean las tablas y check-encoding.js no reporta errores.
- Listo · Est. 3 h / Reg. 3 h · 17 sep (est.)

**2.5 Constitución de Spec Kit**
Como equipo de desarrollo, quiero una constitución con los principios del proyecto, para que la IA respete las mismas reglas en cada sprint.
- Criterio: existe .specify/memory/constitution.md.
- Listo · Est. 1 h / Reg. 1 h · 18 sep (est.)

**2.6 Alcance y backlog en Jira**
Como director del proyecto, quiero el alcance definido y el backlog en Jira conectado con Claude Code mediante el MCP de Atlassian, para que el avance se actualice desde el chat.
- Criterio: el MCP de Atlassian aparece como connected y el espacio GYM tiene sus épicas e historias.
- Listo · Est. 2 h / Reg. 2 h · 19 sep (est.)

**2.7 Presupuesto**
Como dueño del gimnasio, quiero un presupuesto con horas a $150 por hora, la IA y una reserva, para conocer el costo del proyecto.
- Criterio: el subtotal es de $10,080, con una reserva de $1,512 y un total de $11,592.
- Listo · Est. 1 h / Reg. 1 h · 20 sep (est.)

**2.8 Matriz de riesgos**
Como director del proyecto, quiero una matriz de riesgos con su respuesta, para anticipar fallas.
- Criterio: la matriz tiene 7 riesgos, entre ellos prompts ambiguos, crecimiento del alcance y horas de depuración no previstas.
- Listo · Est. 1 h / Reg. 1 h · 21 sep (est.)

### PMI 3 - Ejecución (En curso) · 37 h registradas de 48 h

**3.1 Inicio de sesión y roles** (Sprint 1)
Como administrador, quiero que cada usuario inicie sesión con su rol (administrador, recepción o entrenador), para que solo vea los módulos que le corresponden.
- Criterio: las contraseñas se guardan con bcrypt y cada rol solo accede a sus rutas.
- Listo · Est. 4 h / Reg. 4 h · 28 sep (est.)

**3.2 Gestión de clientes** (Sprint 1)
Como recepcionista, quiero dar de alta, editar y buscar clientes con su fotografía de rostro, para tener un registro central de socios.
- Criterio: el cliente se guarda con sus datos y su información facial, y los acentos se conservan.
- Listo · Est. 3 h / Reg. 3 h · 28 sep (est.)

**3.3 Membresías y vigencia** (Sprint 2)
Como recepcionista, quiero asignar membresías con fecha de inicio y de vencimiento, para saber qué clientes están al corriente.
- Criterio: la membresía vencida se marca como no vigente.
- Listo · Est. 2 h / Reg. 2 h · 5 oct (est.)

**3.4 Registro de pagos** (Sprint 2)
Como recepcionista, quiero registrar pagos en efectivo, con tarjeta o por transferencia, para llevar los adeudos al día.
- Criterio: el monto debe ser mayor que cero y no superar el saldo pendiente.
- Listo · Est. 3 h / Reg. 3 h · 5 oct (est.)

**3.5 Anulación de pagos** (Sprint 2)
Como administrador, quiero anular un pago indicando el motivo, para corregir errores sin perder el historial.
- Criterio: solo el administrador puede anular, y el motivo es obligatorio.
- Listo · Est. 1 h / Reg. 1 h · 5 oct (est.)

**3.6 Acceso por reconocimiento facial** (Sprint 2)
Como cliente, quiero entrar al gimnasio identificándome con mi rostro, para no depender de credenciales.
- Criterio: con la membresía vigente, el acceso se autoriza en menos de 3 s; si está vencida, se niega.
- Listo · Est. 4 h / Reg. 4 h · 5 oct (est.)

**3.7 Dashboard administrativo** (Sprint 3)
Como administrador, quiero un dashboard con las métricas del gimnasio, para tomar decisiones con datos.
- Criterio: /dashboard muestra las métricas al administrador. PR #1 fusionado a main.
- Listo · Est. 2 h / Reg. 2 h · 11 oct (est.)

**3.8 Entrenadores y rutinas** (Sprint 3)
Como entrenador, quiero registrar rutinas de entrenamiento, para dar seguimiento a los clientes.
- Criterio: el módulo /training está disponible para el entrenador.
- Listo · Est. 2 h / Reg. 2 h · 11 oct (est.)

**3.9 Rediseño de interfaz** (Sprint 4)
Como usuario del sistema, quiero una interfaz oscura y consistente con un menú flotante, para navegar entre módulos con facilidad.
- Criterio: tema "Dark Fitness Luxury" con acento #f05a24 (commit 865d359 y rama rediseno-v2 fusionada). Desde el 2 dic 2026 el acento es rojo #dc2626 (cambio CC-02, rama paleta-rojo-negro).
- Listo · Est. 3 h / Reg. 3 h · 15 oct (est.)

**3.10 Reservas de clases grupales** (Sprint 4) — NO crear: ya existe como GYM-1
Como cliente, quiero reservar clases grupales con cupo máximo, para asegurar mi lugar.
- Criterio: 108 de 108 tareas y 246 + 75 pruebas en verde. El detalle está en GYM-1 (GYM-2 a GYM-15).
- Listo · Est. 8 h / Reg. 8 h · 19 oct

**3.11 Membresías con criterios EARS** (Sprint 5)
Como recepcionista, quiero que las reglas de membresías tengan criterios EARS medibles, para poder verificarlas con pruebas.
- Criterio: cada requisito de membresías está escrito como "CUANDO..., el sistema DEBE...".
- Por hacer · Est. 2 h / Reg. 0 h · 23 nov

**3.12 Aviso de privacidad y consentimiento** (Sprint 5)
Como cliente, quiero leer el aviso de privacidad y aceptar expresamente el uso de mis datos y de mi rostro antes de que me registren, para saber cómo se protege mi información.
- Criterio: el registro no se guarda si la casilla de aceptación no está marcada; la casilla aparece desmarcada; se guardan la fecha, la versión del aviso y quién capturó; el rostro tiene su propia aceptación por ser un dato sensible.
- validado · Est. 4 h / Reg. 0 h · 23 nov

**3.13 Despliegue en un servidor** (Sprint 6)
Como dueño del gimnasio, quiero el sistema publicado en un servidor (gratuito o de paga), para usarlo fuera de la computadora de desarrollo.
- Criterio: URL pública con el frontend, la API y la base de datos funcionando.
- validado · Est. 5 h / Reg. 0 h · 28 nov

**3.14 Reportes, alertas y exportación** (Sprint 4) — en Jira: GYM-55
Como administrador, quiero reportes financieros y de accesos, alertas de vencimiento de membresías y exportación a PDF y CSV, para dar seguimiento al gimnasio y compartir la información.
- Criterio: reportes financieros y de accesos, alertas de vencimiento y exportación a PDF y CSV (spec 005). Fusionado en main con el PR #3.
- validado · Est. — / Reg. — (horas no registradas en su momento) · 28 nov

**3.15 Rediseño GymAccess 2.0** (Sprint 6; cambio CC-03)
Como usuario del sistema, quiero una interfaz con la marca GymAccess, un menú lateral agrupado por secciones y pantallas que se adapten a computadora, tableta y celular, para encontrar cada módulo rápido y trabajar cómodo desde cualquier dispositivo.
- Criterio: rediseño visual en 7 fases sin cambiar el backend, los permisos ni la lógica; 180 pruebas en verde (antes 134) y build sin errores; 4 roles revisados a 1440, 1024, 768 y 375 px; navegación con teclado con el foco visible; documentado en `docs/diseno.md` ("Rediseño 3: GymAccess 2.0"). Rama `feature/gymaccess-redesign`, fusionada a `main` con el PR #11. En Jira: GYM-56.
- Listo · Est. 5 h / Reg. 5 h · 4 dic 2026

### PMI 4 - Monitoreo y control (En curso) · 6 h registradas de 14 h

Esta fase vigila a las demás: calidad, riesgos, cambios, horas y costo.

**4.1 Control de calidad del MVP**
Como docente, quiero una bitácora que relacione cada requisito del MVP con su prueba y su evidencia, para validar la demostración.
- Criterio: MVP-01 a MVP-05 aprobados; las pruebas automáticas de backend y frontend pasan.
- Listo · Est. 2 h / Reg. 2 h · 19 oct

**4.2 QA Pre de reservas de clases**
Como agile enabler (QA), quiero validar las 14 historias de la feature 004 en un sprint de QA, para detectar fallas antes del cierre.
- Criterio: sprint "QA Pre - Reservas de clases" con las 14 historias validadas.
- Listo · Est. 2 h / Reg. 2 h · 9 nov

**4.3 Verificación de requisitos de la fase 2**
Como docente, quiero la bitácora de requisitos de la fase 2 con su evidencia, para evaluar el avance.
- Criterio: tabla de requisitos RF-01 en adelante con su estado y su historia de Jira.
- En curso · Est. 2 h / Reg. 1 h · 20 nov

**4.4 Control de riesgos e incidencias**
Como director del proyecto, quiero dar seguimiento a los 7 riesgos y registrar los hallazgos pendientes, para decidir cuáles se corrigen.
- Criterio: hay un estado actual por riesgo; se registran los 4 hallazgos menores de /speckit-analyze y las 3 vulnerabilidades de npm audit.
- En curso · Est. 2 h / Reg. 1 h · 23 nov

**4.5 Control de horas y costo**
Como director del proyecto, quiero comparar las horas reales con las presupuestadas, para controlar las desviaciones.
- Criterio: Jira muestra la estimación y el tiempo registrado por historia; la desviación queda explicada.
- En curso · Est. 2 h / Reg. 0 h · 23 nov

**4.6 Seguimiento en Jira**
Como director del proyecto, quiero que Jira refleje el avance real con el cronograma, los sprints y las horas, para que cualquiera vea el estado del proyecto.
- Criterio: el cronograma muestra las 5 épicas con sus fechas y cada historia tiene su estado real.
- En curso · Est. 2 h / Reg. 0 h · 23 nov

**4.7 Sitio de Notion personalizado**
Como docente, quiero el sitio de Notion del proyecto con logotipo, portada y colores de GymAccess, para identificarlo.
- Criterio: el sitio tiene ícono, portada y colores rojo y negro, sin emojis en el contenido (cambio CC-01 del 2 dic 2026; antes negro y naranja #f05a24).
- Listo (2 dic 2026) · Est. 2 h / Reg. 0 h · 23 nov

### PMI 5 - Cierre (Por hacer) · 0 h registradas de 5 h

**5.1 Integración de ramas**
Como equipo de desarrollo, quiero fusionar la rama 004-reservas-clases a main con un pull request, para dejar una sola versión final.
- Criterio: PR fusionado con "Create a merge commit" y ramas viejas depuradas.
- Por hacer · Est. 1 h / Reg. 0 h · 25 nov

**5.2 Deuda técnica**
Como equipo de desarrollo, quiero una lista de la deuda técnica, para que el siguiente equipo sepa qué falta.
- Criterio: lista con prioridad para cada pendiente.
- Por hacer · Est. 1 h / Reg. 0 h · 30 nov

**5.3 Lecciones aprendidas**
Como director del proyecto, quiero documentar las lecciones aprendidas sobre Spec Kit, la IA y el trabajo en equipo, para aplicarlas en otros proyectos.
- Criterio: documento con qué funcionó, qué no y qué cambiaríamos.
- Por hacer · Est. 1 h / Reg. 0 h · 30 nov

**5.4 Entrega final y acta de cierre**
Como docente, quiero la demostración final y el acta de cierre, para aprobar formalmente el proyecto.
- Criterio: demostración funcional y reporte integral entregados.
- Por hacer · Est. 2 h / Reg. 0 h · 30 nov
