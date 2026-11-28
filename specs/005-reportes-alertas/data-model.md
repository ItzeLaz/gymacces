# Modelo de datos (Fase 1): Reportes, alertas de vencimiento y optimización para despliegue

**Feature**: `005-reportes-alertas` | **Fecha**: 2026-11-27 | **Plan**: [plan.md](./plan.md)

Esta feature **no crea tablas ni columnas**. Los reportes y las alertas se calculan al consultar, a
partir de las tablas existentes. Los únicos cambios de estructura son dos índices
([research R-03](./research.md#r-03-índices-de-la-migración-007)).

---

## 1. Cambios en la base de datos

### Migración `database/migrations/007_reportes_indices.sql`

| Tabla | Índice | Columnas | Motivo |
|---|---|---|---|
| `membresias` | `idx_membresias_estado_fin` | `estado, fecha_fin` | Alertas y "por vencer" del dashboard (FR-008, FR-016) |
| `rostros` | `idx_rostros_estado` | `estado` | Carga de la caché de rostros activos (FR-012, RN-S4-04) |

- No se modifica ninguna migración entre 001 y 006 (FR-013, principio IV).
- Los demás índices que necesitan los reportes ya existen; la lista está en research R-03.

### Catálogo de auditoría (`backend/src/services/audit.service.js`)

Se agregan dos acciones a `AUDIT_ACTIONS`. La tabla `auditoria` no cambia.

| Constante | Valor de `accion` | `entidad` | `id_registro` | `descripcion` (ejemplo) |
|---|---|---|---|---|
| `REPORT_FINANCIAL_VIEW` | `reporte.financiero.consultar` | `reportes` | `0` | `Ingresos 2026-11-01 a 2026-11-30; método: todos` |
| `REPORT_EXPORT` | `reporte.exportar` | `reportes` | `0` | `Accesos PDF 2026-11-01 a 2026-11-30; cliente: 15; resultado: todos` |

La descripción nunca incluye montos, nombres de clientes ni datos biométricos (FR-011).

---

## 2. Tablas que se leen

| Tabla | Columnas usadas | Uso |
|---|---|---|
| `pagos` | `id_pago`, `id_cliente`, `id_membresia`, `monto`, `fecha_pago`, `metodo_pago`, `estado` | Reporte financiero (solo `estado = 'pagado'`) |
| `membresias` | `id_membresia`, `id_cliente`, `id_tipo_membresia`, `fecha_inicio`, `fecha_fin`, `estado` | Desglose por tipo, alertas y "por vencer" |
| `tipos_membresia` | `id_tipo_membresia`, `nombre` | Nombre del tipo en el desglose y en las alertas |
| `clientes` | `id_cliente`, `nombre`, `apellido`, `telefono`, `estado` | Detalle de reportes y alertas |
| `accesos` | `id_acceso`, `fecha_hora`, `id_cliente`, `resultado`, `motivo` | Reporte de accesos. **Nunca** `similitud` (FR-011) |
| `rostros` | `id_cliente`, `descriptor_cifrado`, `iv`, `auth_tag`, `version_modelo`, `estado` | Solo `faces.service.js`, para la caché (research R-02) |

---

## 3. Entidades calculadas

### 3.1 Periodo

| Campo | Tipo | Reglas |
|---|---|---|
| `desde` | fecha `AAAA-MM-DD` | Obligatoria. |
| `hasta` | fecha `AAAA-MM-DD` | Obligatoria. No anterior a `desde`. Puede ser posterior a hoy. |

Validación (FR-004), con los mensajes del spec:

| Condición | Mensaje |
|---|---|
| Falta una fecha | `La fecha inicial es obligatoria.` / `La fecha final es obligatoria.` |
| La fecha no es válida | `La fecha inicial debe ser una fecha válida con formato AAAA-MM-DD.` (igual para la final) |
| `desde > hasta` | `La fecha inicial no puede ser posterior a la fecha final.` |
| Más de 366 días (`daysBetween(desde, hasta) > 366`) | `El periodo no puede ser mayor a un año.` |

Valor propuesto en la pantalla: del día 1 del mes actual a hoy (historia 1, criterio 1).

Filtro SQL: `columna >= 'desde 00:00:00' AND columna < DATE_ADD('hasta', INTERVAL 1 DAY)`.

### 3.2 Ingreso

Un pago con `estado = 'pagado'` y `fecha_pago` dentro del periodo. Los pagos anulados
(`estado = 'cancelado'`) no cuentan en ningún total ni aparecen en el detalle (historia 1,
criterio 7). Un abono cuenta por su `monto`, en su propia fecha.

### 3.3 Reporte financiero

| Campo | Tipo | Cálculo |
|---|---|---|
| `periodo` | Periodo | Parámetros recibidos |
| `filtros.metodo_pago` | `efectivo` \| `tarjeta` \| `transferencia` \| `null` | Opcional |
| `total` | decimal en texto (`"1234.50"`) | `SUM(monto)` de los ingresos; `"0.00"` si no hay |
| `cantidad` | entero | `COUNT(*)` de los ingresos |
| `por_metodo[]` | `{ metodo_pago, cantidad, total }` | `GROUP BY metodo_pago`; siempre incluye los 3 métodos, en cero si no hay pagos (o solo el método filtrado) |
| `por_tipo[]` | `{ id_tipo_membresia, tipo, cantidad, total }` | `JOIN membresias, tipos_membresia`, `GROUP BY` el tipo; solo los tipos con pagos, ordenados por `total` descendente y nombre |
| `detalle[]` | `{ id_pago, fecha_pago, cliente: { id_cliente, nombre, apellido }, tipo, metodo_pago, monto }` | Orden `fecha_pago DESC, id_pago DESC` |

Los montos se suman en SQL (`DECIMAL`) y se devuelven con `formatAmount()` de `utils/money.js`, como
en el dashboard.

### 3.4 Reporte de accesos

| Campo | Tipo | Cálculo |
|---|---|---|
| `periodo` | Periodo | |
| `filtros.id_cliente` | entero \| `null` | Opcional; el cliente debe existir (404 `El cliente no existe.`) |
| `filtros.resultado` | `autorizado` \| `rechazado` \| `null` | Opcional |
| `totales` | `{ total, autorizados, rechazados }` | `COUNT` con `SUM(resultado = ...)` |
| `rechazos_por_motivo[]` | `{ motivo, cantidad }` | Los 6 motivos de `ACCESS_REASONS`, en cero si no hay. El frontend muestra la etiqueta en español con el mapa que hoy está en `Accesses.jsx`, que se mueve a `frontend/src/utils/accessReasons.js` para reutilizarlo |
| `por_hora[]` | `{ hora: 0..23, cantidad, pico }` | `GROUP BY HOUR(fecha_hora)`, completado a 24 elementos; `pico = true` en todas las franjas con el máximo cuando el máximo es mayor que 0. El frontend muestra la franja como `08:00–08:59` |
| `detalle[]` | `{ id_acceso, fecha_hora, cliente: { id_cliente, nombre, apellido } \| null, resultado, motivo }` | Orden `fecha_hora DESC, id_acceso DESC`; `cliente = null` se muestra como "No identificado" |

Los filtros de cliente y de resultado se aplican igual a los totales, los motivos, las franjas y el
detalle (historia 2, criterios 6 y 7). Al filtrar por un cliente, los accesos sin cliente quedan
fuera.

### 3.5 Detalle paginado y exportación

| Respuesta | `detalle` | `meta` |
|---|---|---|
| `GET /reports/<tipo>` | Una página (`limit` 1–100, 50 por defecto) | `{ page, limit, total }`, donde `total` es el número de registros del detalle |
| `GET /reports/<tipo>/export` | Todos los registros, hasta 100 000 | `{ total, formato, generado_en, generado_por: { id_usuario, nombre } }` |

Límites de exportación (historia 4, criterios 12 y 13):

| Registros del detalle | PDF | CSV |
|---|---|---|
| 0 | Botón desactivado | Botón desactivado |
| 1 a 5 000 | Encabezado, totales, desgloses y detalle | Detalle |
| 5 001 a 100 000 | Encabezado, totales y desgloses, sin detalle, con la nota "El detalle tiene N registros; descárgalo en CSV" | Detalle |
| Más de 100 000 | Igual que la fila anterior | Botón desactivado; `export?formato=csv` responde 422 `El reporte tiene demasiados registros para exportar. Reduce el periodo.` |

Con más de 5 000 registros, `export?formato=pdf` no devuelve el detalle (solo totales y `meta`),
para no transferir datos que no se van a usar.

### 3.6 Alerta de vencimiento (membresía por vencer)

Definición única para el panel de alertas, el resaltado de membresías y el dashboard (FR-008,
FR-016, research R-08):

- `membresias.estado = 'activa'`.
- `fecha_inicio <= hoy`.
- `fecha_fin BETWEEN hoy AND hoy + 5`, con `EXPIRING_WINDOW_DAYS = 5`.
- `clientes.estado = 'activo'`.
- No existe otra membresía del mismo cliente con `estado <> 'cancelada'` y
  `fecha_inicio > fecha_fin` de la que vence (es decir, el cliente no ha renovado).
- Una fila por cliente: si tiene dos membresías por vencer, se toma la de `fecha_fin` menor (y, en
  empate, la de `id_membresia` menor), con
  `ROW_NUMBER() OVER (PARTITION BY m.id_cliente ORDER BY m.fecha_fin, m.id_membresia) = 1` en una
  subconsulta. Un `GROUP BY` con `MIN(fecha_fin)` no sirve, porque no garantiza el `id_membresia` de
  esa fila.

| Campo | Tipo | Notas |
|---|---|---|
| `id_cliente` | entero | Enlace a la ficha del cliente (historia 3, criterio 11) |
| `id_membresia` | entero | |
| `nombre`, `apellido` | texto | |
| `telefono` | texto \| `null` | `null` se muestra como "Sin teléfono" |
| `tipo` | texto | Nombre del tipo de membresía |
| `fecha_fin` | fecha | |
| `dias_restantes` | entero 0–5 | `daysBetween(hoy, fecha_fin)`; 0 se muestra como "Vence hoy" |

Orden: `fecha_fin ASC, apellido ASC, id_cliente ASC` (historia 3, criterio 4). Sin límite de filas.
El dashboard conserva su lista de hasta 20.

### 3.7 Vista de membresía (ampliada)

`GET /clients/:id/memberships` agrega dos campos a cada membresía (research R-09):

| Campo | Tipo | Regla |
|---|---|---|
| `por_vencer` | booleano | `true` si la membresía cumple la definición de 3.6 |
| `dias_restantes` | entero \| `null` | De 0 a 5 cuando `por_vencer`; `null` en otro caso |

### 3.8 Caché de rostros (en memoria, no persistente)

Variable privada de `faces.service.js` (research R-02):

| Estado | Contenido | Transición |
|---|---|---|
| Vacía (`null`) | | Al arrancar las pruebas o tras `clearFaceCache()` |
| Cargada | `[{ id_cliente, muestras: number[3][1024] }]` de los rostros activos del modelo vigente | La primera llamada a `identify()` o `warmFaceCache()` la llena |
| Actualizada | | `registerFace()` reemplaza la entrada del cliente y `deactivateFace()` la quita, ambas después de confirmar la transacción |

Nunca se serializa, nunca se registra en logs y ninguna respuesta la incluye (FR-011, principio III).

---

## 4. Columnas de las exportaciones CSV

Los encabezados van en español y en este orden (historia 4, criterio 4):

**Reporte de ingresos**: `Fecha de pago`, `Cliente`, `Tipo de membresía`, `Método de pago`,
`Monto`.
- `Fecha de pago` en formato `AAAA-MM-DD HH:MM`.
- `Cliente` como "Nombre Apellido".
- `Monto` con punto decimal y sin símbolo, para que la hoja de cálculo lo sume.

**Reporte de accesos**: `Fecha y hora`, `Cliente`, `Resultado`, `Motivo de rechazo`.
- `Cliente` muestra "No identificado" cuando no hay cliente.
- `Resultado` es "Autorizado" o "Rechazado".
- `Motivo de rechazo` usa la etiqueta en español, vacía si el acceso fue autorizado.

**Nombres de archivo**: `reporte-ingresos_<desde>_<hasta>.<pdf|csv>` y
`reporte-accesos_<desde>_<hasta>.<pdf|csv>`.
