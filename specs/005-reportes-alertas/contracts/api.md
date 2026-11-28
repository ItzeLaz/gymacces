# Contrato de la API REST: Reportes y alertas de vencimiento

Base: `http://localhost:3000/api`. Se mantienen las convenciones de las features anteriores
(`specs/002-membresias-pagos-acceso/contracts/api.md` y `specs/004-reservas-clases/contracts/api.md`):

- JSON en UTF-8 y `Authorization: Bearer <token>` en todas las rutas.
- Respuestas `{ "data": ..., "meta"?: ... }` y errores `{ "error": { "code", "message", "details?" } }`.
- Códigos de error: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403),
  `NOT_FOUND` (404), `BUSINESS_RULE` (422) e `INTERNAL_ERROR` (500).
- Los errores de validación (400) llevan `details: [{ field, message }]` y el mensaje general
  "Revisa los datos marcados.".
- Fechas en `AAAA-MM-DD`; fecha y hora en ISO 8601; montos como texto con dos decimales (`"450.00"`).
- Los campos usan los nombres de [data-model.md](../data-model.md).
- Ninguna respuesta incluye `similitud`, descriptores, imágenes, contraseñas ni tokens (FR-011).

| Método y ruta | Roles | Auditoría |
|---|---|---|
| `GET /reports/financial` | administrador | `reporte.financiero.consultar` cuando `page = 1` |
| `GET /reports/financial/export` | administrador | `reporte.exportar` |
| `GET /reports/access` | administrador | No |
| `GET /reports/access/export` | administrador | `reporte.exportar` |
| `GET /memberships/expiring` | administrador, recepcionista | No |
| `GET /clients/:id/memberships` (cambia) | sin cambios | Sin cambios |
| `GET /dashboard` (cambia) | sin cambios | Sin cambios |

Los demás roles reciben `403 FORBIDDEN` con el mensaje existente del middleware `authorize`, y sin
datos del reporte.

---

## Parámetros comunes de los reportes

| Parámetro | Obligatorio | Validación y mensaje |
|---|---|---|
| `desde` | Sí | Fecha válida; si falta: "La fecha inicial es obligatoria."; si no es válida: "La fecha inicial debe ser una fecha válida con formato AAAA-MM-DD." |
| `hasta` | Sí | Igual, con "La fecha final ...". Si `desde > hasta`: "La fecha inicial no puede ser posterior a la fecha final.". Más de 366 días: "El periodo no puede ser mayor a un año." |
| `page` | No | Entero ≥ 1 (validador existente `paginationQuery`). Solo en los endpoints sin `/export` |
| `limit` | No | 1–100, 50 por defecto. Solo en los endpoints sin `/export` |
| `formato` | Sí, solo en `/export` | `pdf` o `csv`; si no: "El formato debe ser \"pdf\" o \"csv\"." |

---

## `GET /reports/financial`

**Parámetros propios**: `metodo_pago` (opcional): `efectivo`, `tarjeta` o `transferencia`; si no:
"El método de pago no es válido.".

**200**:

```json
{
  "data": {
    "periodo": { "desde": "2026-11-01", "hasta": "2026-11-27" },
    "filtros": { "metodo_pago": null },
    "total": "13500.00",
    "cantidad": 30,
    "por_metodo": [
      { "metodo_pago": "efectivo", "cantidad": 12, "total": "5400.00" },
      { "metodo_pago": "tarjeta", "cantidad": 10, "total": "4500.00" },
      { "metodo_pago": "transferencia", "cantidad": 8, "total": "3600.00" }
    ],
    "por_tipo": [
      { "id_tipo_membresia": 1, "tipo": "Mensual", "cantidad": 25, "total": "11250.00" },
      { "id_tipo_membresia": 3, "tipo": "Semanal", "cantidad": 5, "total": "2250.00" }
    ],
    "detalle": [
      {
        "id_pago": 812,
        "fecha_pago": "2026-11-27T10:32:00.000Z",
        "cliente": { "id_cliente": 15, "nombre": "José", "apellido": "Muñoz" },
        "tipo": "Mensual",
        "metodo_pago": "transferencia",
        "monto": "450.00"
      }
    ]
  },
  "meta": { "page": 1, "limit": 50, "total": 30 }
}
```

**Periodo sin ingresos**: `total: "0.00"`, `cantidad: 0`, `por_metodo` con los tres métodos en cero,
`por_tipo: []`, `detalle: []` y `meta.total: 0`. No es un error.

**Errores**: 400 (validación), 401 y 403.

---

## `GET /reports/financial/export`

Mismos parámetros que `GET /reports/financial` más `formato`, sin `page` ni `limit`.

**200**: el mismo `data` con el `detalle` completo, más:

```json
"meta": {
  "total": 30,
  "formato": "pdf",
  "generado_en": "2026-11-27T18:05:11.000Z",
  "generado_por": { "id_usuario": 1, "nombre": "Administrador" },
  "incluye_detalle": true
}
```

- `formato=pdf` con más de 5 000 registros: `detalle: []` e `incluye_detalle: false`. El frontend
  agrega al PDF la nota "El detalle tiene N registros; descárgalo en CSV".
- `formato=csv` con más de 100 000 registros: **422** `BUSINESS_RULE`, "El reporte tiene demasiados
  registros para exportar. Reduce el periodo.", sin datos ni auditoría.
- Registra `reporte.exportar` en la auditoría antes de responder.

---

## `GET /reports/access`

**Parámetros propios**:
- `id_cliente` (opcional): entero ≥ 1; si no: "El cliente no es válido.". Si el cliente no existe:
  **404** "El cliente no existe.".
- `resultado` (opcional): `autorizado` o `rechazado`; si no: "El resultado debe ser \"autorizado\"
  o \"rechazado\"." (mismo mensaje que `GET /access`).

**200**:

```json
{
  "data": {
    "periodo": { "desde": "2026-11-21", "hasta": "2026-11-27" },
    "filtros": { "id_cliente": null, "resultado": null },
    "totales": { "total": 420, "autorizados": 401, "rechazados": 19 },
    "rechazos_por_motivo": [
      { "motivo": "rostro_no_identificado", "cantidad": 7 },
      { "motivo": "cliente_inactivo", "cantidad": 0 },
      { "motivo": "sin_membresia_vigente", "cantidad": 3 },
      { "motivo": "membresia_vencida", "cantidad": 8 },
      { "motivo": "membresia_suspendida", "cantidad": 1 },
      { "motivo": "membresia_cancelada", "cantidad": 0 }
    ],
    "por_hora": [
      { "hora": 0, "cantidad": 0, "pico": false },
      { "hora": 7, "cantidad": 64, "pico": true },
      { "hora": 23, "cantidad": 0, "pico": false }
    ],
    "detalle": [
      {
        "id_acceso": 9123,
        "fecha_hora": "2026-11-27T19:02:44.120Z",
        "cliente": null,
        "resultado": "rechazado",
        "motivo": "rostro_no_identificado"
      }
    ]
  },
  "meta": { "page": 1, "limit": 50, "total": 420 }
}
```

- `por_hora` siempre tiene 24 elementos (`hora` de 0 a 23); el ejemplo está abreviado.
- `pico` es `true` en todas las franjas empatadas en el máximo, y `false` en todas si no hay
  accesos.
- **Periodo sin accesos**: totales en 0, los 6 motivos en 0, 24 franjas en 0 sin pico y
  `detalle: []`.

**Errores**: 400, 401, 403 y 404.

## `GET /reports/access/export`

Igual que `GET /reports/financial/export` (mismos `formato`, `meta`, límites y auditoría), con los
parámetros de `GET /reports/access`.

---

## `GET /memberships/expiring`

**Roles**: administrador y recepcionista. El entrenador y el cliente reciben 403.

**Parámetros**: ninguno. "Hoy" se calcula con `APP_TIMEZONE`.

**200**:

```json
{
  "data": [
    {
      "id_cliente": 15,
      "id_membresia": 230,
      "nombre": "José",
      "apellido": "Muñoz",
      "telefono": "5512345678",
      "tipo": "Mensual",
      "fecha_fin": "2026-11-27",
      "dias_restantes": 0
    }
  ],
  "meta": { "ventana_dias": 5, "hoy": "2026-11-27" }
}
```

- La definición de membresía por vencer y el orden están en
  [data-model.md, sección 3.6](../data-model.md#36-alerta-de-vencimiento-membresía-por-vencer).
- Sin alertas: `data: []`. El frontend muestra "No hay membresías por vencer en los próximos 5
  días".
- La ruta se declara antes de `/:id/status` en `memberships.routes.js`.

---

## Cambios en endpoints existentes

### `GET /clients/:id/memberships`

Cada membresía agrega `por_vencer` (booleano) y `dias_restantes` (entero de 0 a 5 o `null`)
([data-model 3.7](../data-model.md#37-vista-de-membresía-ampliada)). Los demás campos no cambian.

### `GET /dashboard`

- `membresias.por_vencer` y la lista `por_vencer` usan la definición única de 0 a 5 días (FR-016).
- La lista sigue limitada a 20 elementos y conserva sus campos.
- Para cualquier fecha, `membresias.por_vencer` es igual al número de clientes distintos que
  devuelve `GET /memberships/expiring` (historia 3, criterio 12).
- La lista `por_vencer` son los primeros 20 elementos de `GET /memberships/expiring`, en el mismo
  orden (historia 3, criterio 13).

### `POST /access/attempts`

El contrato no cambia. Solo cambia el tiempo de respuesta: menos de 200 ms en el percentil 95 con
1 000 rostros activos, medido en el servidor (FR-012 y SC-006).
