# Plan de implementación: Reportes, alertas de vencimiento y optimización para despliegue

**Rama**: `005-reportes-alertas` | **Fecha**: 2026-11-27 | **Especificación**: [spec.md](./spec.md)

**Entrada**: especificación de la feature en `specs/005-reportes-alertas/spec.md`, con la sesión de
clarificación del 2026-11-27.

## Resumen

Esta feature cierra el ciclo de desarrollo de GymAccess:

- **Reporte financiero** (administrador): ingresos de un periodo, desglosados por método de pago y
  por tipo de membresía, con detalle paginado.
- **Reporte de accesos** (administrador): autorizados y rechazados, rechazos por motivo, 24 franjas
  horarias con hora pico, y filtros por cliente y resultado.
- **Exportación** a PDF y CSV de ambos reportes, generada en el navegador.
- **Alertas de membresías por vencer** (de 0 a 5 días) para el administrador y la recepción, con una
  sola definición que también adopta el dashboard del Sprint 3.
- **Rendimiento del acceso facial**: menos de 200 ms por intento con 1 000 rostros.
- **Preparación para despliegue**: variables de entorno y comandos de compilación documentados.

**Enfoque técnico**:
- Router nuevo `/reports`, solo para el administrador, y endpoint `GET /memberships/expiring` para
  el administrador y la recepción (research R-06). Los totales y la hora pico se calculan en SQL
  dentro del backend.
- PDF con `jspdf` + `jspdf-autotable`, cargados bajo demanda, y CSV con una función propia; ambos se
  generan en el navegador (research R-04 y R-05). El backend audita cada exportación.
- **Hallazgo de la investigación**: hoy un intento de acceso tarda unos 770 ms con 1 000 rostros
  (lee y descifra 60 MB en cada intento). La optimización mínima es una caché en memoria de los
  rostros activos dentro de `faces.service.js`, con la que la comparación tarda unos 11 ms
  (research R-01 y R-02).
- Migración `007_reportes_indices.sql` con solo dos índices faltantes (research R-03).
- Definición única de "por vencer" en `utils/expiring.js` y `membership.model.js` (research R-08).

## Contexto técnico

**Lenguaje/versión**: JavaScript (ECMAScript 2022+) sobre Node.js 22 LTS o superior (verificado con
Node 24.21). ES Modules en `backend/`, `frontend/` y `database/`.

**Dependencias principales**:
- Backend: Express 5, `express-validator`, `mysql2`, `jsonwebtoken`, `bcrypt`, `helmet` y `cors`.
  Sin dependencias nuevas.
- Frontend: React 19, React Router 7, Vite 6 y `@vladmandic/human`. **Nuevas**: `jspdf` 4.2.1 y
  `jspdf-autotable` 5.0.9, ambas MIT (justificación en research R-05).

**Almacenamiento**: MySQL 8.0.16+ o MariaDB 10.4+ (XAMPP), InnoDB y `utf8mb4_unicode_ci`.
- Sin tablas ni columnas nuevas.
- Migración `007_reportes_indices.sql`: `idx_membresias_estado_fin` e `idx_rostros_estado`.
- Dos acciones nuevas en el catálogo de auditoría (data-model, sección 1).

**Pruebas**:
- Backend: `node:test` + `supertest` contra la base de pruebas, con una prueba por criterio EARS, más
  pruebas de rendimiento (SC-001 y SC-006), de la caché de rostros y del arranque sin variables
  (research R-10).
- Frontend: Vitest + Testing Library. Pruebas unitarias del CSV y del PDF y de las páginas nuevas.
- Recorrido manual en [quickstart.md](./quickstart.md).

**Plataforma objetivo**: navegadores de escritorio actuales del personal del gimnasio. El backend
corre en un solo proceso de Node.

**Tipo de proyecto**: aplicación web (frontend + backend + scripts de base de datos).

**Objetivos de rendimiento**:
- Reporte financiero del mes en < 2 s con el volumen de referencia (SC-001).
- Exportación en < 5 s (SC-003); el PDF limita su detalle a 5 000 filas, que se generan en unos
  2 s (research R-05).
- Intento de acceso facial en el servidor < 200 ms en el percentil 95 con 1 000 rostros (SC-006).

**Restricciones**:
- Ningún archivo exportado se guarda en el servidor (RN-S4-03).
- Las respuestas no incluyen similitud, descriptores ni secretos (FR-011).
- Permisos validados en el servidor (FR-001 y FR-008).
- Mensajes exactos del spec, en español.
- No se modifican las migraciones 001 a 006.

**Escala/alcance**:
- 5 endpoints nuevos y 3 existentes con cambios (`/dashboard`, `/clients/:id/memberships` y el
  tiempo de `/access/attempts`).
- 1 página nueva (`Reports.jsx`), 1 componente nuevo (`ExpiringAlerts.jsx`) y 3 utilidades nuevas
  del frontend (`csv.js`, `reportPdf.js` y `download.js`).
- Volumen de referencia: 1 000 clientes con rostro, 3 000 membresías, 10 000 pagos y 100 000
  accesos.

No queda ningún punto marcado como NEEDS CLARIFICATION.

## Verificación de la constitución

*COMPUERTA: debe cumplirse antes de la Fase 0 y revisarse de nuevo después de la Fase 1.*

Constitución v2.1.0.

| # | Principio | Cómo lo cumple el plan | Estado |
|---|-----------|------------------------|--------|
| I | Stack tecnológico fijo | Node + Express con ES Modules, MySQL/MariaDB con `mysql2`, React + Vite y API REST con JWT. Sin frameworks nuevos. Las dos dependencias nuevas del frontend (`jspdf` y `jspdf-autotable`) están justificadas en research R-05, con las alternativas descartadas y mediciones. | ✅ Justificado |
| II | Pruebas obligatorias | Cada criterio EARS tiene una prueba automática (research R-10). Se actualizan las pruebas del dashboard afectadas por FR-016. `npm test` del backend y del frontend debe pasar antes de cada commit de implementación. | ✅ |
| III | Seguridad | `authorize(ROLES.ADMIN)` en todo `/reports` y `authorize(ADMIN, RECEPTIONIST)` en `/memberships/expiring`. `express-validator` en todos los parámetros y consultas parametrizadas. La caché de rostros es privada del módulo y no sale del backend (research R-02). El CSV neutraliza la inyección de fórmulas. No hay secretos nuevos. | ✅ |
| IV | Manejo de datos y migraciones | La migración nueva `007_reportes_indices.sql` solo agrega índices. No se toca ninguna migración aplicada. La base se reconstruye desde cero con 001 a 007 (quickstart 3.6). | ✅ |
| V | Estilo de código | Capas ruta → controlador → servicio → modelo y validadores, como en las features anteriores. Identificadores en inglés y mensajes, comentarios y nombres de prueba en español. | ✅ |
| VI | Requisitos en EARS | Todos los criterios del spec están en EARS, incluidos los criterios 12 y 13 de la historia 4 que agregó este plan. Cada uno se traduce en una prueba. | ✅ |
| VII | Trazabilidad | Un commit por paso de Spec Kit (`spec`, `clarify` y `plan` ya hechos) y uno por grupo de tareas, citando sus IDs. Sin squash ni force-push. | ✅ |
| VIII | Alcance, MVP y fuente de verdad | Los reportes están en el MVP (sección 7.9 del contexto maestro y US-G17). Las alertas amplían la consulta de membresías (7.4). Nada fuera de alcance: no hay correos, pagos en línea, gráficas nuevas ni hosting. `docs/sprint-4-reportes.md` registra las decisiones del clarify. | ✅ |
| IX | Arquitectura con responsabilidades separadas | Sin carpetas nuevas en la raíz. Los cálculos de los reportes y de "por vencer" están en el backend; el frontend solo da formato y genera los archivos. Los módulos de reconocimiento facial y de control de acceso siguen separados: la caché vive en `faces.service.js`. | ✅ |
| X | Roles y permisos | Reportes: solo el administrador. Alertas: el administrador y el recepcionista. El entrenador y el cliente no tienen acceso (403). El entrenador conserva la consulta de accesos del Sprint 2. | ✅ |
| XI | Integridad de las reglas de negocio | Los pagos anulados no cuentan como ingreso. No se modifica ni se elimina ningún registro: los reportes son de solo lectura. Las reglas de acceso no cambian; solo su tiempo de respuesta. | ✅ |
| XII | Reconocimiento facial y control de acceso | El umbral, el margen y la decisión no cambian. La caché solo evita releer y descifrar en cada intento. El reporte de accesos no muestra la similitud. | ✅ |
| XIII | API y manejo de errores | JSON, códigos 400, 401, 403, 404 y 422 del contrato existente, y manejador central de errores. Sin trazas en producción (historia 6, criterio 3). | ✅ |
| XIV | UX/UI profesional y sencilla | Mismo tema y componentes (`Message`, `Pagination`, `StatusBadge`, `StatCard`). Los estados vacíos tienen leyenda. El aviso "Por vencer" usa texto además del color amarillo. La hora pico se marca con texto. | ✅ |

**Resultado de la compuerta (antes de la Fase 0)**: aprobada; no hay violaciones sin justificar.

**Revisión después de la Fase 1**: aprobada. El diseño agregó tres decisiones que se verificaron
contra la constitución:

1. La caché de rostros (principio III): los descriptores no salen del backend y la prueba
   `biometric-exposure.test.js` sigue vigente.
2. El límite de 5 000 filas del PDF (principio VI): se escribió en EARS en el spec, como criterios 12
   y 13 de la historia 4.
3. La exclusión de clientes inactivos en el "por vencer" del dashboard (principio XI): es más
   estricta que la del Sprint 3 y consistente con la historia 3, criterio 7.

### Cambios que afectan a features anteriores

| Feature | Cambio | Motivo |
|---|---|---|
| 003 dashboard | La ventana "por vencer" pasa de 0–6 a 0–5 días y excluye a los clientes inactivos. El texto cambia a "En los próximos 5 días". Se actualizan `dashboard.test.js` y `Dashboard.test.jsx`. | FR-016 (clarify 2026-11-27) y research R-08 |
| 002 acceso facial | `identify()` usa una caché en memoria. `registerFace()` y `deactivateFace()` la actualizan. | FR-012 y research R-02 |
| 002 membresías | `GET /clients/:id/memberships` agrega `por_vencer` y `dias_restantes`. | FR-009 y research R-09 |

Al cerrar la feature, la documentación de `docs/` (contexto maestro, sección 18, "Formato de los
reportes" y "Formato de exportación") DEBE marcar esas decisiones como resueltas (principio VIII).

## Estructura del proyecto

### Documentación (esta feature)

```text
specs/005-reportes-alertas/
├── spec.md              # Especificación (/speckit-specify y /speckit-clarify)
├── plan.md              # Este archivo (/speckit-plan)
├── research.md          # Fase 0 (/speckit-plan)
├── data-model.md        # Fase 1 (/speckit-plan)
├── quickstart.md        # Fase 1 (/speckit-plan)
├── contracts/
│   └── api.md           # Fase 1 (/speckit-plan)
├── checklists/
│   └── requirements.md  # Lista de verificación de calidad del spec
└── tasks.md             # Fase 2 (/speckit-tasks; no lo crea /speckit-plan)
```

### Código fuente (raíz del repositorio)

```text
database/
└── migrations/
    └── 007_reportes_indices.sql          # NUEVO: 2 índices (research R-03)

backend/
├── .env.example                          # CAMBIA: notas de producción (R-11)
├── src/
│   ├── server.js                         # CAMBIA: precarga la caché de rostros (R-02)
│   ├── routes/
│   │   ├── index.js                      # CAMBIA: monta /reports
│   │   ├── reports.routes.js             # NUEVO
│   │   └── memberships.routes.js         # CAMBIA: GET /expiring
│   ├── controllers/
│   │   ├── reports.controller.js         # NUEVO
│   │   └── memberships.controller.js     # CAMBIA: expiring
│   ├── services/
│   │   ├── reports.service.js            # NUEVO: totales, franjas, hora pico, límites, auditoría
│   │   ├── memberships.service.js        # CAMBIA: listExpiring, por_vencer en la vista
│   │   ├── dashboard.service.js          # CAMBIA: usa EXPIRING_WINDOW_DAYS = 5
│   │   ├── faces.service.js              # CAMBIA: caché en memoria
│   │   └── audit.service.js              # CAMBIA: 2 acciones nuevas
│   ├── models/
│   │   ├── report.model.js               # NUEVO: consultas agregadas y de detalle
│   │   ├── membership.model.js           # CAMBIA: EXPIRING_WHERE y findExpiring
│   │   └── dashboard.model.js            # CAMBIA: importa EXPIRING_WHERE
│   ├── validators/
│   │   ├── reports.validator.js          # NUEVO: reportPeriodQuery, formato, filtros
│   │   └── memberships.validator.js      # sin cambios
│   └── utils/
│       └── expiring.js                   # NUEVO: EXPIRING_WINDOW_DAYS y daysLeft
└── tests/
    ├── reports-financial.test.js         # NUEVO
    ├── reports-access.test.js            # NUEVO
    ├── reports-security.test.js          # NUEVO
    ├── reports-volume.test.js            # NUEVO
    ├── memberships-expiring.test.js      # NUEVO
    ├── access-performance.test.js        # NUEVO
    ├── face-cache.test.js                # NUEVO
    ├── env.test.js                       # NUEVO
    ├── dashboard.test.js                 # CAMBIA: ventana de 5 días
    ├── database.test.js                  # CAMBIA: índices de 007
    └── helpers/db.js                     # CAMBIA: llama a clearFaceCache()

frontend/
├── .env.example                          # CAMBIA: VITE_API_URL se fija al compilar
├── package.json                          # CAMBIA: jspdf, jspdf-autotable
└── src/
    ├── App.jsx                           # CAMBIA: ruta /reports (ADMIN)
    ├── api/reports.js                    # NUEVO
    ├── api/memberships.js                # CAMBIA: getExpiring
    ├── pages/
    │   ├── Reports.jsx                   # NUEVO: pestañas Ingresos / Accesos
    │   ├── Home.jsx                      # CAMBIA: muestra ExpiringAlerts
    │   ├── Dashboard.jsx                 # CAMBIA: texto "5 días"
    │   └── Accesses.jsx                  # CAMBIA: importa las etiquetas compartidas
    ├── components/
    │   ├── ExpiringAlerts.jsx            # NUEVO
    │   ├── MembershipsSection.jsx        # CAMBIA: fila amarilla + "Por vencer"
    │   └── Navbar.jsx                    # CAMBIA: menú Reportes (ADMIN)
    ├── utils/
    │   ├── csv.js                        # NUEVO
    │   ├── reportPdf.js                  # NUEVO: import() dinámico de jspdf
    │   ├── download.js                   # NUEVO: Blob + enlace temporal
    │   └── accessReasons.js              # NUEVO: etiquetas de motivos (movidas de Accesses.jsx)
    ├── styles/                           # CAMBIA: clase .row-warning
    └── tests/
        ├── csv.test.js                   # NUEVO
        ├── reportPdf.test.js             # NUEVO
        ├── Reports.test.jsx              # NUEVO
        ├── ExpiringAlerts.test.jsx       # NUEVO
        └── Dashboard.test.jsx            # CAMBIA: texto "5 días"

README.md                                 # CAMBIA: sección "Despliegue" y "Reportes"
docs/sprint-4-reportes.md                 # CAMBIA: sección 9 con las decisiones (ya hecho en /speckit-plan)
docs/project-context.md                   # CAMBIA al cerrar: decisiones de formato resueltas
```

**Decisión de estructura**: se conserva la estructura `frontend/`, `backend/` y `database/` del
principio IX, con las capas existentes del backend. No se crean carpetas nuevas en la raíz ni en
`backend/src`.

## Seguimiento de complejidad

No hay violaciones de la constitución que justificar. Las decisiones con un costo que conviene dejar
a la vista son:

| Decisión | Por qué hace falta | Alternativa más simple descartada |
|---|---|---|
| Dependencias `jspdf` + `jspdf-autotable` (frontend) | Generar PDF con tablas de varias páginas sin guardar archivos en el servidor | `window.print()`: no garantiza el nombre ni el formato del archivo (research R-05) |
| Caché de rostros en memoria | Bajar de ~770 ms a ~11 ms la identificación con 1 000 rostros | Solo índices: no atacan la causa (research R-01 y R-02) |
| Límites de 5 000 filas (PDF) y 100 000 (CSV) | Mantener la exportación por debajo de 5 s (SC-003) y no saturar el navegador | Sin límite: un PDF de 10 000 filas tarda 5,7 s (research R-05) |
