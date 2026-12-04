# Rediseño GymAccess 2.0: diagnóstico de la FASE 1

Fecha: 2 de diciembre de 2026. Rama: `feature/gymaccess-redesign`, creada desde `main` (`24e8691`, con la paleta rojo y negro CC-02 ya fusionada).

Planes: `rediseno-gymaccess-2.md` y `rediseno-complemento.md`. Si dicen cosas distintas, manda el complemento.

## Estado inicial

- `npm test`: 28 archivos y **134 pruebas en verde**. Es el mínimo que debe mantenerse.
- `npm run build`: sin errores. Solo avisa que `human.esm` (1,58 MB) y `jspdf` superan los 500 kB. Ese aviso ya existía y no cambia con el rediseño.
- Dependencias: React 19, React Router 7, Vite 6, Vitest 3, `@vladmandic/human`, `jspdf` y `jspdf-autotable`. No hay librerías de interfaz y no se agregará ninguna.
- Estilos: un solo `src/styles/global.css` de 1 189 líneas. Tiene 10 reglas con `backdrop-filter` o bordes en cápsula que el plan pide quitar.
- `index.html` tiene el título "Gimnasio — Sistema de gestión" y no tiene favicon.

## Mapa de cambios por fase

| Fase | Archivos principales |
|---|---|
| 2. Sistema de diseño | `global.css` (variables, botones, inputs, tarjetas, tablas y estados), `StatusBadge`, `Message`, `ConfirmDialog`, `ReasonDialog`, `Pagination`, `StatCard`, `BarChart` y `ExportButtons` |
| 3. Navegación | `Layout.jsx` y `Navbar.jsx`, que pasa a menú lateral. Se conservan `getMenu()` y `roleLabel()`, y los menús por rol de `App.jsx` no cambian |
| 4. Pantallas principales | `Login.jsx`, `Dashboard.jsx`, `Reports.jsx`, `FinancialReport.jsx`, `AccessReport.jsx`, `index.html` y `public/favicon.svg` |
| 5. Módulos | `Users`, `Clients`, `ClientDetail`, `MembershipTypes`, `Payments`, `Debts`, `Classes`, los formularios y `Profile` |
| 6. Funciones especiales | `AccessStation`, `Accesses`, `FaceRegister`, `Schedule`, `SessionDetail`, `Training`, `PrivacyNotice`, `PrivacyAcceptance` y `NotFound`. **No se tocan** `CameraView` ni `src/face/` |

## Riesgos detectados

1. **Pruebas atadas al menú superior** (`Navigation.test.jsx`). Cinco pruebas revisan la clase `.navbar`, la variable `--navbar-offset` y reglas CSS exactas: `flex-wrap: wrap` en `.navbar-links` y los puntos de corte de 1280, 1699 y 820 px. Al cambiar a menú lateral, esas reglas dejan de tener sentido. En la FASE 3 se reescribirán para verificar el comportamiento equivalente: ninguna opción del menú queda oculta, el menú se puede abrir y cerrar en móvil y el contenido no queda debajo del menú. No se borran verificaciones sin reemplazarlas, y te lo consultaré antes.
2. **Marca en el login.** `Login.jsx` dice "ACCESS GYM" y "Iniciar sesión en Access Gym". Las pruebas de login buscan etiquetas y botones, no la marca, así que el cambio a GymAccess no las rompe.
3. **Pruebas que buscan estructura.** `rect.bar` en `BarChart`, `tbody tr` en reportes, `main b` en el aviso, el enlace del pie (`contentinfo`), la clase `active` en el enlace activo y textos como "Acceso restringido" o "Módulo en preparación". Hay que conservar esas clases, roles y textos.
4. **Contraste.** Con los fondos nuevos (`#222630` y `#292E39`), el rojo `#DC2626` y los colores de estado no sirven para texto. Se usarán las variables `-text` del complemento.
5. **Datos del Dashboard.** La API `/dashboard` entrega `clientes` (activos e inactivos), `membresias` (vigentes, vencidas y por vencer), `pagos.ingresos`, `adeudo_total`, `accesos` (autorizados y rechazados), `tendencia` por día (ingresos, autorizados y rechazados), `por_vencer` y `rechazos_recientes`. Solo se mostrará eso.

## Pendientes para una versión futura

Funciones del plan que la API no entrega hoy. No se agregarán ni se simularán; la lista se completará en las siguientes fases:

- "Nuevos clientes" y "Renovaciones" como actividad reciente en el Dashboard.
- "Historial de accesos del cliente" en el detalle del cliente.
- "Recordar sesión" y la recuperación de contraseña en el login.
- Buscador global y notificaciones en la barra superior.
