<!--
Plantilla de insumo para /speckit.specify.
-->

# Insumo de especificación - Sprint 6: Despliegue en producción y cierre del proyecto

> **Referencias obligatorias para el agente:**
> - Contexto maestro: `docs/project-context.md`
> - Constitución: `docs/reglas.md` (y `.specify/memory/constitution.md` una vez ratificada)
> - Sprints anteriores: `docs/sprint-1.md` a `docs/sprint-5.md`, incluido `docs/sprint-4-reportes.md`
> - Este documento describe únicamente el alcance de este sprint.

---

## 1. Contexto del sprint

Con las funcionalidades y el consentimiento de datos completos (Sprints 1 a 5), este sprint pone GymAccess **en línea** y cierra el proyecto. El curso exige un sistema desplegado y funcionando, con credenciales de acceso, un mini-tutorial en video y la documentación en Notion y Jira reflejando el estado real. La fecha límite de entrega es el **30 de noviembre**; la exposición está prevista alrededor del 8 de diciembre.

Corresponde a EPIC-5 de Jira (GYM-12 a GYM-16), con el modo offline retirado del alcance (ver sección 8).

**Prerrequisito:** tener implementados y fusionados a `main` el Sprint 4 de reservas, el Sprint 4 de reportes y el Sprint 5 de consentimiento, sin tareas pendientes (`- [ ]`) en sus `tasks.md`.

---

## 2. Objetivo

Desplegar GymAccess en un entorno público con HTTPS, base de datos MySQL con respaldos y configuración de producción segura, validar el sistema con una matriz de pruebas y entregar la documentación, las credenciales y el video del flujo principal.

---

## 3. Historias de usuario del sprint

### US-S6-01 — Acceso público con HTTPS
Como administrador, quiero acceder a GymAccess desde una URL pública con HTTPS para operar el gimnasio en línea y poder usar la cámara del navegador.

### US-S6-02 — Base de datos de producción con respaldos
Como administrador de sistemas, quiero desplegar MySQL con las migraciones aplicadas y respaldos periódicos para recuperar la información ante una falla.

### US-S6-03 — Configuración de producción segura
Como administrador de sistemas, quiero variables de entorno productivas, un CORS restringido al dominio del frontend y credenciales iniciales cambiadas para no exponer el sistema con valores de desarrollo.

### US-S6-04 — Scripts de compilación y despliegue
Como desarrollador, quiero scripts y documentación reproducibles de compilación e inicio del frontend y del backend para repetir el despliegue sin depender de pasos manuales.

### US-S6-05 — Auditoría del código y deuda técnica
Como desarrollador, quiero auditar el código generado por IA (ES Modules, consultas parametrizadas, rendimiento) y documentar la deuda técnica para emitir un dictamen de producción.

### US-S6-06 — Matriz de pruebas y evidencia
Como líder de proyecto, quiero ejecutar la matriz de pruebas sobre el sistema desplegado y registrar los resultados para sustentar el cierre en Jira y en Notion.

### US-S6-07 — Paquete de entrega
Como alumno, quiero reunir la URL, las credenciales, el video del flujo principal y la documentación para entregarlos al profesor.

---

## 4. Flujo demostrable al cierre del sprint

1. Se abre la URL pública con HTTPS y aparece la pantalla de inicio de sesión.
2. El administrador inicia sesión con las credenciales de producción (no las de desarrollo).
3. Se recorre el flujo principal: registrar cliente con consentimiento → asignar membresía → registrar pago → registrar rostro → intento de acceso facial → consulta de accesos, dashboard y reporte financiero exportado.
4. Se muestra el respaldo de la base de datos y su restauración en un entorno de prueba.
5. Se presenta la matriz de pruebas con resultados y el dictamen de producción.
6. Se muestra el video corto con el flujo y el paquete de entrega en Notion.

---

## 5. Entidades y tablas que toca este sprint

| Tabla / Entidad | Operaciones principales en este sprint |
|---|---|
| Todas las tablas (`001` a `008`) | Aplicar migraciones en orden sobre la base de producción vacía |
| `usuarios` | Reemplazar la cuenta administradora inicial por credenciales de producción |
| `auditoria` | Verificar que se registran acciones en el entorno desplegado |
| Sin tablas nuevas | Este sprint no agrega migraciones salvo que la auditoría lo justifique |

---

## 6. Reglas de negocio aplicables

Reglas heredadas de `project-context.md`: sección 11 (seguridad) completa, RN-13 y los criterios de terminado del MVP (sección 17).

- **RN-S6-01**: Producción no usa valores predeterminados de desarrollo: `DB_NOMBRE`, `DB_USUARIO`, `DB_CONTRASENA` y `JWT_SECRET` son obligatorios y el servidor no arranca sin ellos.
- **RN-S6-02**: La contraseña por defecto del seed de administrador (`Admin1234`) no puede existir en producción.
- **RN-S6-03**: El backend solo acepta solicitudes del origen del frontend desplegado (CORS configurable por variable de entorno, no fijo en `localhost`).
- **RN-S6-04**: Las respuestas de error no muestran stack traces ni detalles internos (sección 11, regla 9).
- **RN-S6-05**: Ningún secreto, `.env` ni credencial real se sube al repositorio.
- **RN-S6-06**: El sistema debe servirse por HTTPS porque la captura facial requiere contexto seguro.
- **RN-S6-07**: Todo lo registrado en Jira y Notion debe coincidir con el estado real del código y de las pruebas.

---

## 7. Criterios de aceptación (Patrones EARS)

### 7.1 Despliegue
- **Event-driven**: CUANDO un usuario abre la URL pública, EL SISTEMA DEBE responder por HTTPS con el frontend funcionando y conectado al backend.
- **Event-driven**: CUANDO el frontend solicita datos al backend, EL SISTEMA DEBE aceptar únicamente el origen configurado en la variable de CORS.
- **Unwanted behavior**: SI falta alguna variable obligatoria de producción, ENTONCES EL SISTEMA DEBE negarse a iniciar con un mensaje claro en español.
- **Unwanted behavior**: SI ocurre un error interno en producción, ENTONCES EL SISTEMA DEBE responder un mensaje genérico sin stack trace.
- **Ubiquitous**: EL SISTEMA DEBE contar con un comando documentado de compilación del frontend y de inicio del backend.

### 7.2 Datos y respaldos
- **Event-driven**: CUANDO se aplican las migraciones `001` a `008` sobre una base vacía, EL SISTEMA DEBE quedar con el esquema completo e índices del Sprint 4.
- **Event-driven**: CUANDO se ejecuta el procedimiento de respaldo, EL SISTEMA DEBE generar una copia restaurable de la base de datos.
- **Unwanted behavior**: SI se intenta iniciar sesión con las credenciales por defecto de desarrollo en producción, ENTONCES EL SISTEMA DEBE rechazarlas.

### 7.3 Calidad y cierre
- **Event-driven**: CUANDO se ejecuta la matriz de pruebas, EL SISTEMA DEBE registrar para cada caso el resultado (aprobado / no aprobado) y su evidencia.
- **Event-driven**: CUANDO se mide la validación de acceso facial con datos representativos, EL SISTEMA DEBE resolver en menos de 200 ms en el 95 % de los casos.
- **Ubiquitous**: EL SISTEMA DEBE tener suites de pruebas del backend y del frontend en verde antes de la entrega.

---

## 8. Fuera de alcance de este sprint

- **Modo offline, caché y cola local ante cortes de internet** (GYM-12): se documenta como trabajo futuro y como riesgo aceptado. Se conserva el pool de conexiones MySQL existente.
- Pasarelas de pago en línea.
- Aplicación móvil nativa.
- Múltiples sucursales.
- Balanceo de carga, alta disponibilidad y escalado automático.
- Monitoreo avanzado y alertas de infraestructura.

---

## 9. Decisiones pendientes para `/speckit.clarify`

- ¿Dónde se aloja cada parte? Propuesta inicial: frontend en Vercel y backend + MySQL en Railway o Render; alternativa: un VPS (Droplet) con todo el stack.
- ¿Qué plan gratuito o de pago se usa y cuánto cuesta para registrarlo en el presupuesto de Notion?
- ¿Qué dominio o subdominio se utiliza y cómo se obtiene el certificado HTTPS?
- ¿Los modelos de `face-api` (carpeta `frontend/public/modelos`) se sirven desde el mismo hosting o desde un CDN?
- ¿Con qué frecuencia y dónde se guardan los respaldos de MySQL?
- ¿Qué datos de demostración se cargan en producción y cuáles credenciales se entregan al profesor?
- ¿Qué formato tendrá la matriz de pruebas y dónde se registra (Jira, Notion o ambos)?

---

## 10. Restricciones técnicas heredadas

- Backend en **ES Modules** (`import`/`export`); sin `require` ni `module.exports`.
- React + Vite en el frontend; el frontend nunca accede a MySQL.
- Migraciones numeradas y aplicadas en orden; no se editan archivos ya aplicados.
- Variables de entorno mediante `.env` local y variables del proveedor en producción; `.env.example` sin secretos.
- Permisos validados en el backend.
- Idioma: español en documentación, comentarios, mensajes y pruebas.

---

## 11. Entregables de cierre del curso (no son código)

Estos elementos acompañan al sprint porque forman parte de la evaluación:

- **Notion:** sitio personalizado (logotipo, colores, íconos y portada), bitácora de calidad completa (vistas 4.1, 4.2 y 4.3) y Fase 5 llena (entrega final, viabilidad y deuda técnica, lecciones aprendidas).
- **Jira:** estados de épicas e historias actualizados, estructura alineada a las 5 fases del PMI y avance real.
- **Paquete para el profesor:** enlace a Notion, URL del sistema desplegado, credenciales de acceso y mini-tutorial en video.
