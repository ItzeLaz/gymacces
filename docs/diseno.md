Reorganiza la estructura de navegación y rediseña la interfaz de la aplicación frontend (archivos styles.css, App.jsx, componentes de navegación y vistas) para que deje de mostrar todos los módulos agrupados en una sola página y adopte un diseño modular moderno Dark Fitness Luxury con menú superior flotante.

Sigue detenidamente estas especificaciones de UI/UX y arquitectura:

1. ARQUITECTURA DE NAVEGACIÓN Y RUTAS:
   - Crea un nuevo componente de navegación superior frontend/src/components/Navbar.jsx.
   - Modifica App.jsx para que cada módulo tenga su propia ruta independiente y limpia:
     * /dashboard -> Resumen operativo, estadísticas e indicadores clave (KPIs).
     * /users -> Gestión de usuarios y roles.
     * /clients -> Registro y consulta de clientes.
     * /memberships -> Tipos de membresías, asignación y renovación.
     * /payments -> Registro e historial de pagos.
     * /access -> Reconocimiento facial y control de acceso.
     * /training -> Gestión de entrenadores, asignaciones y rutinas.
   - El Navbar.jsx debe mostrarse fijo en la parte superior únicamente cuando el usuario esté autenticado.

2. DISEÑO DEL NAVBAR (Menú flotante en Cápsula / Pill Header):
   - Posición: position: fixed; top: 1.5rem; left: 50%; transform: translateX(-50%); z-index: 1000; width: 90%; max-width: 1100px;.
   - Estilo: background: rgba(22, 24, 30, 0.75); backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 9999px; padding: 0.75rem 1.75rem; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 30px rgba(0,0,0,0.5);.
   - Izquierda: Branding/Logo del gimnasio en texto grueso con icono deportivo.
   - Centro: Enlaces de navegación (Dashboard, Clientes, Membresías, Pagos, Acceso, Entrenamiento) con esquinas redondeadas (border-radius: 9999px). El enlace activo debe resaltar con fondo naranja o blanco brillante.
   - Derecha: Botón de "Cerrar Sesión" en estilo botón redondeado color naranja deportivo.

3. SISTEMA DE DISEÑO VISUAL (Dark Fitness & Warm Orange Accent):
   - Colores base (Variables CSS en :root):
     * --bg-dark: #0a0b0e (Negro antracita profundo).
     * --bg-card: rgba(255, 255, 255, 0.03) con backdrop-filter: blur(12px).
     * --accent-orange: #f05a24 (Naranja vibrante de alto contraste).
     * --accent-orange-glow: rgba(240, 90, 36, 0.35).
     * --text-primary: #ffffff.
     * --text-secondary: #9ca3af (Gris suave para subtítulos y etiquetas).
     * --border-light: rgba(255, 255, 255, 0.08).
   - Fondo de pantalla: Agrega un degradado radial sutil en el fondo general para simular iluminación cálida en la parte superior:
     background: radial-gradient(circle at 50% 0%, rgba(240, 90, 36, 0.12) 0%, #0a0b0e 65%); background-attachment: fixed;
   - Tarjetas, Tablas y Paneles:
     * border-radius: 20px; border: 1px solid var(--border-light); background: var(--bg-card); padding: 1.5rem;
     * Efecto hover en tarjetas e interactivos: transition: all 0.3s ease; transform: translateY(-3px); box-shadow: 0 12px 25px rgba(0,0,0,0.4);
   - Botones Primarios:
     * background: var(--accent-orange); color: #fff; font-weight: 600; border-radius: 9999px; padding: 0.65rem 1.5rem; border: none; box-shadow: 0 4px 15px var(--accent-orange-glow); cursor: pointer; transition: all 0.2s ease;

4. TIPOGRAFÍA Y ESPACIADO:
   - Importa la fuente @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'); en styles.css.
   - Ajusta el contenedor principal (main-content) con un margin-top: 110px para que el Navbar flotante no empape ni cubra los títulos de cada página.

Ejecuta la refactorización en los archivos de React y CSS, y verifica que el proyecto compile sin errores.

---

## Actualización del 2 de diciembre de 2026: paleta rojo y negro (cambio CC-02)

El acento naranja (#f05a24) de este rediseño se sustituyó por rojo, para que la app coincida con el sitio de Notion del proyecto (cambio CC-01). El fondo negro, la tipografía y la estructura no cambian. Variables actuales en `frontend/src/styles/global.css`:

| Variable | Valor | Uso |
|---|---|---|
| `--accent` | `#dc2626` | Botones primarios, enlace activo, bordes de foco y gráficas. Texto blanco encima: 4.8:1 |
| `--accent-hover` | `#b91c1c` | Botón primario al pasar el mouse |
| `--accent-text` | `#f05252` | Texto en rojo sobre fondo oscuro: 5.6:1 sobre `--bg-dark` |
| `--accent-glow`, `--accent-shadow`, `--accent-soft` | `rgba(220, 38, 38, 0.35 / 0.3 / 0.12)` | Brillos, sombras y fondos tenues |

Las variables `--accent-orange*` se renombraron a `--accent*`. Los encabezados de las tablas del PDF de reportes (`frontend/src/utils/reportPdf.js`) también pasan a rojo. Los botones de acciones destructivas conservan su estilo de contorno rosado claro con fondo tenue, distinto del botón principal rojo sólido.


---

## Rediseño 3: GymAccess 2.0 (diciembre de 2026)

Rediseño visual completo, hecho en 7 fases en la rama `feature/gymaccess-redesign`, según `rediseno-gymaccess-2.md` y `rediseno-complemento.md` (si dicen cosas distintas, manda el complemento). Solo cambia la presentación. No se tocaron:

- el backend ni la API;
- las rutas, la autenticación ni los permisos por rol;
- los cálculos de pagos y membresías ni la lógica de los reportes;
- el reconocimiento facial (`src/face/` y `CameraView`).

Toda la información viene de la API actual, sin datos de ejemplo ni botones sin función. El diagnóstico inicial está en `docs/rediseno-2-diagnostico.md`.

### Marca

- Nombre: **GymAccess**. Título de la pestaña: "GymAccess — Control de acceso y gestión".
- Logotipo: mancuerna blanca sobre un cuadro rojo. Es el mismo en el favicon (`frontend/public/favicon.svg`), el menú lateral, el login, la estación de acceso y el aviso de privacidad (`BrandMark` y `DumbbellIcon` en `Sidebar.jsx`).

### Variables (`frontend/src/styles/global.css`)

| Grupo | Variables | Valores |
|---|---|---|
| Fondos | `--bg-dark`, `--bg-sidebar`, `--bg-card`, `--bg-elevated` | `#111318`, `#191c23`, `#222630`, `#292e39` |
| Acento | `--accent`, `--accent-hover`, `--accent-soft`, `--sidebar-active-bg` | `#dc2626`, `#b91c1c`, rojo al 12 % y al 24 % |
| Texto | `--text-primary`, `--text-secondary`, `--accent-text` | `#f3f4f6`, `#a1a1aa`, `#f87171` |
| Estados (texto) | `--color-success-text`, `--color-warning-text`, `--color-error-text`, `--color-info-text` | `#86efac`, `#fcd34d`, `#fca5a5`, `#93c5fd` |
| Estados (fondo) | `--color-*-bg` | Tintes al 15 % del color del estado |
| Bordes | `--border-light`, `--border-strong`, `--border-input` | Blanco al 8 % y al 14 %, `#7c8394` |
| Espaciado | `--space-1` a `--space-8` | 0.25 rem a 2 rem |
| Formas | `--radius-sm`, `--radius`, `--radius-btn`, `--radius-input`, `--radius-card` | 6, 8, 8, 8 y 14 px |
| Tamaños | `--control-height`, `--sidebar-width`, `--topbar-height` | 2.5 rem (2.75 rem en pantallas táctiles), 260 px, 4 rem |

**Regla de contraste:** el rojo `#dc2626` nunca se usa como color de texto. Sobre las tarjetas da 3.1:1, así que solo se usa en botones, barras, gráficas y bordes. Para texto en rojo se usa `--accent-text`, que da 5.9:1 o más sobre los fondos oscuros. El texto blanco sobre el rojo da 4.8:1 y el texto secundario sobre las tarjetas, 5.9:1.

### Estructura de la aplicación

- **Menú lateral** (`Sidebar.jsx`): agrupa las opciones en las secciones General, Administración, Servicios, Operaciones y Entrenamiento.
  - Muestra el avatar con las iniciales, el rol y el botón para cerrar sesión.
  - La opción activa lleva fondo rojo tenue y una barra roja a la izquierda.
  - Las opciones de cada rol son las mismas que antes; solo cambió cómo se agrupan.
- **Barra superior** (`Topbar.jsx`): título de la sección actual y usuario. Por debajo de 1024 px muestra el botón "Abrir menú".
- **Menú en celular y tableta** (`Layout.jsx`): el menú se abre sobre el contenido con un fondo oscuro detrás y se cierra con Esc, al tocar el fondo o al cambiar de página. Al abrirlo, el foco pasa al menú; al cerrarlo, vuelve al botón.
- **Accesibilidad:** el enlace "Saltar al contenido" es lo primero que se alcanza con Tab y todos los controles muestran el foco.

### Componentes

- **Botones:**
  - `.btn` es el botón principal rojo, con 8 px de radio y sin brillo ni desplazamiento al pasar el mouse.
  - Variantes: `.btn-secondary` (contorno), `.btn-sm` (compacto) y `.btn-icon`.
  - `.btn-danger` es de contorno rosado claro con un ícono de "prohibido", para no confundirse con el botón principal.
- **Tablas:**
  - `.table-wrap` permite desplazar las tablas de lado en pantallas angostas, sin que la página se ensanche; en celular el texto de cada celda queda en una línea.
  - Los botones de cada fila son compactos.
- **Insignias de estado:** `.badge` lleva un punto de color y siempre el estado en texto, sin depender solo del color.
- **Mensajes:** `.message-success`, `-error`, `-warning` e `-info`, con fondo tenue y texto claro.
- **Estados de carga y vacíos:** `.state-loading` (con indicador giratorio) y `.state-empty` (recuadro punteado) se usan igual en todas las pantallas.
- **Encabezado de página:** `.page-title` lleva el título, una descripción corta y las acciones principales. Los filtros van en un panel (`.filters-card`).
- **Detalle:** `.detail-page`, `.detail-header` (iniciales, nombre, estado y acciones) y `.detail-sections`, con una tarjeta por sección. Se usan en la ficha del cliente, el perfil del cliente y el detalle de una sesión.
- **Indicadores:** `StatCard` con una franja superior de color según su tono. En escritorio hay 4 por fila y en tableta, 2 × 2.
- **Gráfica de barras:**
  - `BarChart` limita el ancho de cada barra al que tendría con 20 días, para que con pocos días no se vea como un bloque.
  - Las fechas del eje quedan debajo de la primera y la última barra.
  - Cada barra lleva su valor en texto y hay una tabla alternativa con los mismos datos.
- **Registro facial:**
  - Dos columnas: la cámara con un marco de esquinas rojas (`.scan-frame`) y un panel con los 4 pasos, el consentimiento y el avance de las capturas.
  - Sin el consentimiento biométrico vigente, en lugar de la cámara se muestra un aviso.
- **Estación de acceso:** marca, marco de escaneo y resultado grande con un ícono ✓ o ✕, además del texto.
- **Inicio de recepción, entrenador y cliente:** accesos directos en tarjetas con el ícono del menú.
- **Páginas 404 y de acceso restringido:** tarjeta centrada con el código en grande.

### Decisiones

1. **Menú lateral en vez de superior.** Con 10 módulos, el menú superior se partía en dos renglones; el lateral los agrupa por tema y deja más espacio para el contenido.
2. **Sin pestañas en la ficha del cliente.** Las secciones se muestran una debajo de otra, en tarjetas, para no ocultar información ni cambiar cómo se cargan los datos.
3. **Sin datos inventados.** Los indicadores, gráficas y paneles que la API no ofrece hoy se registraron como pendientes y no se simularon (ver abajo).
4. **Consentimiento biométrico intacto.** El registro facial cambió de disposición, pero la cámara sigue sin montarse hasta registrar el consentimiento biométrico de la versión vigente del aviso. Las pruebas lo verifican.
5. **Un solo archivo de estilos.** Se conservó `global.css` con variables CSS, sin agregar dependencias.

### Validación

- Pruebas automáticas:
  - Al empezar: 28 archivos y 134 pruebas.
  - Al terminar: 32 archivos y 180 pruebas en verde.
  - `npm run build` sin errores.
- Revisión en el navegador de los 4 roles a 1440, 1024, 768 y 375 px:
  - ningún contenido se desborda a lo ancho;
  - cada rol ve solo las opciones de su menú;
  - las rutas no permitidas muestran "Acceso restringido".
- Navegación con teclado:
  - Tab llega primero a "Saltar al contenido" y el foco se ve en todos los controles;
  - Enter abre el menú en celular y Esc lo cierra devolviendo el foco al botón;
  - Esc cancela los diálogos de confirmación.

### Pendientes para una versión futura

Necesitan datos o funciones que la API todavía no ofrece:

- Dashboard: "Nuevos clientes", "Renovaciones" y "Últimos accesos autorizados".
- Ficha del cliente: su historial de accesos y su información de entrenamiento.
- Login: "Recordar sesión" y recuperación de contraseña.
- Búsqueda global y notificaciones en la barra superior.
- Módulo de entrenamiento: entrenadores, asignaciones y rutinas.
