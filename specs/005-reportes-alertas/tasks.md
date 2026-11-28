---

description: "Lista de tareas de la feature 005: reportes, alertas de vencimiento y optimización para despliegue"
---

# Tareas: Reportes, alertas de vencimiento y optimización para despliegue

**Entrada**: documentos de diseño en `specs/005-reportes-alertas/`

**Prerrequisitos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md),
[quickstart.md](./quickstart.md)

**Pruebas**: se incluyen porque la constitución (principio II) exige una prueba automática por cada
regla de negocio del backend y `npm test` en verde antes de cada commit de implementación.
- Hay una tarea de prueba por cada criterio EARS del spec (principio VI), escrita **antes** de su
  implementación y comprobada en rojo.
- Backend con `node:test` + `supertest`; frontend con Vitest + Testing Library.
- Los nombres de las pruebas y los mensajes de aserción van en español.

**Organización**: las tareas se agrupan por historia de usuario, en el orden de prioridad del spec:

1. US1 (P1): reporte financiero.
2. US2 (P1): reporte de accesos.
3. US3 (P1): alertas de vencimiento.
4. US4 (P2): exportación a PDF y CSV.
5. US5 (P2): rendimiento del acceso facial e índices.
6. US6 (P3): preparación para despliegue.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin dependencias pendientes).
- **[US1]…[US6]**: historia de usuario de `spec.md`.
- **US1-5** = historia 1, criterio de aceptación 5 del spec.
- Cada tarea indica:
  - El archivo que toca.
  - **Atiende**: la historia o el criterio, el requisito (FR-xxx) o la decisión de research (R-xx).
  - **Verificación**: cómo se comprueba (prueba, comando o revisión).

## Convenciones obligatorias para todas las tareas

- **Código del backend** (las mismas convenciones de las features 001 a 004):
  - ES Modules con extensión `.js`, sin CommonJS.
  - SQL solo en `backend/src/models/`, con `execute(sql, params)` y consultas parametrizadas.
  - Reglas de negocio y cálculos (totales, franjas, hora pico, "por vencer") en
    `backend/src/services/`; controladores delgados.
  - Respuestas con `sendData` y `sendList` de `utils/response.js` y errores con `utils/AppError.js`
    (`validationError`, `forbidden`, `notFound`, `businessRule`).
- **Idioma**: identificadores, rutas y archivos en inglés; textos, comentarios y pruebas en español
  (`AGENTS.md`).
- **Tiempo**: "hoy" se obtiene solo con `today()` de `backend/src/utils/dates.js` (`APP_TIMEZONE`).
  **Ninguna consulta nueva usa `NOW()` ni `CURDATE()`.** Los periodos se filtran como
  `columna >= 'desde 00:00:00' AND columna < DATE_ADD('hasta', INTERVAL 1 DAY)` (research R-07).
- **Mensajes**: se copian textualmente de [contracts/api.md](./contracts/api.md) y del spec. Las
  pruebas comparan el texto exacto.
- **Datos sensibles**: ninguna consulta de reportes ni de alertas selecciona `accesos.similitud`,
  columnas de `rostros`, `usuarios.password` ni tokens (FR-011).
- **Dependencias**: solo se agregan `jspdf@4.2.1` y `jspdf-autotable@5.0.9` en `frontend/`
  (research R-05). Ninguna en `backend/` ni en `database/`.
- **Antes de cada commit de implementación**: `cd backend && npm test` en verde; si se tocó
  `frontend/`, también `cd frontend && npm test` (principio II).

---

## Fase 1: Configuración inicial

**Propósito**: confirmar la línea base e instalar las dependencias justificadas.

- [ ] T001 Confirmar que la rama es `005-reportes-alertas`, que `git status` está limpio y que `npm test` pasa en `backend/` y en `frontend/` antes de tocar código (línea base). Anotar el número de pruebas de cada carpeta. **Atiende**: principio II. **Verificación**: `git branch --show-current`, `git status` y `npm test` en ambas carpetas sin fallos.
- [ ] T002 Instalar en `frontend/` las dependencias exactas `jspdf@4.2.1` y `jspdf-autotable@5.0.9` con `npm install --save-exact`, de modo que queden en `frontend/package.json` (`dependencies`) y en `frontend/package-lock.json`. Si npm pide aprobar scripts de instalación, no aprobarlos: ninguna de las dos los necesita. **Atiende**: R-04, R-05, principio I. **Verificación**: `npm ls jspdf jspdf-autotable` en `frontend/` muestra las dos versiones y `npm test` sigue en verde.

---

## Fase 2: Fundamentos (prerrequisitos que bloquean todo)

**Propósito**: migración 007, catálogo de auditoría, definición única de "por vencer", validador del
periodo y routers vacíos.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta terminar esta fase.

- [ ] T003 Agregar a `backend/tests/database.test.js` la prueba `la_migracion_007_crea_los_indices_de_reportes_y_alertas`. Debe consultar `information_schema.STATISTICS` de la base de pruebas y comprobar:
  - Que existen `membresias.idx_membresias_estado_fin` con las columnas `estado, fecha_fin` en ese orden, y `rostros.idx_rostros_estado` con la columna `estado`.
  - Que `schema_migrations` contiene `007_reportes_indices.sql`.

  **Atiende**: US5-2, US5-3, FR-013, R-03. **Verificación**: `npm test` en rojo hasta T004.
- [ ] T004 Crear `database/migrations/007_reportes_indices.sql` con un comentario inicial en español (estilo de `005_indices_dashboard.sql`) y exactamente estas dos sentencias, sin `IF NOT EXISTS`:
  - `ALTER TABLE membresias ADD KEY idx_membresias_estado_fin (estado, fecha_fin);`
  - `ALTER TABLE rostros ADD KEY idx_rostros_estado (estado);`

  No modificar las migraciones 001 a 006. **Atiende**: US5-3, FR-013, R-03, principio IV. **Verificación**: T003 en verde; `git diff --stat main -- database/migrations` solo muestra el archivo 007.
- [ ] T005 [P] Agregar a `AUDIT_ACTIONS` de `backend/src/services/audit.service.js` las constantes `REPORT_FINANCIAL_VIEW: 'reporte.financiero.consultar'` y `REPORT_EXPORT: 'reporte.exportar'`, y actualizar el comentario del catálogo para mencionar la feature 005. **Atiende**: FR-010, data-model 1. **Verificación**: `npm test` en verde (las pruebas de auditoría existentes no cambian).
- [ ] T006 [P] Crear `backend/src/utils/expiring.js`. Exporta:
  - `EXPIRING_WINDOW_DAYS = 5`.
  - `expiringLimit(hoy)`, que devuelve `addDays(hoy, EXPIRING_WINDOW_DAYS)`.
  - `daysLeft(hoy, fechaFin)`, que devuelve `daysBetween(hoy, fechaFin)`.

  Usa las funciones de `utils/dates.js`. Agregar a `backend/tests/utils.unit.test.js` las pruebas:
  - `la_ventana_por_vencer_es_de_5_dias`.
  - `dias_restantes_es_0_cuando_vence_hoy_y_5_en_el_limite`.

  **Atiende**: FR-008, FR-016, R-08. **Verificación**: pruebas unitarias en verde.
- [ ] T007 Mover sin cambios la condición `EXPIRING_WHERE` de `backend/src/models/dashboard.model.js` a `backend/src/models/membership.model.js` (exportada), y hacer que `membershipCounts` y `expiringSoon` de `dashboard.model.js` la importen. Es un traslado sin cambio de comportamiento: la condición sigue siendo `m.estado = 'activa' AND m.fecha_inicio <= ? AND m.fecha_fin BETWEEN ? AND ? AND NOT EXISTS (SELECT 1 FROM membresias n WHERE n.id_cliente = m.id_cliente AND n.estado <> 'cancelada' AND n.fecha_inicio > m.fecha_fin)`. El filtro de cliente activo se agrega en T045, después de sus pruebas (T039 y T044), y la ventana de 5 días en T048. **Atiende**: R-08, FR-016. **Verificación**: `npm test` en verde, sin cambiar ninguna prueba existente del dashboard.
- [ ] T008 [P] Crear `backend/src/validators/reports.validator.js` siguiendo `validators/common.js`. Exporta:
  - `reportPeriodQuery()`:
    - `desde` obligatoria; si falta, "La fecha inicial es obligatoria."; si no es válida, "La fecha inicial debe ser una fecha válida con formato AAAA-MM-DD.".
    - `hasta` igual, con "La fecha final es obligatoria." y "La fecha final debe ser una fecha válida con formato AAAA-MM-DD.".
    - Validación cruzada: `desde > hasta` → "La fecha inicial no puede ser posterior a la fecha final."; `daysBetween(desde, hasta) > 366` → "El periodo no puede ser mayor a un año.".
  - `formatQuery()`: `formato` en `['pdf', 'csv']`, con el mensaje `El formato debe ser "pdf" o "csv".`.
  - `paymentMethodQuery()`: `metodo_pago` opcional en `['efectivo', 'tarjeta', 'transferencia']`, con "El método de pago no es válido.".
  - `accessFiltersQuery()`: `id_cliente` opcional entero ≥ 1 ("El cliente no es válido.") y `resultado` opcional en `['autorizado', 'rechazado']` (mensaje `El resultado debe ser "autorizado" o "rechazado".`).
  - `reportPagination()`: reutiliza `paginationQuery()`.

  No modificar `dateRangeQuery()` de `common.js`. **Atiende**: FR-004, R-06. **Verificación**: lo comprueban T011, T012 y T013 cuando pasen a verde.
- [ ] T009 Crear `backend/src/routes/reports.routes.js` con `reportsRouter` (Router de Express) y `reportsRouter.use(authenticate, authorize(ROLES.ADMIN))`, todavía sin rutas, y montarlo en `backend/src/routes/index.js` con `apiRouter.use('/reports', reportsRouter)`. Crear `backend/src/controllers/reports.controller.js` y `backend/src/services/reports.service.js` vacíos, con un comentario de propósito en español. **Atiende**: FR-001, R-06. **Verificación**: `npm test` en verde; `GET /api/reports/financial` responde 404 (ruta aún no definida).
- [ ] T010 [P] Mover el mapa de etiquetas de motivos de rechazo de `frontend/src/pages/Accesses.jsx` a `frontend/src/utils/accessReasons.js` (exportado como `ACCESS_REASON_LABELS`) y hacer que `Accesses.jsx` lo importe, sin cambiar los textos. **Atiende**: data-model 3.4. **Verificación**: `cd frontend && npm test` en verde.

**Punto de control**: la base tiene la migración 007, existe la definición única de "por vencer" y
el router `/reports` está montado solo para el administrador.

---

## Fase 3: Historia de usuario 1 — Reporte financiero de ingresos (Prioridad: P1) 🎯 MVP

**Objetivo**: el administrador consulta los ingresos de un periodo, con totales, desglose por método
de pago y por tipo de membresía, y detalle paginado.

**Prueba independiente**: con pagos de los tres métodos y dos tipos (uno anulado), el administrador
genera el reporte del mes y los totales coinciden con la suma de los pagos no anulados. Un
recepcionista recibe 403.

### Pruebas de la historia 1 (escribir primero y comprobar que fallan) ⚠️

Todas en el archivo nuevo `backend/tests/reports-financial.test.js`, con `resetTestDatabase`,
`createUser`, `createClient`, `createMembershipType`, `createMembership` y `createPayment`.

- [ ] T011 [US1] Prueba `rechaza_periodo_incompleto_invertido_o_mayor_a_un_anio`:
  - Sin `desde` → 400 con `details` de `desde` "La fecha inicial es obligatoria.".
  - `desde=2026-11-10&hasta=2026-11-01` → 400 "La fecha inicial no puede ser posterior a la fecha final.".
  - `desde=2025-11-01&hasta=2026-11-03` → 400 "El periodo no puede ser mayor a un año.".
  - Un periodo de un solo día (`desde = hasta`) → 200.

  **Atiende**: US1-9, US1-10, FR-004. **Verificación**: `npm test` en rojo.
- [ ] T012 [US1] Prueba `calcula_total_y_desgloses_solo_con_pagos_no_anulados`. Con pagos de 300.00 (efectivo, Mensual), 450.50 (tarjeta, Mensual), 200.00 (transferencia, Semanal) y uno anulado de 999.00 en el periodo:
  - `total` es `"950.50"` y `cantidad` es 3.
  - `por_metodo` tiene los tres métodos con sus totales.
  - `por_tipo` tiene Mensual `"750.50"` y Semanal `"200.00"`, ordenados por total descendente.
  - El pago anulado no aparece en `detalle`.

  **Atiende**: US1-2, US1-3, US1-4, US1-7, FR-002. **Verificación**: `npm test` en rojo.
- [ ] T013 [US1] Prueba `filtra_por_metodo_de_pago`: `metodo_pago=tarjeta` → `total` y `detalle` solo con pagos con tarjeta y `filtros.metodo_pago: 'tarjeta'`; `metodo_pago=cheque` → 400 "El método de pago no es válido.". **Atiende**: US1-6. **Verificación**: `npm test` en rojo.
- [ ] T014 [US1] Prueba `detalle_ordenado_y_paginado_con_totales_del_periodo_completo`. Con 60 pagos:
  - `page=1` trae 50 filas de `fecha_pago DESC, id_pago DESC` con los campos `id_pago, fecha_pago, cliente{id_cliente,nombre,apellido}, tipo, metodo_pago, monto`.
  - `page=2` trae 10.
  - `meta.total` es 60 y `total` es la suma de los 60 en ambas páginas.

  **Atiende**: US1-5, FR-005. **Verificación**: `npm test` en rojo.
- [ ] T015 [US1] Prueba `respeta_los_limites_del_dia_del_periodo`: un pago en `hasta 23:59:59` cuenta; uno en `hasta + 1 día 00:00:00` y uno en `desde - 1 día 23:59:59` no cuentan. **Atiende**: casos límite del spec, R-07. **Verificación**: `npm test` en rojo.
- [ ] T016 [US1] Prueba `periodo_sin_ingresos_devuelve_totales_en_cero`: `total: "0.00"`, `cantidad: 0`, los tres métodos en cero, `por_tipo: []`, `detalle: []` y `meta.total: 0`, con código 200. **Atiende**: US1-8, FR-006. **Verificación**: `npm test` en rojo.
- [ ] T017 [US1] Prueba `registra_auditoria_solo_al_generar_la_primera_pagina`: `page=1` agrega una fila en `auditoria` con `accion = 'reporte.financiero.consultar'`, `entidad = 'reportes'`, `id_registro = 0`, el `id_usuario` del administrador y una descripción con el periodo y `método: todos`; `page=2` no agrega filas. La descripción no contiene montos ni nombres de clientes. **Atiende**: US1-12, FR-010. **Verificación**: `npm test` en rojo.
- [ ] T018 [P] [US1] Crear `backend/tests/reports-security.test.js` con la prueba `solo_el_administrador_consulta_el_reporte_financiero`: recepcionista, entrenador y cliente → 403 "No tienes permiso para realizar esta acción." sin `data`; sin token → 401. **Atiende**: US1-11, FR-001, SC-004. **Verificación**: `npm test` en rojo.

### Implementación de la historia 1

- [ ] T019 [US1] Crear `backend/src/models/report.model.js` con consultas parametrizadas sobre pagos con `estado = 'pagado'` en el periodo y `metodo_pago` opcional:
  - `paymentTotals({ desde, hasta, metodo_pago })` → `{ cantidad, total }` (`COALESCE(SUM(monto), 0)`).
  - `paymentsByMethod(...)` → filas `{ metodo_pago, cantidad, total }`.
  - `paymentsByType(...)` → filas `{ id_tipo_membresia, tipo, cantidad, total }`, con `JOIN membresias` y `tipos_membresia`, ordenadas por `total DESC, tipo`.
  - `countPayments(...)`.
  - `listPayments({ ..., limit, offset })` y `listAllPayments(...)`, con `JOIN clientes`, `membresias` y `tipos_membresia`, ordenadas por `fecha_pago DESC, id_pago DESC`. `LIMIT` y `OFFSET` se interpolan como `Number(...)`, igual que `expiringSoon`.

  **Atiende**: FR-002, R-07. **Verificación**: T012 a T016 en verde después de T021.
- [ ] T020 [US1] Implementar `getFinancialReport({ desde, hasta, metodo_pago, page, limit, offset }, user)` en `backend/src/services/reports.service.js`:
  - Completa `por_metodo` con los tres métodos en cero, o solo con el método filtrado.
  - Da formato a los montos con `formatAmount` de `utils/money.js`.
  - Devuelve `{ data: { periodo, filtros, total, cantidad, por_metodo, por_tipo, detalle }, meta: { page, limit, total } }`.
  - Cuando `page === 1`, registra `AUDIT_ACTIONS.REPORT_FINANCIAL_VIEW` con `record(pool, user, ..., 'reportes', 0, 'Ingresos <desde> a <hasta>; método: <metodo|todos>')`.

  `limit` vale 50 por defecto. **Atiende**: US1-2 a US1-8, US1-12, FR-002, FR-005, FR-010. **Verificación**: T012 a T017 en verde después de T021.
- [ ] T021 [US1] Agregar `GET /financial` a `reports.routes.js` con `reportPeriodQuery()`, `paymentMethodQuery()`, `reportPagination()` y `validate`. Agregar `financial(req, res)` en `reports.controller.js`: toma `req.validatedQuery`, usa `getPagination` con `limit` 50 por defecto y responde con `sendList`, más los campos de `data` descritos en el contrato. **Atiende**: US1, contracts `GET /reports/financial`. **Verificación**: T011 a T018 en verde.
- [ ] T022 [P] [US1] Crear `frontend/src/api/reports.js` con `getFinancialReport(params)` y `getAccessReport(params)`, que usan `apiRequest` de `api/client.js` con `query`. Exportar también `exportFinancialReport(params)` y `exportAccessReport(params)`, que se usarán en US4. **Atiende**: US1. **Verificación**: revisión; lo usan T024 y T025.
- [ ] T023 [P] [US1] Crear `frontend/src/tests/Reports.test.jsx` (con la API simulada) con estas pruebas:
  - `propone_el_mes_actual_como_periodo`.
  - `muestra_total_y_desgloses_del_reporte_financiero`.
  - `muestra_no_hay_registros_para_este_periodo_cuando_no_hay_pagos`, que también comprueba que la página no se rompe.
  - `muestra_el_mensaje_del_servidor_cuando_el_periodo_es_invalido`.
  - `si_el_servidor_falla_muestra_un_mensaje_claro_y_ningun_total`: la API simulada responde 500 con "Ocurrió un error inesperado. Intenta de nuevo más tarde."; se muestra ese mensaje y no aparece ninguna tarjeta de totales ni tabla.

  **Atiende**: US1-1, US1-8, US1-9, casos límite (falla de la consulta). **Verificación**: `cd frontend && npm test` en rojo.
- [ ] T024 [US1] Crear `frontend/src/pages/Reports.jsx` con la pestaña **Ingresos**:
  - Fechas `desde` y `hasta`, propuestas del día 1 del mes a hoy.
  - Selector de método (todos, efectivo, tarjeta, transferencia) y botón **Generar reporte financiero**.
  - Tarjetas `StatCard` con el total y la cantidad.
  - Tablas por método y por tipo, y detalle con `Pagination` y `Money`.
  - Leyenda "No hay registros para este periodo" cuando `meta.total === 0`.
  - Errores con `Message`.

  Dejar preparado un contenedor de acciones para los botones de exportación (US4). **Atiende**: US1-1 a US1-9, FR-006, FR-015, principio XIV. **Verificación**: T023 en verde.
- [ ] T025 [US1] Agregar la ruta `reports` dentro del bloque `ProtectedRoute roles={ADMIN}` de `frontend/src/App.jsx`, y la opción **Reportes** (`/reports`) solo para `administrador` en `getMenu` de `frontend/src/components/Navbar.jsx`. Agregar a `frontend/src/tests/Navigation.test.jsx` (o al archivo de pruebas del menú que ya exista) la prueba `el_menu_reportes_solo_aparece_para_el_administrador`. **Atiende**: FR-001. **Verificación**: `cd frontend && npm test` en verde.

**Punto de control**: el reporte financiero funciona de extremo a extremo; validar con la sección 3.1
del quickstart (pasos 1 a 3 y 6 a 9).

---

## Fase 4: Historia de usuario 2 — Reporte de accesos y horas pico (Prioridad: P1)

**Objetivo**: el administrador consulta los accesos de un periodo con totales, motivos de rechazo,
24 franjas horarias con hora pico y detalle, filtrando por cliente y resultado.

**Prueba independiente**: con accesos a distintas horas, el reporte de la semana tiene totales
correctos, 24 franjas y la hora pico marcada; al filtrar por un cliente solo aparecen sus accesos.

### Pruebas de la historia 2 (escribir primero y comprobar que fallan) ⚠️

Todas en el archivo nuevo `backend/tests/reports-access.test.js`, con `createAccess` (que acepta
`fecha_hora`).

- [ ] T026 [US2] Prueba `calcula_totales_y_rechazos_por_motivo`: con 5 autorizados y 3 rechazados (2 `membresia_vencida` y 1 `rostro_no_identificado`), `totales` es `{ total: 8, autorizados: 5, rechazados: 3 }` y `rechazos_por_motivo` tiene los 6 motivos de `ACCESS_REASONS` en ese orden, con 2, 1 y ceros. **Atiende**: US2-1, US2-2, FR-003. **Verificación**: `npm test` en rojo.
- [ ] T027 [US2] Prueba `cuenta_accesos_en_24_franjas_y_marca_la_hora_pico`:
  - Accesos a las 07:10, 07:50 y 07:59 de dos días distintos, y a las 18:30 → `por_hora` tiene 24 elementos (`hora` de 0 a 23), la franja 7 suma 6 con `pico: true` y la 18 suma 1 con `pico: false`.
  - Con un empate de máximos, ambas franjas tienen `pico: true`.

  **Atiende**: US2-3, US2-4, casos límite (empates), R-07. **Verificación**: `npm test` en rojo.
- [ ] T028 [US2] Prueba `detalle_ordenado_con_cliente_o_no_identificado`: los campos son `id_acceso, fecha_hora, cliente, resultado, motivo` en orden `fecha_hora DESC, id_acceso DESC`; un rechazo sin cliente trae `cliente: null`. **Atiende**: US2-5. **Verificación**: `npm test` en rojo.
- [ ] T029 [US2] Prueba `filtra_por_cliente_y_por_resultado_en_totales_franjas_y_detalle`:
  - `id_cliente` deja solo los accesos de ese cliente y excluye los no identificados.
  - `resultado=rechazado` deja solo los rechazos.
  - Un `id_cliente` inexistente → 404 "El cliente no existe.".
  - `resultado=otro` → 400 con el mensaje del contrato.

  **Atiende**: US2-6, US2-7. **Verificación**: `npm test` en rojo.
- [ ] T030 [US2] Prueba `periodo_sin_accesos_devuelve_ceros_sin_hora_pico`: totales en 0, los 6 motivos en 0, 24 franjas en 0, todas con `pico: false`, y `detalle: []`. Un periodo invertido o de más de 366 días → 400 con los mismos mensajes de T011. **Atiende**: US2-8, US2-9. **Verificación**: `npm test` en rojo.
- [ ] T031 [US2] Prueba `el_reporte_de_accesos_no_expone_similitud_ni_datos_faciales`: con accesos que tienen `similitud`, ningún objeto de la respuesta tiene las llaves `similitud`, `descriptor_cifrado`, `iv`, `auth_tag` ni `muestras`. Se revisa el JSON completo con una búsqueda recursiva de llaves. **Atiende**: US2-11, FR-011. **Verificación**: `npm test` en rojo.
- [ ] T032 [P] [US2] Agregar a `backend/tests/reports-security.test.js` la prueba `solo_el_administrador_consulta_el_reporte_de_accesos`: recepcionista, entrenador y cliente → 403 sin `data`. **Atiende**: US2-10, FR-001, SC-004. **Verificación**: `npm test` en rojo.

### Implementación de la historia 2

- [ ] T033 [US2] Ampliar `backend/src/models/report.model.js` con consultas sobre `accesos` en el periodo, con `id_cliente` y `resultado` opcionales, que **nunca** seleccionen `similitud`:
  - `accessTotals(...)` → `{ total, autorizados, rechazados }`.
  - `rejectionsByReason(...)` → `{ motivo, cantidad }`.
  - `accessesByHour(...)` → `{ hora: HOUR(fecha_hora), cantidad }`.
  - `countAccesses(...)`.
  - `listAccesses({ ..., limit, offset })` y `listAllAccesses(...)`, con `LEFT JOIN clientes` y orden `fecha_hora DESC, id_acceso DESC`.

  **Atiende**: FR-003, FR-011, R-07. **Verificación**: T026 a T031 en verde después de T035.
- [ ] T034 [US2] Implementar `getAccessReport(filtros, user)` en `reports.service.js`:
  - Si viene `id_cliente`, comprueba que existe con `clientModel.findById`; si no, lanza `notFound('El cliente no existe.')`.
  - Completa `rechazos_por_motivo` con los 6 valores de `ACCESS_REASONS` en ese orden.
  - Completa `por_hora` a 24 elementos y marca `pico` en todas las franjas con el máximo, solo si el máximo es mayor que 0.
  - Devuelve `{ data, meta }` como en el contrato.

  Este reporte no se audita (R-06). **Atiende**: US2-1 a US2-9, FR-003, FR-005. **Verificación**: T026 a T030 en verde después de T035.
- [ ] T035 [US2] Agregar `GET /access` a `reports.routes.js` con `reportPeriodQuery()`, `accessFiltersQuery()`, `reportPagination()` y `validate`, y `access(req, res)` a `reports.controller.js`. **Atiende**: contracts `GET /reports/access`. **Verificación**: T026 a T032 en verde.
- [ ] T036 [US2] Agregar a `frontend/src/tests/Reports.test.jsx` estas pruebas:
  - `muestra_totales_motivos_y_24_franjas_con_la_hora_pico`: la franja pico tiene el texto "Hora pico".
  - `muestra_no_identificado_en_el_detalle_sin_cliente`.
  - `muestra_no_hay_registros_para_este_periodo_en_accesos`.

  **Atiende**: US2-3, US2-4, US2-5, US2-8. **Verificación**: `cd frontend && npm test` en rojo.
- [ ] T037 [US2] Agregar a `frontend/src/pages/Reports.jsx` la pestaña **Accesos**:
  - Mismas fechas, un buscador de cliente que reutiliza `listClients(query)` de `frontend/src/api/clients.js` y un selector de resultado (todos, autorizado, rechazado).
  - Botón **Generar reporte de accesos**.
  - Tarjetas de totales y tabla de motivos con `ACCESS_REASON_LABELS`.
  - Tabla de 24 franjas con el formato `HH:00–HH:59` y la etiqueta de texto "Hora pico" en las que tienen `pico`; reutilizar `BarChart` si acepta los datos sin cambios.
  - Detalle paginado con "No identificado" cuando `cliente` es `null`, y estado vacío con la leyenda.

  **Atiende**: US2, FR-006, principio XIV. **Verificación**: T036 en verde.

**Punto de control**: los dos reportes funcionan en pantalla; validar con la sección 3.2 del
quickstart (pasos 1 a 3 y 5).

---

## Fase 5: Historia de usuario 3 — Alertas de membresías por vencer (Prioridad: P1)

**Objetivo**: la recepción y el administrador ven las membresías que vencen en 0 a 5 días, en un
panel y resaltadas en la ficha del cliente; el dashboard usa la misma definición.

**Prueba independiente**: con membresías que vencen hoy, en 5 y en 6 días, y una ya renovada, la
recepción ve solo las dos primeras, y el dashboard cuenta lo mismo. El entrenador recibe 403.

### Pruebas de la historia 3 (escribir primero y comprobar que fallan) ⚠️

Todas en el archivo nuevo `backend/tests/memberships-expiring.test.js`, salvo T049.

- [ ] T038 [US3] Prueba `lista_membresias_que_vencen_de_hoy_a_5_dias_con_sus_datos`: con membresías activas que terminan hoy y en hoy + 5, `GET /memberships/expiring` devuelve dos elementos con `id_cliente, id_membresia, nombre, apellido, telefono, tipo, fecha_fin, dias_restantes` (0 y 5), y `meta: { ventana_dias: 5, hoy }`. **Atiende**: US3-1, US3-2, FR-008. **Verificación**: `npm test` en rojo.
- [ ] T039 [US3] Prueba `excluye_membresias_a_mas_de_5_dias_renovadas_suspendidas_canceladas_o_de_clientes_inactivos`: hoy + 6, una con otra membresía posterior registrada, una suspendida, una cancelada, una vencida (fecha de fin ayer) y una de un cliente inactivo → ninguna aparece. **Atiende**: US3-5, US3-6, US3-7. **Verificación**: `npm test` en rojo.
- [ ] T040 [US3] Prueba `ordena_por_fecha_de_fin_y_apellido_y_muestra_cada_cliente_una_vez`: dos clientes con la misma fecha de fin quedan en orden por apellido. Un cliente con dos membresías activas por vencer aparece una vez, con la `fecha_fin` menor. **Atiende**: US3-4, casos límite. **Verificación**: `npm test` en rojo.
- [ ] T041 [US3] Prueba `sin_membresias_por_vencer_devuelve_lista_vacia`: `data: []` con código 200. **Atiende**: US3-9. **Verificación**: `npm test` en rojo.
- [ ] T042 [US3] Prueba `solo_administrador_y_recepcionista_ven_las_alertas`: administrador y recepcionista → 200; entrenador y cliente → 403 "No tienes permiso para realizar esta acción."; sin token → 401. **Atiende**: US3-10, FR-008, SC-004. **Verificación**: `npm test` en rojo.
- [ ] T043 [US3] Prueba `la_membresia_del_cliente_indica_por_vencer_y_dias_restantes`: `GET /clients/:id/memberships` devuelve `por_vencer: true, dias_restantes: 2` para una membresía que vence en 2 días, y `por_vencer: false, dias_restantes: null` para una que vence en 6 días y para una ya renovada. **Atiende**: US3-8, FR-009, data-model 3.7. **Verificación**: `npm test` en rojo.
- [ ] T044 [US3] Dos pruebas sobre el dashboard:
  - `el_dashboard_cuenta_los_mismos_clientes_que_las_alertas`: con datos en hoy, hoy + 5, hoy + 6 y un cliente inactivo, `membresias.por_vencer` de `GET /dashboard` es igual a `data.length` de `GET /memberships/expiring`.
  - `el_dashboard_lista_las_primeras_20_alertas_en_el_mismo_orden`: con 22 clientes por vencer, los `id_cliente` de la lista `por_vencer` del dashboard son los primeros 20 de `GET /memberships/expiring`, en el mismo orden.

  **Atiende**: US3-12, US3-13, FR-016. **Verificación**: `npm test` en rojo.

### Implementación de la historia 3

- [ ] T045 [US3] Agregar el filtro de cliente activo a `EXPIRING_WHERE` en `backend/src/models/membership.model.js` (`AND c.estado = 'activo'`, con `JOIN clientes c` en cada consulta que la use, incluidas `membershipCounts` y `expiringSoon` de `dashboard.model.js`). Después, agregar `findExpiring(hoy, limite)`:
  - Usa `EXPIRING_WHERE` con `JOIN clientes c` y `tipos_membresia t`.
  - Elige una membresía por cliente con una subconsulta que calcula `ROW_NUMBER() OVER (PARTITION BY m.id_cliente ORDER BY m.fecha_fin, m.id_membresia) AS n` y filtra `n = 1` (data-model 3.6). No usar `GROUP BY` con `MIN(fecha_fin)`.
  - Selecciona `m.id_cliente, m.id_membresia, c.nombre, c.apellido, c.telefono, t.nombre AS tipo, DATE_FORMAT(m.fecha_fin, '%Y-%m-%d') AS fecha_fin`.
  - Ordena por `fecha_fin, c.apellido, c.id_cliente`.

  **Atiende**: FR-008, data-model 3.6. **Verificación**: T038 a T041 en verde después de T047.
- [ ] T046 [US3] En `backend/src/services/memberships.service.js`:
  - Agregar `listExpiring()`, que calcula `hoy = today()` y `expiringLimit(hoy)`, agrega `dias_restantes` con `daysLeft` y devuelve `{ data, meta: { ventana_dias: EXPIRING_WINDOW_DAYS, hoy } }`.
  - En la vista de las membresías de un cliente, agregar `por_vencer` y `dias_restantes` con la misma regla: activa, vigente hoy, `fecha_fin` entre hoy y el límite, cliente activo y sin membresía posterior no cancelada. Para ello, agregar al modelo una consulta que diga qué `id_membresia` del cliente están por vencer, y no repetir la regla en JavaScript.

  **Atiende**: US3-1 a US3-8, FR-008, FR-009, R-08. **Verificación**: T038 a T043 en verde después de T047.
- [ ] T047 [US3] Agregar `membershipsRouter.get('/expiring', authorize(ROLES.ADMIN, ROLES.RECEPTIONIST), membershipsController.expiring)` en `backend/src/routes/memberships.routes.js`, **antes** de `/:id/status`, y `expiring(req, res)` en `backend/src/controllers/memberships.controller.js`, que responde `res.status(200).json({ data, meta })`. **Atiende**: contracts `GET /memberships/expiring`. **Verificación**: T038 a T042 en verde.
- [ ] T048 [US3] Cambiar `backend/src/services/dashboard.service.js` para usar `expiringLimit(hoy)` de `utils/expiring.js` y eliminar la constante local `EXPIRING_WINDOW_DAYS = 6`. La lista sigue limitada a 20 (`EXPIRING_LIST_SIZE`). **Atiende**: FR-016, R-08. **Verificación**: T044 en verde.
- [ ] T049 [US3] Actualizar `backend/tests/dashboard.test.js` para la ventana de 5 días: revisar los datos de prueba de `por_vencer: 3` y de `lista_las_membresias_por_vencer_ordenadas_por_fecha_de_fin`, mover a hoy + 5 cualquier membresía que estuviera en hoy + 6, y agregar una en hoy + 6 que no debe contar. Ajustar los conteos esperados con un comentario que cite FR-016. Revisar también `dashboard-security.test.js` y `dashboard-periods.test.js`. **Atiende**: FR-016, principio II. **Verificación**: `npm test` en verde completo.
- [ ] T050 [P] [US3] Agregar `getExpiringMemberships()` en `frontend/src/api/memberships.js` y crear `frontend/src/tests/ExpiringAlerts.test.jsx` con estas pruebas:
  - `muestra_vence_hoy_o_los_dias_restantes`.
  - `muestra_sin_telefono_cuando_no_hay`.
  - `muestra_la_leyenda_cuando_no_hay_membresias_por_vencer`: el texto exacto es "No hay membresías por vencer en los próximos 5 días".
  - `cada_alerta_enlaza_a_la_ficha_del_cliente`.
  - `si_el_servidor_falla_muestra_un_mensaje_claro_y_ninguna_alerta`: con un 500 simulado, se muestra el mensaje de error y no aparece la tabla ni la leyenda de "sin alertas".

  **Atiende**: US3-2, US3-3, US3-9, US3-11, casos límite (falla de la consulta). **Verificación**: `cd frontend && npm test` en rojo.
- [ ] T051 [US3] Crear `frontend/src/components/ExpiringAlerts.jsx`:
  - Panel con el título "Alertas de vencimiento próximo" y una tabla con nombre, teléfono ("Sin teléfono" si es `null`), tipo, fecha de fin y días restantes ("Vence hoy" si es 0).
  - Cada fila tiene la clase `row-warning` y un enlace a `/clients/:id_cliente`.
  - Estado vacío con la leyenda de T050 y error con `Message`.

  Agregar la clase `.row-warning` (fondo amarillo de alerta con contraste suficiente) en la hoja de estilos de `frontend/src/styles/`. **Atiende**: US3-1 a US3-4, US3-9, US3-11, FR-009. **Verificación**: T050 en verde.
- [ ] T052 [US3] Mostrar `ExpiringAlerts` en `frontend/src/pages/Home.jsx`:
  - Para `recepcionista`, arriba de los accesos directos.
  - Para `administrador`, arriba de `<Dashboard />`.
  - No mostrarlo para `entrenador` ni `cliente`.

  Agregar a `frontend/src/tests/` (archivo de pruebas de `Home`, o uno nuevo `Home.test.jsx`) la prueba `el_panel_de_alertas_solo_aparece_para_administrador_y_recepcion`. **Atiende**: US3-1, US3-10. **Verificación**: `cd frontend && npm test` en verde.
- [ ] T053 [US3] En `frontend/src/components/MembershipsSection.jsx`, cuando una membresía tenga `por_vencer`, aplicar `row-warning` a su fila y mostrar `StatusBadge` con el texto "Por vencer" (y los días restantes). Crear `frontend/src/tests/MembershipsSection.test.jsx` (hoy no hay pruebas de la ficha del cliente ni de `MembershipsSection`), con la API simulada, y agregar las pruebas `destaca_en_amarillo_con_texto_por_vencer_la_membresia_que_vence_pronto` y `no_destaca_una_membresia_que_no_esta_por_vencer`. **Atiende**: US3-8, FR-009, principio XIV. **Verificación**: `cd frontend && npm test` en verde.
- [ ] T054 [US3] Cambiar en `frontend/src/pages/Dashboard.jsx` los textos "En los próximos 7 días, sin renovación" por "En los próximos 5 días, sin renovación", y "No hay membresías por vencer en los próximos 7 días." por "No hay membresías por vencer en los próximos 5 días.". Actualizar las aserciones de esos textos en `frontend/src/tests/Dashboard.test.jsx`. **Atiende**: FR-016. **Verificación**: `cd frontend && npm test` en verde.

**Punto de control**: las tres historias P1 funcionan; validar con la sección 3.3 del quickstart.

---

## Fase 6: Historia de usuario 4 — Exportación de reportes a PDF y CSV (Prioridad: P2)

**Objetivo**: el administrador descarga los dos reportes en PDF y en CSV, generados en el navegador,
y el servidor audita cada exportación.

**Prueba independiente**: el PDF del mes tiene el encabezado, los totales y las mismas filas que la
pantalla; el CSV se abre en Excel con tildes correctas y tiene una fila por registro.

**Depende de**: US1 (Fase 3) y US2 (Fase 4).

### Pruebas de la historia 4 (escribir primero y comprobar que fallan) ⚠️

- [ ] T055 [US4] Crear `backend/tests/reports-export.test.js` con la prueba `exporta_el_detalle_completo_sin_paginar_y_con_meta`: con 120 pagos, `GET /reports/financial/export?formato=csv` devuelve los 120 en `detalle`, los mismos totales que `GET /reports/financial` y `meta` con `total`, `formato: 'csv'`, `generado_en`, `generado_por: { id_usuario, nombre }` e `incluye_detalle: true`. Lo mismo con `GET /reports/access/export`. **Atiende**: US4-1, US4-7, contracts. **Verificación**: `npm test` en rojo.
- [ ] T056 [US4] Prueba en `reports-export.test.js`: `valida_el_formato_de_exportacion`. Sin `formato` o con `formato=xlsx` → 400 `El formato debe ser "pdf" o "csv".`. **Atiende**: contracts. **Verificación**: `npm test` en rojo.
- [ ] T057 [US4] Prueba en `reports-export.test.js`: `el_pdf_omite_el_detalle_con_mas_de_5000_registros`. Con 5 001 accesos en el periodo, insertados en lote con `pool.query('INSERT ... VALUES ?')`:
  - `formato=pdf` → `detalle: []`, `incluye_detalle: false` y `meta.total: 5001`.
  - `formato=csv` → los 5 001 registros.

  **Atiende**: US4-12, FR-007. **Verificación**: `npm test` en rojo.
- [ ] T058 [US4] Probar el límite del CSV sin insertar 100 001 filas. `mock.method` no sirve aquí: el objeto de un `import * as` en ES Modules es de solo lectura, y el proyecto solo usa `mock.method` sobre `console`. Por eso se prueba una función pura:
  - Crear `backend/tests/reports-limits.unit.test.js` con la prueba `decide_el_contenido_de_la_exportacion_segun_el_numero_de_registros`, sobre `checkExportLimit(total, formato)` exportada por `reports.service.js` (T064):
    - `(5000, 'pdf')` → `{ incluye_detalle: true }`.
    - `(5001, 'pdf')` y `(100001, 'pdf')` → `{ incluye_detalle: false }`.
    - `(100000, 'csv')` → `{ incluye_detalle: true }`.
    - `(100001, 'csv')` lanza un `AppError` con `status` 422 y el mensaje "El reporte tiene demasiados registros para exportar. Reduce el periodo.".
    - Comprueba también que `PDF_DETAIL_LIMIT` es 5000 y `CSV_DETAIL_LIMIT` es 100000.
  - Agregar a `reports-export.test.js` la prueba `un_csv_rechazado_por_tamano_no_se_audita`: con un límite menor pasado como opción `{ csvLimit: 3 }` a `exportAccessReport` (llamada directa al servicio con 4 accesos sembrados), se lanza el 422 y no hay filas nuevas en `auditoria`.

  **Atiende**: US4-13, FR-007, FR-010. **Verificación**: `npm test` en rojo.
- [ ] T059 [US4] Prueba en `reports-export.test.js`: `registra_auditoria_de_cada_exportacion`. Cada `export` agrega una fila `reporte.exportar` con `entidad = 'reportes'`, `id_registro = 0` y una descripción con el tipo ("Ingresos" o "Accesos"), el formato en mayúsculas y el periodo, sin montos ni nombres. **Atiende**: US4-10, FR-010. **Verificación**: `npm test` en rojo.
- [ ] T060 [P] [US4] Agregar a `backend/tests/reports-security.test.js` la prueba `solo_el_administrador_exporta_reportes`: recepcionista, entrenador y cliente → 403 en las dos rutas `/export`, sin filas nuevas en `auditoria`. **Atiende**: US4-11, SC-004. **Verificación**: `npm test` en rojo.
- [ ] T061 [P] [US4] Crear `frontend/src/tests/csv.test.js` con estas pruebas:
  - `agrega_bom_utf8_y_fin_de_linea_crlf`.
  - `escapa_comillas_comas_y_saltos_de_linea`.
  - `neutraliza_campos_que_empiezan_con_igual_mas_menos_arroba_tab_o_retorno`: antepone `'`.
  - `genera_encabezados_en_espanol_del_reporte_de_ingresos`: `Fecha de pago,Cliente,Tipo de membresía,Método de pago,Monto`.
  - `genera_encabezados_en_espanol_del_reporte_de_accesos`: `Fecha y hora,Cliente,Resultado,Motivo de rechazo`.
  - `usa_no_identificado_y_etiquetas_en_espanol_en_accesos`.
  - `no_incluye_filas_de_totales`.

  **Atiende**: US4-4, US4-5, R-04, data-model 4. **Verificación**: `cd frontend && npm test` en rojo.
- [ ] T062 [P] [US4] Crear `frontend/src/tests/reportPdf.test.js`, que genera el PDF con `compress: false` y lee el texto con `doc.output()`, con estas pruebas:
  - `incluye_encabezado_gymaccess_periodo_filtros_fecha_y_usuario`.
  - `incluye_total_y_desgloses_del_reporte_de_ingresos`.
  - `incluye_totales_motivos_y_franjas_con_hora_pico_del_reporte_de_accesos`.
  - `conserva_tildes_y_enies`: busca "Muñoz".
  - `con_mas_de_5000_registros_agrega_la_nota_y_omite_el_detalle`: la nota es "El detalle tiene 5001 registros; descárgalo en CSV".

  **Atiende**: US4-1, US4-2, US4-3, US4-12, R-05. **Verificación**: `cd frontend && npm test` en rojo.
- [ ] T063 [US4] Agregar a `frontend/src/tests/Reports.test.jsx` estas pruebas:
  - `los_botones_de_exportacion_se_desactivan_sin_registros`.
  - `desactiva_exportar_csv_con_mas_de_100000_registros_y_muestra_el_mensaje`.
  - `nombra_el_archivo_con_el_tipo_y_el_periodo`: con `download.js` simulado, el nombre es `reporte-ingresos_2026-11-01_2026-11-30.pdf`.
  - `no_descarga_nada_si_la_sesion_expira_al_exportar`: la API simulada responde 401 en `exportFinancialReport`; `downloadBlob` no se llama, no se construye el PDF y se ejecuta el manejador de sesión inválida de `api/client.js`.

  **Atiende**: US4-6, US4-8, US4-13, casos límite (sesión expirada). **Verificación**: `cd frontend && npm test` en rojo.

### Implementación de la historia 4

- [ ] T064 [US4] En `backend/src/services/reports.service.js`, exportar `PDF_DETAIL_LIMIT = 5000`, `CSV_DETAIL_LIMIT = 100000` y la función pura `checkExportLimit(total, formato, { pdfLimit = PDF_DETAIL_LIMIT, csvLimit = CSV_DETAIL_LIMIT } = {})`:
  - Con CSV y `total > csvLimit`, lanza `businessRule('El reporte tiene demasiados registros para exportar. Reduce el periodo.')`.
  - En otro caso devuelve `{ incluye_detalle }`: `false` con PDF y `total > pdfLimit`, y `true` en los demás casos.

  Implementar también `exportFinancialReport(filtros, formato, user, limites = {})` y `exportAccessReport(filtros, formato, user, limites = {})`:
  1. Calculan los totales y desgloses con las mismas funciones de US1 y US2.
  2. Cuentan el detalle.
  3. Llaman a `checkExportLimit(total, formato, limites)` antes de auditar, de modo que un CSV rechazado no deja auditoría.
  4. Si `incluye_detalle` es `false`, devuelven `detalle: []`; en otro caso, el detalle completo (`listAll...`).
  5. Registran `AUDIT_ACTIONS.REPORT_EXPORT`, con la descripción `"<Ingresos|Accesos> <PDF|CSV> <desde> a <hasta>; <filtros>"`, antes de responder.
  6. Devuelven `meta: { total, formato, generado_en, generado_por: { id_usuario, nombre }, incluye_detalle }`.

  **Atiende**: US4-7, US4-9, US4-10, US4-12, US4-13, FR-007, FR-010. **Verificación**: T055 a T059 en verde después de T065.
- [ ] T065 [US4] Agregar `GET /financial/export` y `GET /access/export` a `reports.routes.js`, con los validadores de cada reporte más `formatQuery()` y sin paginación. Declararlos antes de cualquier ruta con parámetros. Agregar `financialExport` y `accessExport` a `reports.controller.js`. **Atiende**: contracts. **Verificación**: T055 a T060 en verde.
- [ ] T066 [P] [US4] Crear `frontend/src/utils/csv.js`. Exporta:
  - `toCsv(headers, rows)`: BOM `﻿`, separador coma, fin de línea `\r\n`, comillas dobles cuando haga falta (las comillas internas se duplican) y `'` antepuesto a los valores que empiezan con `=`, `+`, `-`, `@`, `\t` o `\r`.
  - `financialCsv(data)` y `accessCsv(data)`, con las columnas y formatos de data-model 4: fecha `AAAA-MM-DD HH:MM` en la hora del gimnasio, cliente "Nombre Apellido" o "No identificado", resultado "Autorizado" o "Rechazado" y etiquetas de motivo de `ACCESS_REASON_LABELS`.

  **Atiende**: US4-4, US4-5, R-04. **Verificación**: T061 en verde.
- [ ] T067 [P] [US4] Crear `frontend/src/utils/download.js` con `downloadBlob(blob, filename)`: crea un objeto URL con `URL.createObjectURL`, usa un enlace temporal con el atributo `download`, lo quita del documento y revoca la URL. Crear también `reportFilename(tipo, desde, hasta, ext)`, que devuelve `reporte-<ingresos|accesos>_<desde>_<hasta>.<ext>`. **Atiende**: US4-6, US4-9. **Verificación**: lo usan T063 y T069.
- [ ] T068 [US4] Crear `frontend/src/utils/reportPdf.js` con `buildFinancialPdf(data, meta, filtros)` y `buildAccessPdf(data, meta, filtros)`:
  - Importan `jspdf` y `jspdf-autotable` con `await import(...)`, solo al usarse.
  - Encabezado: "GymAccess", nombre del reporte, periodo, filtros aplicados, `generado_en` en hora local y `generado_por.nombre`.
  - Contenido: tarjetas de totales; tablas de desgloses (método y tipo, o motivos y 24 franjas con "Hora pico"); detalle con `autoTable` si `meta.incluye_detalle`, o la nota "El detalle tiene N registros; descárgalo en CSV".
  - Numeración de página.
  - Devuelven el `Blob` del PDF y aceptan la opción `{ compress }` para las pruebas.

  **Atiende**: US4-1, US4-2, US4-3, US4-12, R-04, R-05. **Verificación**: T062 en verde.
- [ ] T069 [US4] Agregar a las dos pestañas de `frontend/src/pages/Reports.jsx` los botones **Exportar PDF** y **Exportar CSV**:
  - Llaman a `exportFinancialReport` o `exportAccessReport` con los filtros del reporte generado y `formato`, construyen el archivo con `reportPdf.js` o `csv.js` y lo descargan con `downloadBlob(reportFilename(...))`.
  - Se desactivan mientras se genera el archivo y cuando `meta.total === 0`.
  - "Exportar CSV" se desactiva y muestra "El reporte tiene demasiados registros para exportar. Reduce el periodo." cuando `meta.total > 100000`.
  - Si la sesión expira (401), no se descarga nada: lo maneja `apiRequest`.

  **Atiende**: US4-1 a US4-8, US4-13, casos límite (sesión expirada). **Verificación**: T063 en verde.

**Punto de control**: validar con la sección 3.1 (pasos 4 y 5) y 3.2 (paso 4) del quickstart.

---

## Fase 7: Historia de usuario 5 — Respuestas rápidas en acceso facial y reportes (Prioridad: P2)

**Objetivo**: un intento de acceso se procesa en menos de 200 ms en el servidor con 1 000 rostros, y
los reportes responden rápido con el volumen de referencia.

**Prueba independiente**: con 1 000 rostros sembrados, el percentil 95 de 20 intentos es menor a
200 ms. Un rostro registrado después de calentar la caché se reconoce sin reiniciar.

**Nota**: la migración 007 y su prueba ya se hicieron en la Fase 2 (T003 y T004).

### Pruebas de la historia 5 (escribir primero y comprobar que fallan) ⚠️

- [ ] T070 [US5] Crear `backend/tests/face-cache.test.js` con estas pruebas:
  - `un_rostro_registrado_despues_de_cargar_la_cache_se_identifica`: primero un intento que carga la caché, después `POST /clients/:id/face` y luego un intento con `nearDescriptor` del nuevo rostro → autorizado.
  - `un_rostro_desactivado_deja_de_identificarse`.
  - `reemplazar_un_rostro_usa_las_muestras_nuevas`.
  - `clearFaceCache_vacia_la_cache`.

  Usar `sampleSet` y `nearDescriptor` de `tests/helpers/factories.js`. **Atiende**: R-02, FR-012. **Verificación**: la primera prueba falla en cuanto exista la caché sin actualización (se comprueba en rojo implementando primero solo la carga en T073).
- [ ] T071 [US5] Crear `backend/tests/access-performance.test.js` con la prueba `el_intento_de_acceso_responde_en_menos_de_200_ms_con_1000_rostros`:
  - Siembra 1 000 clientes activos con membresía vigente y 1 000 rostros cifrados con `encryptSamples(sampleSet(i))`. Los rostros se insertan uno por uno con `pool.execute`, porque un lote supera `max_allowed_packet` de XAMPP, que es de 1 MB (research R-01).
  - Hace un intento de calentamiento.
  - Mide 20 `POST /access/attempts` con `performance.now()` alrededor de la solicitud de `supertest`.
  - Exige un percentil 95 menor a 200 ms e imprime la mediana y el p95 con `t.diagnostic`.

  **Desviación aceptada en la medición**: US5-1 pide medir "en el servidor, desde que recibe el intento hasta que envía la respuesta". Esta prueba mide desde el cliente de `supertest`, así que también suma la conexión local (loopback) y la serialización del descriptor de 1 024 números. Por eso la medición es **más estricta** que la del criterio: si pasa aquí, también cumple medido en el servidor. Se acepta para no agregar instrumentación de tiempos al backend solo para la prueba. Explicarlo en un comentario de la prueba.

  **Atiende**: US5-1, FR-012, SC-006. **Verificación**: `npm test` en rojo con el código actual (unos 770 ms por intento).
- [ ] T072 [P] [US5] Crear `backend/tests/reports-volume.test.js` con el patrón de `dashboard-volume.test.js` (`bulkInsert` en lotes de 1 000): 1 000 clientes, 3 000 membresías, 10 000 pagos y 100 000 accesos repartidos en 12 meses. Debe exigir que `GET /reports/financial` del mes actual y `GET /reports/access` del mes actual respondan en menos de 2 000 ms. Esta prueba solo mide la API. SC-001 cuenta "desde que pulsa Generar", lo que incluye la pantalla; esa parte se mide a mano en T087. **Atiende**: SC-001 (parte de la API), US5. **Verificación**: `npm test`; si ya pasa, se deja como prueba de regresión.

### Implementación de la historia 5

- [ ] T073 [US5] En `backend/src/services/faces.service.js`, agregar una variable privada del módulo `let cache = null` y estas funciones:
  - `async function getCandidates()`, que llena la caché con `loadCandidates()` la primera vez.
  - `export async function warmFaceCache()` y `export function clearFaceCache()`.

  `identify()` usa `getCandidates()` en lugar de `loadCandidates()`. La comprobación de duplicados de `registerFace` sigue usando `loadCandidates(connection)` dentro de su transacción. Comentario en español que cite research R-02 y aclare que la caché nunca sale del módulo. **Atiende**: R-02, FR-012. **Verificación**: T071 en verde.
- [ ] T074 [US5] Actualizar la caché en `faces.service.js` después de que `withTransaction` confirme:
  - `registerFace()` reemplaza la entrada del cliente con `{ id_cliente, muestras }`, las muestras recibidas.
  - `deactivateFace()` quita la entrada del cliente.

  Si la caché está vacía (`null`), no se hace nada. **Atiende**: R-02. **Verificación**: T070 en verde.
- [ ] T075 [US5] Llamar a `clearFaceCache()` dentro de `resetTestDatabase()` en `backend/tests/helpers/db.js`, para que ninguna prueba vea rostros de otra. **Atiende**: R-02, R-10. **Verificación**: `npm test` completo en verde, incluidas `faces.test.js`, `access.test.js` y `biometric-exposure.test.js`.
- [ ] T076 [US5] En `backend/src/server.js`, después de `app.listen`, llamar a `warmFaceCache()` cuando `!env.isTest`, capturando el error con `console.error('No se pudo precargar la información facial.')`, sin datos. **Atiende**: R-02. **Verificación**: `npm run dev` muestra el mensaje de escucha y el primer intento en la estación no tarda más que los siguientes (revisión manual, quickstart 3.5).

**Punto de control**: validar con las secciones 3.5 y 3.6 del quickstart.

---

## Fase 8: Historia de usuario 6 — Preparación para despliegue (Prioridad: P3)

**Objetivo**: cualquier integrante del equipo instala y arranca GymAccess en modo producción
siguiendo solo la documentación.

**Prueba independiente**: siguiendo el `README.md`, otra persona compila el frontend, inicia el
backend con `NODE_ENV=production` y entra al sistema.

### Pruebas de la historia 6 (escribir primero y comprobar que fallan) ⚠️

- [ ] T077 [US6] Crear `backend/tests/env.test.js` con la prueba `el_backend_no_arranca_si_falta_una_variable_obligatoria`:
  - Usa `spawnSync(process.execPath, ['-e', "import('./src/config/env.js')"], { cwd: backendDir, env, encoding: 'utf8' })`, con un `env` copiado de `process.env` y `JWT_SECRET: ''`. `dotenv` no sobrescribe una variable que ya existe aunque esté vacía, así que `backend/.env` no la rellena. Explicarlo en un comentario de la prueba.
  - Comprueba que el código de salida es 1, que `stderr` contiene "Faltan variables de entorno obligatorias: JWT_SECRET" y que no contiene los valores de `DB_PASSWORD`, `FACE_DATA_KEY` ni `DB_USER` del entorno de prueba (solo se comprueban los que no están vacíos; `includes('')` siempre sería verdadero).

  **Atiende**: US6-2, FR-014. **Verificación**: `npm test` en verde si el comportamiento actual ya cumple; en ese caso, romper temporalmente `REQUIRED` en `env.js` para comprobar que la prueba falla y luego restaurar (principio II).
- [ ] T078 [US6] Agregar a `backend/tests/errorHandler.unit.test.js` la prueba `en_produccion_un_error_interno_no_incluye_trazas`: con `NODE_ENV=production` simulado, un error no previsto responde 500 con `{ error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado. Intenta de nuevo más tarde.' } }` y sin las llaves `stack` ni `sql`. **Atiende**: US6-3. **Verificación**: igual que T077 (si ya pasa, comprobar en rojo rompiendo temporalmente el manejador).

### Implementación de la historia 6

- [ ] T079 [P] [US6] Actualizar `backend/.env.example`:
  - Una descripción en español junto a cada variable.
  - Bloque "Producción": `NODE_ENV=production`; `CORS_ORIGIN` con la URL real del frontend compilado; `PORT`; usar un usuario de MySQL distinto de `root` y una contraseña.
  - Recordatorio de que `FACE_DATA_KEY` y `JWT_SECRET` deben ser distintos de los de desarrollo.

  Sin valores sensibles. **Atiende**: US6-1, FR-014. **Verificación**: revisión; cada variable de `REQUIRED` en `env.js` y cada opcional (`APP_TIMEZONE`, `FACE_MATCH_*`, `ACCESS_DEDUP_SECONDS`, `JWT_EXPIRES_IN`, `DB_NAME_TEST`) aparece documentada.
- [ ] T080 [P] [US6] Actualizar `frontend/.env.example` con una nota en español: `VITE_API_URL` y `VITE_FACE_MODELS_URL` se fijan **al compilar** (`npm run build`), así que deben tener los valores de producción antes de compilar. **Atiende**: US6-1, R-11. **Verificación**: revisión.
- [ ] T081 [US6] Agregar al `README.md` una sección "Despliegue" con los pasos de research R-11:
  1. `npm ci` en `database/`, `backend/` y `frontend/`.
  2. Configurar `backend/.env`, `database/.env` y `frontend/.env`.
  3. `npm run db:migrate` en `database/`.
  4. `npm run build` en `frontend/`.
  5. `NODE_ENV=production npm start` en `backend/` (con su equivalente en PowerShell: `$env:NODE_ENV='production'; npm start`).
  6. Servir `frontend/dist` con un servidor estático.

  Agregar también la limitación de un solo proceso de backend por la caché de rostros (R-02) y una sección "Reportes" que explique el módulo, los límites de exportación (5 000 filas en el PDF, 100 000 en el CSV) y que solo el administrador lo usa. **Atiende**: US6-4, FR-014, SC-008. **Verificación**: revisión; los comandos existen en los `package.json`.

---

## Fase 9: Pulido y verificación transversal

**Propósito**: seguridad, criterios de éxito, reconstrucción de la base y cierre de la
documentación.

- [ ] T082 [P] Hacer tres revisiones:
  - `grep -rn "NOW()\|CURDATE()\|similitud" backend/src/models/report.model.js` no debe devolver resultados.
  - Ninguna consulta nueva de `report.model.js` ni de `membership.model.js` concatena valores del usuario (salvo `LIMIT` y `OFFSET` convertidos con `Number`).
  - `grep -rn "node:fs\|writeFile\|createWriteStream" backend/src/services/reports.service.js backend/src/controllers/reports.controller.js backend/src/routes/reports.routes.js` no debe devolver resultados: el servidor no escribe archivos al exportar.

  **Atiende**: principio III, FR-011, R-07, US4-9, RN-S4-03. **Verificación**: los comandos no devuelven resultados; revisión del código.
- [ ] T083 [P] Agregar a `backend/tests/biometric-exposure.test.js` la prueba `reportes_exportaciones_y_alertas_no_exponen_datos_biometricos_ni_secretos`. Recorre las respuestas de las cinco rutas nuevas y busca recursivamente las llaves `similitud`, `descriptor_cifrado`, `iv`, `auth_tag`, `muestras`, `password` y `token`. **Atiende**: FR-011, RN-S4-05. **Verificación**: `npm test` en verde.
- [ ] T084 Ejecutar `cd backend && npm test` y `cd frontend && npm test` completos. **Atiende**: principio II. **Verificación**: 0 pruebas fallidas en ambas carpetas; el total supera la línea base de T001.
- [ ] T085 Comprobar que la base se reconstruye desde cero con las migraciones 001 a 007. `npm test` ya recrea `gym_access_test` con `resetTestDatabase`; además, ejecutar `cd database && npm run db:migrate && npm run db:check-encoding` en la base de desarrollo. **No ejecutar `db:reset` en `gym_access` sin confirmarlo con la autora**, porque borra los datos de desarrollo (mismo criterio de T103 de la feature 004). **Atiende**: US5-4, principio IV. **Verificación**: los comandos terminan sin errores y `schema_migrations` lista `007_reportes_indices.sql`.
- [ ] T086 Construir el frontend con `cd frontend && npm run build` y comprobar en la salida de Vite que `jspdf` queda en un fragmento aparte (carga bajo demanda) y no en el paquete inicial. **Atiende**: R-04, US6-4. **Verificación**: la salida de `vite build` lista un fragmento separado para `jspdf`.
- [ ] T087 Recorrer a mano las secciones 3.1 a 3.7 de `specs/005-reportes-alertas/quickstart.md` y medir SC-001 (en pantalla: desde que se pulsa "Generar reporte financiero" hasta que se ven los totales del mes, con el volumen de referencia de T072), SC-003, SC-007 y SC-008. Registrar el resultado (fecha, secciones aprobadas y tiempos) en una sección nueva "Resultados de validación" de ese archivo. Incluir la apertura del CSV en Excel (tildes) y del PDF en un visor. **Atiende**: SC-003, SC-007, SC-008, principio II. **Verificación**: revisión de la sección.
- [ ] T088 [P] Actualizar la documentación del proyecto:
  - En `docs/project-context.md`, sección 18 ("Decisiones técnicas pendientes"), marcar como resueltos "Formato de los reportes" y "Formato de exportación de reportes", con enlace a `specs/005-reportes-alertas/research.md`.
  - En la sección 7.9 ("Reportes"), mencionar el reporte financiero, el de accesos y la exportación PDF/CSV.
  - En la sección 16, agregar el sprint de reportes con su objetivo y sus funcionalidades.

  **Atiende**: principio VIII, plan ("Cambios que afectan a features anteriores"). **Verificación**: revisión contra `spec.md`.
- [ ] T089 [P] Cambiar el estado de `specs/005-reportes-alertas/spec.md` de "Borrador" a "Implementada" y marcar como `[X]` las tareas terminadas de este archivo. **Atiende**: principio VII. **Verificación**: revisión.

---

## Dependencias y orden de ejecución

### Dependencias entre fases

```text
Fase 1 ──▶ Fase 2 ──┬──▶ Fase 3 (US1) ──┐
                    ├──▶ Fase 4 (US2) ──┼──▶ Fase 6 (US4) ──┐
                    ├──▶ Fase 5 (US3) ──────────────────────┤
                    ├──▶ Fase 7 (US5) ──────────────────────┼──▶ Fase 9 (Pulido)
                    └──▶ Fase 8 (US6) ──────────────────────┘
```

- **Fase 1**: sin dependencias. T002 antes de cualquier tarea de `frontend/` que use `jspdf`.
- **Fase 2**: depende de T001. T003 → T004 (prueba antes que migración). T006 y T007 son
  independientes (T007 solo traslada la condición, sin cambiar el comportamiento). T009 antes de cualquier ruta de `/reports`. **Bloquea todas las
  historias.**
- **Fase 3 (US1)**: depende de la Fase 2. T019 → T020 → T021. T022 antes de T024. T024 → T025.
- **Fase 4 (US2)**: depende de la Fase 2. Su backend no depende de US1, pero comparte
  `report.model.js`, `reports.service.js`, `reports.routes.js` y `reports-security.test.js`, así que
  esos archivos se tocan en orden de ID. El frontend (T037) depende de T024 (mismo archivo
  `Reports.jsx`) y de T010.
- **Fase 5 (US3)**: depende de la Fase 2 (T006 y T007). Es independiente de US1 y US2. T045 →
  T046 → T047. T045 agrega el filtro de cliente activo, también en `dashboard.model.js`, después
  de que T039 y T044 estén en rojo. T048 y T049 juntas (el dashboard cambia junto con sus pruebas). T050 → T051 →
  T052. T053 y T054 son independientes entre sí.
- **Fase 6 (US4)**: depende de US1 y US2 (T020, T034, T024 y T037). T064 → T065. T066, T067 y
  T068 en paralelo; T069 depende de las tres.
- **Fase 7 (US5)**: depende solo de la Fase 2 (índices). T073 → T074 → T075 → T076. Es
  independiente de los reportes; T072 depende de que existan las rutas de US1 y US2.
- **Fase 8 (US6)**: independiente de las demás historias; puede hacerse en cualquier momento después
  de la Fase 2.
- **Fase 9**: depende de todas las historias.

### Dentro de cada historia

- Primero las pruebas, comprobadas en rojo (principio II). Después modelo, servicio, ruta y
  controlador, y al final el frontend.
- Las tareas que tocan el mismo archivo (`report.model.js`, `reports.service.js`,
  `reports.routes.js`, `Reports.jsx` y `Reports.test.jsx`) van en orden de ID.

### Oportunidades de paralelismo

- **Fase 2**: T005, T006, T008 y T010 (archivos distintos).
- **US1**: T018 en paralelo con las pruebas de `reports-financial.test.js`; T022 y T023 en paralelo
  con el backend.
- **US2**: T032 en paralelo con las pruebas de `reports-access.test.js`.
- **US3**: T050 en paralelo con el backend; T053 y T054.
- **US4**: T060, T061 y T062; después T066, T067 y T068.
- **US5**: T072 en paralelo con T070 y T071.
- **US6**: T079 y T080.
- **Fase 9**: T082, T083, T088 y T089.
- Después de la Fase 2, **US3, US5 y US6 pueden avanzar en paralelo con US1 y US2**, porque tocan
  archivos distintos.

---

## Ejemplo de paralelismo: historia 4

```bash
# En paralelo, después de US1 y US2:
Tarea: "T060 Agregar prueba de permisos de exportación en backend/tests/reports-security.test.js"
Tarea: "T061 Crear frontend/src/tests/csv.test.js"
Tarea: "T062 Crear frontend/src/tests/reportPdf.test.js"

# Después, también en paralelo:
Tarea: "T066 Crear frontend/src/utils/csv.js"
Tarea: "T067 Crear frontend/src/utils/download.js"
Tarea: "T068 Crear frontend/src/utils/reportPdf.js"

# En secuencia (mismo archivo o dependencia):
T055 → T056 → T057 → T058 → T059 (reports-export.test.js) → T064 → T065 → T069
```

---

## Estrategia de implementación

### Primero el MVP (historia 1)

1. Fases 1 y 2.
2. Fase 3 (US1): el reporte financiero funciona en pantalla. **Detenerse y validar** con la sección
   3.1 del quickstart (pasos 1 a 3 y 6 a 9).

US1 sola ya resuelve la necesidad principal del sprint: auditar las finanzas por periodo.

### Entrega incremental

3. Fase 4 (US2): reporte de accesos y horas pico.
4. Fase 5 (US3): alertas de vencimiento y dashboard alineado. Puede adelantarse, porque no depende
   de US1 ni de US2.
5. Fase 6 (US4): exportación a PDF y CSV.
6. Fase 7 (US5): caché de rostros; cumple los 200 ms.
7. Fase 8 (US6): despliegue documentado.
8. Fase 9: pulido y validación final.

### Grupos de commit (principio VII)

Un commit por grupo de tareas, con los IDs en el mensaje y `npm test` en verde antes de cada commit
de implementación:

| Grupo | Ejemplo de mensaje |
|-------|--------------------|
| T001-T002 | `chore(frontend): agregar jspdf y jspdf-autotable (T001-T002)` |
| T003-T010 | `feat(reports): agregar índices 007, auditoría y base de reportes (T003-T010)` |
| T011-T021 | `feat(reports): calcular el reporte financiero de ingresos (T011-T021)` |
| T022-T025 | `feat(frontend): agregar pantalla de reportes con ingresos (T022-T025)` |
| T026-T035 | `feat(reports): calcular el reporte de accesos y horas pico (T026-T035)` |
| T036-T037 | `feat(frontend): agregar pestaña de accesos en reportes (T036-T037)` |
| T038-T049 | `feat(memberships): listar membresías por vencer y alinear el dashboard (T038-T049)` |
| T050-T054 | `feat(frontend): mostrar alertas de vencimiento y resaltar membresías (T050-T054)` |
| T055-T065 | `feat(reports): exportar reportes con auditoría y límites (T055-T065)` |
| T066-T069 | `feat(frontend): generar PDF y CSV de los reportes en el navegador (T066-T069)` |
| T070-T076 | `feat(faces): agregar caché de rostros activos para el acceso (T070-T076)` |
| T077-T081 | `docs(deploy): documentar variables y pasos de despliegue (T077-T081)` |
| T082-T089 | `test(reports): validar seguridad, rendimiento y quickstart (T082-T089)` |

El grupo T070-T076 usa `feat` y no `perf` porque `AGENTS.md` no permite `perf`, y la caché cumple un
requisito nuevo (FR-012). El grupo T077-T081 incluye pruebas, pero su cambio principal es la
documentación de despliegue.
