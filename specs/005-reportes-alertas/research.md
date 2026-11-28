# Investigación (Fase 0): Reportes, alertas de vencimiento y optimización para despliegue

**Feature**: `005-reportes-alertas` | **Fecha**: 2026-11-27 | **Plan**: [plan.md](./plan.md)

Cada decisión sigue el formato Decisión / Justificación / Alternativas. Las mediciones se hicieron en
el equipo de desarrollo (Windows 11, Node 24.21, MariaDB 10.4.27 de XAMPP). Los scripts de medición
no forman parte del repositorio.

---

## R-01. ¿Cabe la validación de acceso facial en 200 ms con 1 000 rostros?

**Decisión**: con el código actual **no cabe**. Hace falta la optimización de R-02.

**Cómo funciona hoy** (`backend/src/services/faces.service.js`, `identify`):

1. `faceModel.listActiveEncrypted()` lee todos los rostros activos. Cada fila trae 3 muestras de
   1 024 números en JSON cifrado con AES-256-GCM, unos 60 KB por cliente.
2. `decryptSamples()` descifra cada fila y hace `JSON.parse`.
3. `bestMatch()` calcula la similitud coseno contra las 3 muestras de cada cliente.
4. Después `decide()` consulta el cliente y su membresía vigente, `findRecentSame()` revisa
   duplicados y `accessModel.insert()` guarda el intento.

**Medición con 1 000 rostros** (12 repeticiones, se descartan las 2 primeras):

| Paso | Mediana | Máximo |
|---|---|---|
| Lectura de 1 000 filas de ~60 KB desde MariaDB (60,8 MB) | 356 ms | 449 ms |
| Descifrado + `JSON.parse` | 401 ms | 506 ms |
| Comparación coseno (`bestMatch` actual) | 11 ms | 13 ms |
| **Total de la identificación** | **~770 ms** | **~970 ms** |

La comparación en sí es barata. El costo está en leer, descifrar y parsear 60 MB **en cada
intento**. Los índices no ayudan: la consulta ya lee todas las filas activas, y lo pesado es su
tamaño.

Las consultas restantes del intento (cliente por llave primaria, membresía vigente con
`idx_membresias_cliente_estado`, duplicado con `idx_accesos_cliente_fecha` y la inserción) ya usan
índices y tardan unos pocos milisegundos en la base local.

**Alternativas consideradas**:
- Agregar índices: no ataca la causa, porque la consulta lee todas las filas activas a propósito.
- Comparar en el navegador: exigiría enviar los descriptores de todos los clientes al frontend, lo
  que viola el principio III y FR-030 del Sprint 2.

---

## R-02. Optimización mínima: caché en memoria de los rostros activos

**Decisión**: `faces.service.js` guarda en una variable del módulo la lista de candidatos ya
descifrados (`[{ id_cliente, muestras }]`, el mismo formato que hoy devuelve `loadCandidates`), y
`identify()` compara contra esa lista.

- **Carga**: la primera llamada a `identify()` carga la caché (~770 ms, una sola vez).
  `server.js` la precarga al arrancar (`warmFaceCache()`), fuera del modo de pruebas, para que el
  primer cliente del día no espere.
- **Actualización**: después de que la transacción confirma, `registerFace()` reemplaza la entrada
  del cliente y `deactivateFace()` la quita. No se recarga toda la lista.
- **Pruebas**: se exporta `clearFaceCache()`, y el helper de pruebas que limpia la base lo llama
  para que una prueba no vea rostros de otra.
- **Sin cambios**: el formato cifrado en la base, `faceMatching.js` (umbral y margen), la
  comprobación de rostro duplicado al registrar (sigue leyendo de la base dentro de su transacción,
  porque registrar es poco frecuente) y la respuesta de la estación.

**Medición con la caché**: la comparación de 1 000 rostros tarda 11 ms (mediana) con el código
actual de `bestMatch`. Con las consultas del intento (unos pocos milisegundos), el intento completo
queda muy por debajo de 200 ms. La prueba automática de R-10 lo comprueba.

**Justificación**:
- Es el cambio más pequeño que elimina los 750 ms de lectura y descifrado: una variable y tres
  puntos de actualización en un solo archivo.
- No necesita dependencias, migraciones ni cambios de formato.
- Memoria: 1 000 × 3 × 1 024 números ≈ 25 MB en el proceso de Node, aceptable.

**Seguridad (principio III)**: los descriptores descifrados ya existen en la memoria del proceso
durante cada intento, y la llave `FACE_DATA_KEY` también vive ahí. La caché no los expone fuera del
backend: es privada del módulo, no se exporta ni se registra en logs y ninguna respuesta la incluye.
`biometric-exposure.test.js` debe seguir pasando.

**Limitación conocida**: la caché es por proceso. GymAccess se ejecuta como un solo proceso de
backend; si en el futuro se ejecutan varios procesos, el rostro registrado en uno no se vería en
otro hasta reiniciarlo. Esto queda documentado en el `README.md` (sección de despliegue).

**Alternativas consideradas**:
- Guardar los descriptores como `Float32Array` binario en lugar de JSON (12 KB por muestra): reduce
  la lectura y el parseo, pero exige una migración de datos y volver a cifrar todos los rostros, y
  aun así leería unos 36 MB por intento. Más trabajo y menos ganancia que la caché.
- Caché con vectores normalizados en `Float32Array`: la comparación baja de 11 ms a 5 ms, pero
  cambia `faceMatching.js` y ya no hace falta para cumplir la meta.
- Índices vectoriales o servicios externos: fuera del stack (principio I).

---

## R-03. Índices de la migración 007

**Decisión**: la migración `database/migrations/007_reportes_indices.sql` agrega solo dos índices:

| Tabla | Índice nuevo | Consultas que lo usan |
|---|---|---|
| `membresias` | `idx_membresias_estado_fin (estado, fecha_fin)` | Alertas de vencimiento y "por vencer" del dashboard: `estado = 'activa' AND fecha_fin BETWEEN hoy AND hoy + 5`. |
| `rostros` | `idx_rostros_estado (estado)` | Carga de la caché de rostros activos (`WHERE estado = 'activo'`); cumple RN-S4-04 para la columna `estado`. |

**Índices que ya existen** (revisados en `information_schema.STATISTICS` de la base de desarrollo
con las migraciones 001 a 006 aplicadas) y que cubren el resto de las consultas:

| Tabla | Índices existentes | Uso en esta feature |
|---|---|---|
| `pagos` | `idx_pagos_fecha_estado (fecha_pago, estado)`, `idx_pagos_cliente_fecha`, `idx_pagos_membresia_estado`, llaves foráneas | Reporte financiero por periodo; el filtro de `metodo_pago` se aplica sobre las filas del rango. |
| `accesos` | `idx_accesos_fecha (fecha_hora)`, `idx_accesos_cliente_fecha`, `idx_accesos_resultado_fecha`, llaves foráneas | Reporte de accesos por periodo, por cliente y por resultado; detección de duplicados. |
| `membresias` | `idx_membresias_cliente_estado`, `idx_membresias_fecha_fin`, `fk_membresias_tipos`, `fk_membresias_creado_por` | Membresía vigente en el acceso y desglose por tipo. |
| `clientes` | `PRIMARY`, `idx_clientes_estado`, `idx_clientes_apellido_nombre` | Uniones y orden de las alertas. |
| `auditoria` | `idx_auditoria_usuario_fecha`, `idx_auditoria_entidad` | Registro de reportes y exportaciones. |

InnoDB ya creó automáticamente un índice para cada llave foránea, así que RN-S4-04 se cumple para
todas las llaves foráneas sin índices adicionales.

**Justificación**: el principio IV prohíbe modificar las migraciones 001 a 006, y el insumo del
sprint pide no duplicar índices. Un índice sobre `pagos.metodo_pago` no se justifica: el método es
un filtro opcional con tres valores y el rango de fechas ya reduce las filas.

**Formato**: `ALTER TABLE ... ADD KEY ...` como en la migración 005. No se usa `IF NOT EXISTS`
porque MySQL 8 no lo admite en `ADD KEY`; `schema_migrations` ya evita aplicar la migración dos
veces.

**Alternativas consideradas**: índice compuesto `pagos (estado, fecha_pago, metodo_pago)` para
cubrir la agregación. Se descarta porque con 10 000 pagos el índice existente basta (SC-001 lo
comprueba).

---

## R-04. PDF y CSV generados en el navegador

**Decisión**: el frontend genera ambos archivos. El backend solo entrega los datos completos del
reporte en un endpoint de exportación (`GET /reports/<tipo>/export`) que valida el rol y registra la
auditoría (FR-010).

- **PDF**: `jspdf` 4.2.1 + `jspdf-autotable` 5.0.9, cargados con `import()` dinámico solo al pulsar
  "Exportar PDF", para que no aumenten la carga inicial de la aplicación.
- **CSV**: función propia en `frontend/src/utils/csv.js`, sin dependencias:
  - Separador coma, fin de línea `\r\n` y comillas dobles en los campos que lo necesiten.
  - BOM UTF-8 (`﻿`) al inicio, para que Excel muestre tildes y eñes (historia 4, criterio 5).
  - Para evitar la inyección de fórmulas, se antepone `'` a los campos que empiezan con `=`, `+`,
    `-`, `@`, tabulador o retorno de carro.
- **Descarga**: `Blob` + `URL.createObjectURL` + un enlace temporal; se revoca la URL al terminar.

**Justificación**:
- RN-S4-03 y la historia 4 (criterio 9): ningún archivo pasa por el disco del servidor.
- Despliegue más simple: el backend no necesita fuentes, plantillas ni librerías de PDF.
- La auditoría sigue en el servidor, porque el navegador no puede obtener los datos completos sin
  pasar por el endpoint de exportación.

**Alternativas consideradas**:
- PDF en Express con `pdfkit` en streaming: tampoco guarda archivos, pero agrega una dependencia al
  backend y carga de CPU en el servidor.
- `pdfmake`: más pesado (incluye fuentes) y sin ventaja para tablas simples.

---

## R-05. Justificación de las dependencias nuevas (principio I)

**Decisión**: se agregan dos dependencias al **frontend** y ninguna al backend.

| Dependencia | Versión | Licencia | Por qué hace falta |
|---|---|---|---|
| `jspdf` | 4.2.1 | MIT | El navegador no tiene una API para crear PDF. Generar el formato a mano (objetos, fuentes, tablas de referencias cruzadas) no es razonable. |
| `jspdf-autotable` | 5.0.9 (peer `jspdf ^2 \|\| ^3 \|\| ^4`) | MIT | El detalle tiene cientos o miles de filas. Sin el plugin habría que programar a mano el salto de página, la repetición de encabezados y el ajuste de texto, unas 150 líneas difíciles de probar. El plugin pesa 229 KB sin empaquetar y no tiene dependencias propias. |

**Medición de jsPDF + autotable** (Node 24, 5 columnas, nombres con tildes y eñes):

| Filas de detalle | Tiempo | Páginas | Tamaño |
|---|---|---|---|
| 1 000 | 0,7 s | 30 | 1,0 MB |
| 5 000 | 2,0 s | 148 | 5,2 MB |
| 10 000 | 5,7 s | 295 | 10,4 MB |

**Consecuencia para el spec**: con más de 5 000 filas el PDF ya no cumple SC-003 (descarga en menos
de 5 s, sumando la consulta). Por eso se agregaron los criterios 12 y 13 de la historia 4 y la
precisión de FR-007:
- Con más de 5 000 registros, el PDF lleva encabezado, totales y desgloses, sin la tabla de detalle,
  y con una nota que remite al CSV.
- El CSV admite hasta 100 000 registros, el volumen de referencia de accesos.

**Fuentes**: las fuentes estándar de jsPDF (Helvetica, codificación WinAnsi) incluyen á, é, í, ó, ú,
ü, ñ, ¿ y ¡, así que no se incrustan fuentes. Una prueba de Vitest lo comprueba sobre el PDF
generado.

**Alternativas consideradas**: `window.print()` con una hoja de estilos de impresión, sin
dependencias. Se descarta porque no garantiza el nombre del archivo (historia 4, criterio 6), deja el
formato al navegador y exige que el usuario elija "Guardar como PDF".

---

## R-06. Diseño de la API de reportes

**Decisión**: un router nuevo `/reports`, solo para el administrador, más un endpoint de alertas en
el router existente `/memberships`. El contrato completo está en
[contracts/api.md](./contracts/api.md).

| Método y ruta | Roles | Uso |
|---|---|---|
| `GET /reports/financial` | administrador | Totales, desgloses y una página del detalle. |
| `GET /reports/financial/export` | administrador | Totales, desgloses y detalle completo; audita. |
| `GET /reports/access` | administrador | Totales, motivos, franjas, hora pico y una página del detalle. |
| `GET /reports/access/export` | administrador | Lo mismo con el detalle completo; audita. |
| `GET /memberships/expiring` | administrador, recepcionista | Alertas de vencimiento. |

- La ruta del insumo `/api/reports/financial` (sección 7.1) se conserva tal cual.
- Los totales, los desgloses y la hora pico se calculan en el backend (principio IX). El frontend
  solo muestra y da formato.
- La consulta del detalle está paginada (`page`, `limit` ≤ 100, 50 por defecto, FR-005). Los totales
  se calculan con consultas agregadas aparte, así que no dependen de la página.
- **Auditoría** (FR-010):
  - `GET /reports/financial` registra `reporte.financiero.consultar` solo cuando `page` es 1, es
    decir, al generar el reporte, y no al cambiar de página.
  - Cada `export` registra `reporte.exportar`, con el tipo, el formato y el periodo en la
    descripción.
  - Ambas acciones se agregan al catálogo `AUDIT_ACTIONS`, con `entidad = 'reportes'` e
    `id_registro = 0`, porque un reporte no tiene fila propia.
- **Validación del periodo**: un validador nuevo `reportPeriodQuery()` en
  `validators/reports.validator.js` exige las dos fechas y usa los mensajes exactos del spec ("La
  fecha inicial no puede ser posterior a la fecha final", "El periodo no puede ser mayor a un año").
  No se cambia `dateRangeQuery()` de `common.js`, porque otras pantallas usan sus mensajes actuales.

**Alternativas consideradas**:
- Un solo endpoint con `?export=true`: mezcla dos respuestas de forma distinta y complica la
  auditoría.
- Poner las alertas en `/dashboard`: ese router es solo del administrador y la recepción también las
  necesita.

---

## R-07. Horas pico y límites del día

**Decisión**:
- Las franjas se calculan con `HOUR(fecha_hora)` y `GROUP BY` en SQL. El servicio completa las 24
  franjas con cero (historia 2, criterio 3) y marca como `pico` todas las que empatan en el máximo,
  siempre que el máximo sea mayor que cero.
- Los periodos se filtran como `[desde 00:00:00, hasta + 1 día)`, igual que el dashboard
  (`IN_RANGE` de `dashboard.model.js`, research R-05 del Sprint 3).
- `accesos.fecha_hora` y `pagos.fecha_pago` toman la hora del servidor de base de datos. Como en
  R-05 del Sprint 3, se asume que el servidor local usa la misma zona que `APP_TIMEZONE`, así que
  `HOUR()` devuelve la hora local del gimnasio. Si no fuera así, las franjas se desplazarían; el
  quickstart incluye la verificación `SELECT NOW()`.
- "Hoy" se calcula con `today()` de `utils/dates.js` (`APP_TIMEZONE`).

**Alternativas consideradas**: calcular las franjas en Node a partir del detalle. Se descarta porque
obligaría a leer todas las filas aunque la pantalla solo muestre una página.

---

## R-08. Una sola definición de "por vencer" (FR-016)

**Decisión**: se crea `utils/expiring.js` con la constante `EXPIRING_WINDOW_DAYS = 5`, que usan el
dashboard y el servicio de alertas.

- La condición SQL `EXPIRING_WHERE` (membresía activa, `fecha_inicio <= hoy`,
  `fecha_fin BETWEEN hoy AND hoy + 5` y sin otra membresía posterior no cancelada) pasa de
  `dashboard.model.js` a `membership.model.js` y se agrega el filtro `clientes.estado = 'activo'`
  (historia 3, criterio 7). El dashboard la importa desde ahí.
- `dashboard.service.js` deja de definir `EXPIRING_WINDOW_DAYS = 6`.
- El texto del dashboard cambia de "En los próximos 7 días" a "En los próximos 5 días" en
  `frontend/src/pages/Dashboard.jsx`.
- Un cliente con dos membresías activas por vencer aparece una sola vez, con la que vence antes
  (casos límite): se numera cada membresía por cliente con
  `ROW_NUMBER() OVER (PARTITION BY m.id_cliente ORDER BY m.fecha_fin, m.id_membresia)` y se toma la
  fila 1, para obtener el `id_membresia` correcto (MariaDB 10.2+ y MySQL 8 lo admiten).
- **Pruebas afectadas**: `dashboard.test.js` (conteo `por_vencer: 3` y orden de la lista) se
  actualiza con datos de prueba en 5 y 6 días, y se agrega una prueba que compara el dashboard con
  `GET /memberships/expiring`: el conteo es igual al número de alertas y la lista son las primeras
  20 alertas en el mismo orden (historia 3, criterios 12 y 13).

**Diferencia con el Sprint 3 que se acepta**: el dashboard no excluía a los clientes inactivos. Con
la definición única los excluye, porque un cliente inactivo no puede entrar ni renovar en recepción.
Se documenta en el `plan.md`.

**Alternativas consideradas**: duplicar la consulta en el servicio de alertas. Se descarta porque
volvería a abrir la diferencia que el clarify cerró.

---

## R-09. Resaltado en el módulo de membresías

**Decisión**:
- El backend agrega `por_vencer` (booleano) y `dias_restantes` (entero o `null`) a la vista de cada
  membresía que devuelve `GET /clients/:id/memberships`. Ambos se calculan con la misma regla de
  R-08, en `memberships.service.js`.
- `frontend/src/components/MembershipsSection.jsx` (ficha del cliente) muestra esas filas con la
  clase CSS `row-warning` (fondo amarillo de alerta) y la etiqueta `StatusBadge` "Por vencer". El
  aviso no depende solo del color (FR-009).
- El panel "Alertas de vencimiento próximo" es un componente nuevo, `ExpiringAlerts.jsx`, que se
  muestra en `Home.jsx`:
  - Para la recepción, arriba de los accesos directos.
  - Para el administrador, arriba del dashboard, que hoy es su página de inicio.

**Justificación**: hoy no existe una lista global de membresías; la ruta `/memberships` del frontend
es el catálogo de tipos de membresía. El "módulo de membresías" que ve la recepción es la sección
de membresías de la ficha del cliente, donde además se inicia la renovación (historia 3,
criterio 11).

**Alternativas consideradas**: crear una página nueva con la lista global de membresías. Se descarta
porque es una pantalla que ninguna historia pide.

---

## R-10. Estrategia de pruebas

**Decisión**:
- **Backend (`node:test` + `supertest`)**:
  - `reports-financial.test.js`, `reports-access.test.js`, `reports-security.test.js` y
    `memberships-expiring.test.js`: una prueba por criterio EARS, con los mensajes exactos.
  - `reports-volume.test.js`: siembra el volumen de referencia y mide SC-001, con el mismo patrón de
    `dashboard-volume.test.js`.
  - `access-performance.test.js`: con 1 000 rostros sembrados, ejecuta 20 intentos después de
    calentar la caché y exige que el percentil 95 de la duración medida en el servidor sea menor a
    200 ms (SC-006).
  - `face-cache.test.js`: comprueba que, al registrar o desactivar un rostro, la siguiente
    identificación ya lo considera, sin reiniciar el servidor.
  - `database.test.js`: se amplía para comprobar que la migración 007 crea los dos índices.
  - `env.test.js`: arranca un proceso hijo sin una variable obligatoria y comprueba el mensaje en
    español, sin el valor (historia 6, criterio 2).
- **Frontend (Vitest + Testing Library)**:
  - `csv.test.js`: BOM, comillas, saltos de línea, inyección de fórmulas y encabezados en español.
  - `reportPdf.test.js`: el PDF contiene "GymAccess", el periodo y los totales; aplica el límite de
    5 000 filas; muestra tildes. Se genera con `compress: false` para poder leer el texto.
  - Páginas `Reports.jsx` y `ExpiringAlerts.jsx`: estados vacío, error y con datos, y botones de
    exportación desactivados.
- **Manual**: el recorrido de [quickstart.md](./quickstart.md).

---

## R-11. Preparación para despliegue

**Decisión**: cambios pequeños sobre lo que ya existe.
- `backend/src/config/env.js` ya detiene el arranque si falta una variable obligatoria y muestra su
  nombre en español, sin el valor. Se conserva y se agrega la prueba de R-10.
- `errorHandler.js` ya oculta las trazas en todas las respuestas (código `INTERNAL_ERROR`). Se
  agrega una prueba con `NODE_ENV=production` (historia 6, criterio 3).
- `backend/.env.example` documenta `NODE_ENV=production` y explica `CORS_ORIGIN` y `PORT` para
  producción. `frontend/.env.example` explica que `VITE_API_URL` se fija al compilar.
- El `README.md` gana una sección "Despliegue":
  1. `npm ci` en `database/`, `backend/` y `frontend/`.
  2. `npm run db:migrate` en `database/`.
  3. `npm run build` en `frontend/`.
  4. `npm start` en `backend/` con `NODE_ENV=production`.
  5. Servir `frontend/dist` con cualquier servidor estático.
  6. La limitación de un solo proceso del backend (R-02).
- No se elige servicio de hosting: está fuera de alcance según el spec.

**Alternativas consideradas**:
- Que Express sirva `frontend/dist`: mezcla las responsabilidades del principio IX y cambia la
  configuración de CORS.
- Docker: es una herramienta nueva que ninguna historia pide.
