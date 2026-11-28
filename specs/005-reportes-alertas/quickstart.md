# Guía de validación: Reportes, alertas de vencimiento y optimización para despliegue

**Feature**: `005-reportes-alertas` | **Plan**: [plan.md](./plan.md)

Esta guía comprueba de extremo a extremo que la feature cumple el spec (principio II). Los
contratos están en [contracts/api.md](./contracts/api.md) y las reglas de cálculo en
[data-model.md](./data-model.md).

## 1. Requisitos previos

- MySQL 8 o MariaDB 10.4+ en ejecución (XAMPP), con `backend/.env` y `database/.env` configurados
  como en el `README.md`.
- La zona del servidor de base de datos coincide con `APP_TIMEZONE`: `SELECT NOW();` debe dar la
  hora local del gimnasio (research R-07).
- Dependencias instaladas, incluidas las nuevas del frontend (`jspdf` y `jspdf-autotable`):

```powershell
cd database; npm install; npm run db:migrate; npm run db:seed; cd ..
cd backend;  npm install; cd ..
cd frontend; npm install; cd ..
```

- La migración `007_reportes_indices.sql` queda registrada en `schema_migrations`.
- Usuarios de prueba: un administrador, un recepcionista, un entrenador y un cliente.

## 2. Pruebas automáticas

```powershell
cd backend;  npm test
cd frontend; npm test
```

Ambas deben pasar sin pruebas omitidas. Las pruebas nuevas, descritas en research R-10, cubren cada
criterio EARS de las historias 1 a 6. Destacan:

| Archivo | Qué comprueba |
|---|---|
| `backend/tests/reports-financial.test.js` | Historia 1, criterios 1 a 12 |
| `backend/tests/reports-access.test.js` | Historia 2, criterios 1 a 11 |
| `backend/tests/reports-security.test.js` | 403 para los roles distintos de administrador (SC-004) y ausencia de datos sensibles (FR-011) |
| `backend/tests/memberships-expiring.test.js` | Historia 3, incluida la igualdad con el dashboard (criterios 12 y 13) |
| `backend/tests/access-performance.test.js` | Percentil 95 < 200 ms con 1 000 rostros (SC-006) |
| `backend/tests/face-cache.test.js` | La caché se actualiza al registrar o desactivar un rostro |
| `backend/tests/reports-volume.test.js` | Reporte financiero del mes en < 2 s con el volumen de referencia (SC-001) |
| `backend/tests/env.test.js` | Arranque detenido con un mensaje en español si falta una variable |
| `frontend/src/tests/csv.test.js` | BOM, comillas, inyección de fórmulas y encabezados en español |
| `frontend/src/tests/reportPdf.test.js` | Encabezado "GymAccess", totales, tildes y límite de 5 000 filas |

## 3. Recorrido manual

### 3.1 Reporte financiero (historias 1 y 4)

1. Registra pagos del mes actual con los tres métodos y dos tipos de membresía, y anula uno.
2. Inicia sesión como administrador y abre **Reportes**:
   - El periodo propuesto es del día 1 del mes a hoy.
   - Pulsa **Generar reporte financiero**.
   - El total es la suma de los pagos no anulados. El pago anulado no aparece.
   - Los desgloses por método y por tipo suman el total.
3. Filtra por `tarjeta`: solo se ven los pagos con tarjeta.
4. Pulsa **Exportar PDF**:
   - Se descarga `reporte-ingresos_<desde>_<hasta>.pdf`.
   - Tiene el encabezado "GymAccess", el periodo, los filtros, la fecha de generación, tu nombre, los
     totales, los desgloses y el detalle.
   - Las tildes y eñes se ven bien.
5. Pulsa **Exportar CSV** y abre el archivo en Excel:
   - Las columnas están en español y los nombres con tildes se ven bien.
   - Hay una fila por pago, sin totales.
6. Elige un periodo sin pagos: totales en cero, "No hay registros para este periodo" y botones de
   exportación desactivados.
7. Elige una fecha inicial posterior a la final: aparece "La fecha inicial no puede ser posterior a la
   fecha final".
8. Elige un periodo de más de un año: aparece "El periodo no puede ser mayor a un año".
9. En la tabla `auditoria` hay un registro `reporte.financiero.consultar` y uno `reporte.exportar`
   por cada descarga.

### 3.2 Reporte de accesos (historias 2 y 4)

1. Registra intentos de acceso a distintas horas, incluidos rechazos por rostro no identificado y
   por membresía vencida.
2. Genera el reporte de la semana:
   - Los totales de autorizados y rechazados son correctos.
   - Aparecen los 6 motivos y las 24 franjas.
   - La franja con más accesos tiene la marca "Hora pico".
3. Filtra por un cliente: solo aparecen sus accesos y los "No identificado" desaparecen.
4. Exporta a PDF y a CSV y compara con la pantalla.
5. Comprueba que ni la pantalla ni los archivos muestran la similitud.

### 3.3 Alertas de vencimiento (historia 3)

1. Prepara clientes con membresías activas que vencen hoy, en 5 días y en 6 días, uno que ya
   renovó, uno suspendido y uno con el cliente inactivo.
2. Inicia sesión como recepcionista:
   - El panel "Alertas de vencimiento próximo" muestra solo los de hoy ("Vence hoy") y los de 5
     días, ordenados por fecha de fin, con teléfono y tipo.
3. Elige una alerta:
   - Se abre la ficha del cliente.
   - La membresía aparece en amarillo con la etiqueta "Por vencer".
   - Desde ahí se puede renovar.
4. Inicia sesión como administrador:
   - El mismo panel aparece arriba del dashboard.
   - El indicador "por vencer" del dashboard tiene el mismo número de clientes.
   - La lista "Membresías por vencer" del dashboard muestra las primeras alertas del panel (hasta
     20), en el mismo orden (historia 3, criterio 13).
5. Inicia sesión como entrenador: no aparece el panel y `GET /api/memberships/expiring` responde
   403.

### 3.4 Permisos (SC-004)

Con el token del recepcionista, del entrenador y del cliente, cada una de estas rutas debe responder
403:

- `GET /api/reports/financial?desde=2026-11-01&hasta=2026-11-27`
- `GET /api/reports/access?...`
- Las dos rutas `/export`.

El menú **Reportes** solo aparece para el administrador.

### 3.5 Rendimiento del acceso facial (historia 5)

1. Ejecuta `backend/tests/access-performance.test.js`. Debe reportar un percentil 95 menor a 200 ms
   con 1 000 rostros.
2. Con el backend en marcha, registra un rostro nuevo y preséntalo en la estación sin reiniciar el
   servidor: debe reconocerse (la caché se actualiza).

### 3.6 Base de datos desde cero (historia 5, criterio 4)

```powershell
cd database; npm run db:reset; cd ..\backend; npm test
```

Las migraciones 001 a 007 se aplican sin errores y todas las pruebas pasan. En
`information_schema.STATISTICS` aparecen `idx_membresias_estado_fin` e `idx_rostros_estado`.

### 3.7 Despliegue (historia 6)

1. En otra carpeta, sigue solo la sección "Despliegue" del `README.md`:
   - Variables de `.env.example`.
   - `npm run build` en `frontend/`.
   - `npm start` en `backend/` con `NODE_ENV=production`.
   - Servir `frontend/dist`.
2. Inicia sesión y genera un reporte.
3. Borra `JWT_SECRET` de `backend/.env` e inicia el backend:
   - Se detiene con el mensaje "Faltan variables de entorno obligatorias: JWT_SECRET...".
   - El mensaje no muestra ningún valor.
4. Provoca un error interno (por ejemplo, detén MySQL y consulta un reporte):
   - La respuesta es "Ocurrió un error inesperado. Intenta de nuevo más tarde."
   - No incluye trazas.

## 4. Criterios de éxito medidos a mano

| Criterio | Cómo medirlo |
|---|---|
| SC-003 | Cronometra la descarga del PDF y del CSV del mes con el volumen de referencia: menos de 5 s |
| SC-007 | Un recepcionista identifica, en menos de 10 s desde que abre la página principal, quién debe renovar esta semana |
| SC-008 | Una persona del equipo completa la sección 3.7 sin ayuda |

## 5. Resultados de validación

**Fecha**: 2026-11-28 · **Navegador**: Google Chrome · **Recorrido**: la autora, a mano (T087).

| Sección | Qué se comprobó | Resultado |
|---|---|---|
| 3.1 Reporte financiero | Reporte de ingresos generado; exportación a PDF; CSV abierto en Excel con tildes y eñes correctas | Aprobada |
| 3.1 Periodo vacío | Periodo sin registros: totales en cero y leyenda "No hay registros para este periodo" | Aprobada |
| 3.2 Reporte de accesos | Reporte de accesos con la hora pico marcada | Aprobada |
| 3.3 Alertas de vencimiento | Panel de alertas y resaltado amarillo "Por vencer" en la ficha del cliente | Aprobada |
| 3.4 Permisos | La recepcionista no ve la opción **Reportes** en el menú | Aprobada |

Hallazgo corregido durante la validación: con la opción **Reportes**, el menú flotante del
administrador pasaba a dos renglones y tapaba el título de la página. Desde 1280 px el menú se
compacta y cabe en una línea (comprobado en Chrome con 1280, 1366 y 1920 px), y el contenido se
desplaza según la altura real del menú también al redimensionar la ventana.

Pruebas automáticas al cerrar la feature: backend 292 aprobadas y frontend 111 aprobadas, sin
fallos ni pruebas omitidas.

No se registraron tiempos cronometrados de SC-001, SC-003, SC-007 ni SC-008 en este recorrido. Las
pruebas automáticas cubren la parte de la API: `reports-volume.test.js` (reportes del mes en menos
de 2 s con el volumen de referencia) y `access-performance.test.js` (p95 de 32 ms con 1 000
rostros).
