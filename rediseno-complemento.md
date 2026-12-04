# COMPLEMENTO DEL REDISEÑO GYMACCESS 2.0

Este archivo ajusta `rediseno-gymaccess-2.md`. Si los dos archivos dicen cosas distintas, manda este.

---

## A. REGLA PRINCIPAL: TRABAJAR POR FASES Y DETENERSE

- Trabaja una fase a la vez.
- Al terminar cada fase:
  1. Corre `npm test` y `npm run build` en `frontend/`.
  2. Haz commit en la rama `feature/gymaccess-redesign`.
  3. Muéstrame un resumen corto: qué cambió, qué archivos tocaste y el resultado de las pruebas.
  4. **DETENTE.** No pases a la siguiente fase hasta que yo escriba "sigue".
- Si algo falla o no está claro, pregúntame. No borres pruebas para que pasen.
- **No fusiones nada a `main`** hasta que yo lo pida al final. Mientras tanto, la app publicada no cambia.

## B. CORRECCIONES DE COLOR (CONTRASTE)

Revisé la paleta propuesta contra los fondos nuevos.

- **El rojo `#DC2626` sirve de fondo** (texto blanco encima: 4.8:1). **No sirve como texto**: sobre `--bg-card #222630` solo da 3.1:1 y sobre `--bg-elevated` 2.8:1.
- **`--color-error #EF4444` e `--color-info #3B82F6` tampoco sirven como texto** sobre tarjetas: dan 4.0:1 y 4.1:1.

Agrega estas variables y úsalas siempre que el color vaya en **texto**:

```css
--accent-text: #F87171;   /* texto o enlace rojo: 5.5:1 sobre --bg-card y 4.9:1 sobre --bg-elevated */
--color-error-text: #FCA5A5;
--color-info-text: #93C5FD;
--color-success-text: #86EFAC;
--color-warning-text: #FCD34D;
```

Para fondos de estado, usa versiones tenues, por ejemplo `rgba(34, 197, 94, 0.15)` para éxito, con el texto claro encima.

Como el acento también es rojo:
- Los botones de borrar (`.btn-danger`) deben distinguirse por **forma y texto**, no solo por color. Por ejemplo, botón de contorno con ícono de bote de basura.
- El estado "rechazado/vencido" debe llevar ícono o texto, además del rojo.

## C. DATOS REALES: NO INVENTAR

El rediseño es solo visual: no se toca el backend ni la API. Por eso, en el Dashboard, Reportes y Detalle del cliente:

- **Muestra solo información que la API ya entrega hoy.** Revisa `frontend/src/api/` y lo que ya consume cada página.
- **Si algo del plan no existe en la API, NO lo agregues ni lo simules.** Por ejemplo: "Evolución de ingresos", "Nuevos clientes", "Renovaciones", "Historial de accesos del cliente" o "Recordar sesión". Anótalo en una lista de "pendientes para una versión futura" y avísame.
- No pongas buscador, campana de notificaciones ni botones que no hagan nada.
- Sin números de ejemplo. Si no hay datos, muestra un estado vacío claro, como "Aún no hay pagos registrados".

## D. NOMBRE Y MARCA

- El nombre oficial es **GymAccess**. Hoy el login dice "ACCESS GYM" y "Iniciar sesión en Access Gym": unifícalo a GymAccess.
- El `<title>` de `index.html` debe ser "GymAccess — Control de acceso y gestión".
- Para el favicon, usa un SVG de mancuerna en rojo, el mismo ícono del menú.
- Si el texto del login cambia, actualiza las pruebas que lo buscan, sin quitar verificaciones.

## E. DETALLES PARA LAS FASES 6 Y 7

Las siete fases del archivo principal siguen igual. Solo agrega esto:

**FASE 6**
- Incluye también la página 404 (NotFound) y la pantalla de aceptación del aviso (PrivacyAcceptance).
- No toques la lógica de la cámara ni la carpeta `src/face/`.

**FASE 7**
1. `npm test` completo en verde, con la misma cantidad de pruebas o más, y `npm run build` sin errores.
2. Revisa en local (`npm run dev`) los cuatro roles en anchos de 1440, 1024, 768 y 375 px.
3. Navega con el teclado: Tab, Enter y Esc, con el foco visible.
4. En `docs/diseno.md`, agrega una sección "Rediseño 3: GymAccess 2.0" con las variables, los componentes y las decisiones tomadas. En `docs/backlog-pmi-gymaccess.md`, agrega la historia del rediseño.
5. Dame la lista de pendientes para una versión futura (punto C).
6. Abre el PR de `feature/gymaccess-redesign` a `main`, **pero no lo fusiones**. Espera a que yo lo revise.

## F. AL TERMINAR (lo hago yo con Claude en el chat)

- En Notion, Fase 4 > Control de cambios, se registra **CC-03 "Rediseño GymAccess 2.0"**.
- En Jira se agrega la historia del rediseño con sus horas.
