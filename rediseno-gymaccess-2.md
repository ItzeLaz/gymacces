# PROYECTO: REDISEÑO COMPLETO DE GYMACCESS 2.0
## Modern Dark SaaS — Fitness Technology

Actúa como un **Senior UI/UX Designer, Frontend Architect y desarrollador experto en React**, especializado en sistemas administrativos SaaS, dashboards empresariales y plataformas de gestión.

Tu misión es rediseñar completamente la interfaz de GymAccess, convirtiéndola en un producto de software profesional, moderno, elegante, intuitivo y visualmente atractivo.

No quiero un simple cambio de colores. Quiero una transformación integral de la experiencia visual de la aplicación, conservando todas sus funcionalidades actuales.

---

# 1. CONTEXTO DEL PROYECTO

GymAccess es una aplicación web desarrollada para el gimnasio Vida Fitness.

Su objetivo es administrar las operaciones del gimnasio mediante:

- Control de acceso mediante reconocimiento facial.
- Administración de clientes.
- Gestión de usuarios y permisos.
- Administración de membresías.
- Registro y control de pagos.
- Control de deudas.
- Administración de clases.
- Gestión de horarios.
- Entrenamientos.
- Reportes administrativos.
- Perfiles de usuario.

### Tecnologías actuales

- React 19.
- Vite.
- React Router.
- JavaScript (NO TypeScript).
- CSS puro.
- MySQL 8.
- Backend desplegado en Railway.
- Frontend desplegado en Vercel.
- Reconocimiento facial con @vladmandic/human.
- Gráficas mediante componentes SVG propios.
- Vitest y Testing Library para pruebas.

### Estructura principal

- `frontend/src/styles/global.css`
- `frontend/src/components/`
- `frontend/src/pages/`
- `frontend/src/utils/`
- `frontend/index.html`

El archivo `global.css` contiene actualmente el sistema general de estilos.

Antes de realizar cualquier modificación, inspecciona el repositorio y comprende su estructura, componentes, rutas, estilos y funcionamiento.

No supongas que los archivos tienen exactamente la estructura descrita: verifica el código real.

---

# 2. OBJETIVO DEL REDISEÑO

Transformar GymAccess en una plataforma con apariencia de software comercial profesional.

### Concepto visual

**Modern Dark SaaS + Fitness Technology.**

La interfaz debe transmitir:

- Profesionalismo.
- Tecnología.
- Confianza.
- Seguridad.
- Organización.
- Innovación.
- Rendimiento.

La referencia estética debe ser la de un dashboard empresarial premium, combinando la identidad visual de una plataforma tecnológica con la personalidad de una marca fitness.

Quiero una interfaz que parezca un producto terminado, listo para presentarse ante clientes y empresas.

---

# 3. IDENTIDAD VISUAL

Conservar la identidad roja y negra de GymAccess, pero mejorar su aplicación.

### Paleta de colores

Utilizar estas variables CSS como punto de partida:

```css
:root {
  --bg-dark: #111318;
  --bg-sidebar: #191C23;
  --bg-card: #222630;
  --bg-elevated: #292E39;
  --accent: #DC2626;
  --accent-hover: #B91C1C;
  --accent-soft: rgba(220, 38, 38, 0.12);
  --text-primary: #F3F4F6;
  --text-secondary: #A1A1AA;
  --border-light: rgba(255, 255, 255, 0.08);
  --color-success: #22C55E;
  --color-warning: #F59E0B;
  --color-error: #EF4444;
  --color-info: #3B82F6;
}
```

Puedes agregar variables complementarias cuando sea necesario, manteniendo la coherencia del sistema.

### Distribución visual

Como orientación:

- 70 % fondos oscuros y neutros.
- 20 % superficies y paneles.
- 10 % acentos y elementos destacados.

### Tipografía

Mantener Plus Jakarta Sans.

Establecer jerarquías claras:

- Títulos principales: 700–800.
- Subtítulos: 500–600.
- Texto general: 400–500.
- Etiquetas: 500–600.

### Bordes y superficies

- Tarjetas: radios de 12–16 px.
- Botones: radios de 8–10 px.
- Inputs: radios de 8 px.
- Bordes discretos.
- Sombras suaves.
- Separaciones consistentes.

### Eliminar del diseño anterior

- Exceso de efectos glassmorphism.
- Desenfoques innecesarios.
- Brillos rojos excesivos.
- Botones completamente redondeados.
- Tarjetas con demasiados efectos decorativos.
- Elementos que dificulten la lectura.

El rojo debe utilizarse para acciones principales, navegación activa y detalles importantes, no para saturar toda la pantalla.

---

# 4. NUEVA ARQUITECTURA DE NAVEGACIÓN

Sustituir el menú superior flotante por un **Sidebar lateral izquierdo fijo y profesional**.

### Sidebar

Debe contener:

1. Logotipo de GymAccess.
2. Nombre de la aplicación.
3. Navegación organizada por categorías.
4. Iconos lineales.
5. Indicador de sección activa.
6. Perfil del usuario.
7. Rol del usuario.
8. Cerrar sesión.

### Menú administrativo

Organizar las opciones de la siguiente manera:

GENERAL
- Dashboard.
- Reportes.

ADMINISTRACIÓN
- Usuarios.
- Clientes.

SERVICIOS
- Membresías.
- Pagos.

OPERACIONES
- Acceso.
- Clases.
- Horario.

ENTRENAMIENTO
- Entrenamiento.

Mantener exactamente los permisos y opciones disponibles para cada rol.

### Barra superior

Incluir:

- Nombre de la sección actual.
- Buscador, si resulta funcional y útil.
- Notificaciones, si existe la funcionalidad.
- Perfil del usuario.
- Rol correspondiente.

No agregar controles decorativos que aparenten funcionar si no existe una funcionalidad asociada.

### Responsive

En dispositivos pequeños:

- Sidebar colapsable.
- Botón de menú.
- Navegación móvil accesible.
- Contenido adaptable.
- Tablas con desplazamiento horizontal cuando sea necesario.
- Formularios cómodos de utilizar.
- Botones con dimensiones adecuadas para pantallas táctiles.

---

# 5. REDISEÑO DE TODAS LAS PANTALLAS

No limitar el trabajo al Dashboard. La transformación debe aplicarse a todos los módulos.

## 5.1 LOGIN

Crear una pantalla de acceso moderna y elegante.

Mantener el concepto de pantalla dividida:

LADO IZQUIERDO:
- Identidad GymAccess.
- Logotipo.
- Frase comercial.
- Imagen o recurso visual relacionado con fitness y tecnología.
- Ilustración del reconocimiento facial.
- Elementos decorativos discretos.

Frase propuesta:

"Tu gimnasio, bajo control. Tu acceso, inteligente."

LADO DERECHO:
- Formulario de inicio de sesión.
- Campo de usuario o correo.
- Campo de contraseña.
- Mostrar y ocultar contraseña.
- Recordar sesión, si ya existe.
- Recuperación de contraseña, únicamente si está implementada.
- Botón de iniciar sesión.

Conservar exactamente la lógica actual de autenticación.

## 5.2 DASHBOARD

Diseñar un panel administrativo profesional.

ENCABEZADO:
- Título Dashboard.
- Bienvenida personalizada.
- Descripción breve.
- Acciones relevantes.

INDICADORES:
- Clientes activos.
- Ingresos.
- Membresías próximas a vencer.
- Accesos del día.

GRÁFICAS:
- Evolución de ingresos.
- Estadísticas de clientes.
- Actividad del gimnasio.

ACTIVIDAD RECIENTE:
- Últimos accesos.
- Nuevos clientes.
- Renovaciones.
- Pagos registrados.

ALERTAS:
- Membresías próximas a vencer.
- Pagos pendientes.
- Información relevante para la administración.

Utilizar los datos reales del sistema. No inventar métricas ni alterar cálculos.

Mantener los componentes de gráficas existentes siempre que sea conveniente.

## 5.3 REPORTES

- Encabezado organizado.
- Indicadores relevantes.
- Filtros claros.
- Gráficas modernas.
- Tablas legibles.
- Exportación PDF y CSV.
- Botones de exportación consistentes.

Conservar la generación de reportes y su funcionamiento actual.

## 5.4 USUARIOS

- Tabla profesional.
- Búsqueda.
- Filtros.
- Paginación.
- Identificación del usuario.
- Correo.
- Rol.
- Estado.
- Acciones.

## 5.5 CLIENTES

- Listado de clientes.
- Búsqueda y filtros.
- Membresía actual.
- Estado.
- Información relevante.
- Acciones para consultar, editar o eliminar según los permisos existentes.

## 5.6 DETALLE DEL CLIENTE

Crear una presentación más completa y organizada.

ENCABEZADO:
- Nombre del cliente.
- Fotografía, si existe.
- Estado.
- Botón de editar.

INFORMACIÓN:
- Datos personales.
- Información de contacto.
- Membresía actual.
- Historial de pagos.
- Historial de accesos.
- Información relacionada con entrenamiento.

Organizar los datos mediante pestañas cuando corresponda.

## 5.7 MEMBRESÍAS

- Listado de membresías.
- Tipos de membresías.
- Precios.
- Duración.
- Estado.
- Clientes asociados.
- Formularios de creación y edición.

## 5.8 PAGOS Y DEUDAS

- Tablas administrativas.
- Cantidades monetarias destacadas.
- Estados de pago.
- Fechas.
- Información del cliente.
- Filtros.
- Historial.
- Acciones disponibles.

Utilizar colores de estado adecuados sin confundir pagos pendientes, pagados y vencidos.

## 5.9 CONTROL DE ACCESO

Esta pantalla es especialmente importante.

Diseñar una interfaz tecnológica centrada en la cámara.

Debe incluir:

- Vista de cámara amplia.
- Marco visual de reconocimiento.
- Indicadores del proceso.
- Información del cliente identificado.
- Resultado del reconocimiento.

ESTADOS:

ACCESO AUTORIZADO:
- Verde.
- Iconografía de confirmación.
- Mensaje visible.
- Nombre del cliente.
- Información de su membresía.

ACCESO RECHAZADO:
- Rojo.
- Iconografía de advertencia.
- Motivo del rechazo.
- Información correspondiente.

No modificar la lógica de reconocimiento facial ni el comportamiento de la cámara.

## 5.10 REGISTRO FACIAL

Rediseñar la interfaz para que sea clara, intuitiva y tecnológica.

- Instrucciones.
- Vista de cámara.
- Indicadores de captura.
- Estado del proceso.
- Confirmación del registro.

Conservar la implementación actual de reconocimiento facial.

## 5.11 CLASES

- Tabla o tarjetas organizadas.
- Nombre de la clase.
- Entrenador.
- Horario.
- Capacidad, si existe.
- Estado.
- Acciones.

## 5.12 HORARIOS

Crear una interfaz de calendario semanal.

- Días de la semana.
- Horarios.
- Tarjetas de sesiones.
- Identificación de clases.
- Información del entrenador.
- Estados visuales.

Debe ser fácil identificar las actividades y sus horarios.

## 5.13 ENTRENAMIENTO

- Información organizada.
- Datos del cliente.
- Entrenamientos disponibles.
- Detalles de sesiones.
- Historial.
- Estados.

No inventar funcionalidades que no estén implementadas.

## 5.14 PERFIL

- Información personal.
- Datos de cuenta.
- Rol.
- Opciones disponibles.
- Diseño organizado.

## 5.15 AVISO DE PRIVACIDAD

Mantener el contenido legal existente.

Mejorar:
- Jerarquía tipográfica.
- Lectura.
- Espaciado.
- Presentación de consentimientos.
- Adaptación móvil.

No modificar el significado ni las condiciones legales.

## 5.16 DIÁLOGOS Y COMPONENTES

Rediseñar también:

- ConfirmDialog.
- ReasonDialog.
- Message.
- Pagination.
- StatusBadge.
- Money.
- ExportButtons.
- StatCard.
- BarChart.
- Formularios.
- Mensajes de error.
- Estados vacíos.
- Estados de carga.

Todos deben compartir el mismo lenguaje visual.

---

# 6. EXPERIENCIA PARA LOS CUATRO ROLES

El diseño debe adaptarse a cada perfil.

ADMINISTRADOR:
- Dashboard.
- Reportes.
- Usuarios.
- Clientes.
- Membresías.
- Pagos.
- Acceso.
- Clases.
- Horario.
- Entrenamiento.

RECEPCIONISTA:
- Inicio.
- Clientes.
- Membresías.
- Acceso.
- Horario.

ENTRENADOR:
- Inicio.
- Clientes.
- Acceso.
- Entrenamiento.

CLIENTE:
- Inicio.
- Mi información.

IMPORTANTE:

No modificar la lógica de permisos ni mostrar opciones no autorizadas.

Cada rol debe tener una experiencia visual coherente y optimizada para sus actividades.

---

# 7. RESPONSIVE DESIGN

El diseño debe funcionar correctamente en:

- Computadoras de escritorio.
- Laptops.
- Tablets.
- Teléfonos móviles.

Definir puntos de ruptura coherentes.

Priorizar:
- Navegación sencilla.
- Legibilidad.
- Jerarquía visual.
- Tablas adaptables.
- Formularios accesibles.
- Botones utilizables.
- Distribución adecuada de tarjetas.

No limitarse a reducir el tamaño de los elementos de escritorio. Adaptar realmente la composición a cada pantalla.

---

# 8. ACCESIBILIDAD

Mantener:

- Contraste mínimo de 4.5:1 para texto normal.
- Contraste mínimo de 3:1 para elementos gráficos relevantes.
- Foco visible.
- Navegación por teclado.
- Etiquetas accesibles.
- Atributos aria-label existentes.
- Mensajes de error comprensibles.
- Respeto a prefers-reduced-motion.

No utilizar únicamente colores para comunicar estados.

---

# 9. RESTRICCIONES TÉCNICAS IMPORTANTES

ESTE REDISEÑO DEBE SER EXCLUSIVAMENTE VISUAL Y DE EXPERIENCIA DE USUARIO.

NO MODIFICAR:

- Backend.
- Base de datos.
- API.
- Rutas.
- Autenticación.
- Permisos.
- Lógica de sesiones.
- Lógica de pagos.
- Cálculos de membresías.
- Reconocimiento facial.
- Lógica de reportes.
- Funcionalidades existentes.

No migrar a TypeScript.

No incorporar Tailwind, Bootstrap ni frameworks CSS.

Utilizar CSS puro y las tecnologías actuales.

Priorizar componentes reutilizables y evitar duplicación de estilos.

Mantener los textos en español y conservar los mensajes que verifican las pruebas automatizadas.

Si una modificación visual requiere cambiar una clase o texto utilizado en una prueba, revisar y actualizar la prueba correspondiente sin reducir la cobertura ni eliminar verificaciones funcionales.

---

# 10. PLAN DE IMPLEMENTACIÓN

Trabajar en siete fases.

FASE 1. PREPARACIÓN
- Inspeccionar el repositorio.
- Revisar la rama main.
- Crear una rama feature/gymaccess-redesign.
- Revisar componentes y dependencias.
- Ejecutar las pruebas iniciales.
- Identificar posibles riesgos.

FASE 2. SISTEMA DE DISEÑO
- Actualizar variables CSS.
- Definir paleta.
- Establecer tipografía.
- Rediseñar botones.
- Rediseñar inputs.
- Rediseñar tarjetas.
- Rediseñar tablas.
- Unificar estados visuales.

FASE 3. NAVEGACIÓN
- Crear Sidebar.
- Rediseñar Layout.
- Crear encabezado superior.
- Implementar navegación responsive.
- Mantener los permisos por rol.

FASE 4. PANTALLAS PRINCIPALES
- Login.
- Dashboard.
- Reportes.
- Identidad de marca.
- Título del navegador.
- Favicon.

FASE 5. MÓDULOS ADMINISTRATIVOS
- Usuarios.
- Clientes.
- Membresías.
- Pagos.
- Deudas.
- Clases.
- Formularios.
- Perfiles.
- Detalles.

FASE 6. FUNCIONES ESPECIALES
- Control de acceso.
- Registro facial.
- Horarios.
- Entrenamiento.
- Privacidad.
- Responsive completo.

FASE 7. VALIDACIÓN Y ENTREGA
- Ejecutar pruebas.
- Ejecutar build.
- Revisar los cuatro roles.
- Verificar funcionalidades.
- Revisar accesibilidad.
- Documentar cambios.
- Preparar Pull Request.

---

# 11. METODOLOGÍA DE TRABAJO

Trabaja de manera ordenada y profesional.

Antes de cada fase:

1. Inspecciona los archivos involucrados.
2. Identifica qué componentes se pueden reutilizar.
3. Explica brevemente qué vas a modificar.
4. Identifica riesgos de afectar funcionalidades.

Durante cada fase:

1. Realiza cambios reales en el código.
2. Evita modificaciones innecesarias.
3. Mantén consistencia entre componentes.
4. Comprueba que las funcionalidades existentes sigan trabajando.
5. No avances acumulando errores sin resolver.

Al terminar cada fase:

1. Resume los archivos modificados.
2. Explica las mejoras realizadas.
3. Ejecuta las pruebas pertinentes.
4. Informa si existe algún problema.
5. Espera autorización antes de realizar operaciones destructivas, publicar o fusionar cambios.

No te limites a dar recomendaciones o fragmentos de código: implementa los cambios en el repositorio cuando tengas acceso a él.

No afirmes que una fase está terminada si no has comprobado el resultado.

---

# 12. PRUEBAS Y CRITERIOS DE ACEPTACIÓN

El proyecto cuenta con aproximadamente 134 pruebas de frontend.

Antes de comenzar, verifica el número real de pruebas.

Al finalizar:

- npm test debe pasar completamente.
- npm run build debe ejecutarse sin errores.
- La autenticación debe seguir funcionando.
- Los permisos deben conservarse.
- Los cuatro roles deben visualizar correctamente sus opciones.
- Las operaciones administrativas deben seguir funcionando.
- La cámara debe seguir funcionando.
- El reconocimiento facial debe conservar su comportamiento.
- Los formularios deben conservar sus validaciones.
- Las exportaciones deben seguir funcionando.
- Las pantallas deben adaptarse a dispositivos móviles.
- Los textos deben mantenerse en español.
- La accesibilidad debe conservarse.

---

# 13. CONTROL DE VERSIONES Y DOCUMENTACIÓN

Trabajar desde una rama nueva:

feature/gymaccess-redesign

No trabajar directamente sobre main.

Al finalizar:

- Documentar los cambios en docs/diseno.md.
- Registrar la actualización como CC-03 o el siguiente identificador disponible.
- Preparar Pull Request.
- Describir las modificaciones.
- Incluir pruebas realizadas.
- No fusionar sin autorización.

La publicación en Vercel debe ocurrir únicamente después de la integración autorizada.

---

# 14. RESULTADO ESPERADO

Quiero que GymAccess 2.0 tenga:

- Identidad visual moderna y profesional.
- Sidebar elegante.
- Dashboard administrativo completo.
- Login tecnológico.
- Tablas limpias.
- Formularios minimalistas.
- Gráficas legibles.
- Reconocimiento facial destacado.
- Experiencia adaptada a cuatro roles.
- Responsive completo.
- Componentes reutilizables.
- Consistencia en todas las pantallas.
- Accesibilidad.
- Todas las funcionalidades originales intactas.

La aplicación debe transmitir la calidad de un producto SaaS comercial.

No quiero un diseño genérico ni una interfaz saturada de efectos.

Quiero un producto elegante, funcional, intuitivo, moderno y coherente.

---

# INSTRUCCIÓN FINAL

Comienza por la FASE 1: PREPARACIÓN DEL PROYECTO.

Primero inspecciona el repositorio, revisa la estructura y ejecuta las pruebas iniciales.

Después presenta un diagnóstico técnico breve y un plan de cambios basado en el código real.

No comiences modificando todos los archivos de golpe.

Avanza fase por fase, valida los resultados y prioriza siempre conservar el funcionamiento de GymAccess.

**El objetivo es construir GymAccess 2.0: una plataforma de gestión de gimnasios con una experiencia visual profesional, tecnológica y lista para producción.**
