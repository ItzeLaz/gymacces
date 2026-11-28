<!--
Plantilla de insumo para /speckit.specify.
-->

# Insumo de especificación - Sprint 5: Aviso de privacidad y consentimiento de datos personales

> **Referencias obligatorias para el agente:**
> - Contexto maestro: `docs/project-context.md`
> - Constitución: `docs/reglas.md` (y `.specify/memory/constitution.md` una vez ratificada)
> - Sprints anteriores: `docs/sprint-1.md`, `docs/sprint-2.md`, `docs/sprint-3.md`, `docs/sprint-4.md` (reservas) y `docs/sprint-4-reportes.md`
> - Este documento describe únicamente el alcance de este sprint.

---

## 1. Contexto del sprint

GymAccess captura datos personales (nombre, teléfono, correo, dirección) y **datos biométricos** (descriptor facial en la tabla `rostros`). Hasta el Sprint 4 el sistema no solicita ni registra el consentimiento del titular, lo que representa una falta legal: los datos biométricos son datos personales sensibles y requieren consentimiento expreso.

Este sprint se ejecuta **antes del despliegue (Sprint 6)** porque el sistema no debe publicarse en internet sin este mecanismo. Se relaciona con el Sprint 1 (clientes y usuarios), el Sprint 2 (registro facial y auditoría) y el Sprint 4 de reportes (RN-S4-05: no exponer datos biométricos crudos).

La aplicación mantiene la arquitectura establecida:
- `frontend/`: React + JavaScript con Vite.
- `backend/`: Node.js + Express en **ES Modules** (`"type": "module"`).
- `database/`: migraciones y semillas MySQL numeradas.

---

## 2. Objetivo

Incorporar un aviso de privacidad versionado y un mecanismo de consentimiento verificable —validado en el backend y registrado con fecha y versión— para el alta de clientes y para el registro facial, junto con la posibilidad de revocar el consentimiento y eliminar los datos biométricos.

---

## 3. Historias de usuario del sprint

### US-S5-01 — Consulta del aviso de privacidad
Como visitante o usuario del sistema, quiero consultar el aviso de privacidad vigente para conocer qué datos se recaban, con qué finalidad y cómo ejercer mis derechos.

### US-S5-02 — Consentimiento en el alta de clientes
Como recepcionista o administrador, quiero registrar la aceptación del aviso de privacidad del cliente al darlo de alta para cumplir con la obligación legal de contar con su consentimiento.

### US-S5-03 — Consentimiento expreso para el registro facial
Como recepcionista o administrador, quiero solicitar un consentimiento independiente para el tratamiento de datos biométricos antes de capturar el rostro del cliente para que la información facial solo se almacene con su autorización expresa.

### US-S5-04 — Consentimiento del personal
Como usuario del personal (administrador, recepcionista o entrenador), quiero aceptar el aviso de privacidad en mi primer inicio de sesión para que el tratamiento de mis datos de cuenta quede respaldado.

### US-S5-05 — Revocación y eliminación de datos biométricos
Como administrador, quiero revocar el consentimiento de un cliente y eliminar su información facial para atender su derecho de cancelación sin perder el historial financiero.

### US-S5-06 — Consulta de consentimientos
Como administrador, quiero consultar el estado de consentimiento de cada cliente y la auditoría de cambios para demostrar el cumplimiento ante una revisión.

---

## 4. Flujo demostrable al cierre del sprint

1. Un visitante abre la página pública **Aviso de privacidad** y ve la versión vigente.
2. La recepcionista registra un nuevo cliente; el formulario no permite guardar sin marcar la casilla de aceptación del aviso.
3. Al abrir el registro facial, el sistema exige una segunda casilla de consentimiento biométrico antes de activar la cámara.
4. El administrador consulta la ficha del cliente y ve la fecha, la versión del aviso y el estado de cada consentimiento.
5. El administrador revoca el consentimiento biométrico: se elimina el descriptor facial, el cliente deja de ser identificable en el punto de acceso y su historial de pagos y accesos permanece.
6. Un intento de crear un cliente por API sin consentimiento recibe `400` aunque la interfaz se omita.

---

## 5. Entidades y tablas que toca este sprint

| Tabla / Entidad | Operaciones principales en este sprint |
|---|---|
| `consentimientos` (nueva, migración `008_consentimientos.sql`) | Crear, consultar y revocar consentimientos por titular, tipo (`datos_personales`, `datos_biometricos`), versión del aviso y fecha |
| `clientes` | Consultar estado de consentimiento; el alta exige consentimiento de datos personales |
| `usuarios` | Registrar la aceptación del aviso en el primer inicio de sesión |
| `rostros` | Eliminar el descriptor al revocar el consentimiento biométrico |
| `auditoria` | Registrar aceptación, revocación y eliminación de datos biométricos |

---

## 6. Reglas de negocio aplicables

Reglas heredadas de `project-context.md`: RN-01, RN-09, RN-12, RN-13 y RN-14.

- **RN-S5-01**: Ningún cliente puede darse de alta sin un consentimiento vigente de datos personales registrado en el backend.
- **RN-S5-02**: Ningún rostro puede registrarse sin un consentimiento vigente de datos biométricos, independiente del consentimiento de datos personales.
- **RN-S5-03**: Cada consentimiento guarda el titular, el tipo, la versión del aviso aceptada, la fecha y hora, y el usuario que lo registró.
- **RN-S5-04**: Cuando cambia la versión del aviso, los consentimientos anteriores se conservan como historial y se solicita una nueva aceptación en la siguiente interacción relevante.
- **RN-S5-05**: Al revocar el consentimiento biométrico se elimina el descriptor facial, pero los pagos, membresías y accesos históricos no se eliminan (RN-06).
- **RN-S5-06**: El descriptor facial sigue sin exponerse en ninguna respuesta de la API (RN-S4-05).
- **RN-S5-07**: Toda aceptación, revocación y eliminación biométrica se registra en `auditoria`.

---

## 7. Criterios de aceptación (Patrones EARS)

### 7.1 Aviso y consentimiento
- **Event-driven**: CUANDO un visitante solicita el aviso de privacidad, EL SISTEMA DEBE devolver el texto y la versión vigente sin requerir autenticación.
- **Ubiquitous**: EL SISTEMA DEBE mostrar un enlace al aviso de privacidad en el formulario de alta de clientes, en el registro facial y en el pie de la aplicación.
- **Unwanted behavior**: SI se intenta crear un cliente sin consentimiento de datos personales, ENTONCES EL SISTEMA DEBE responder `400` con un mensaje en español y no crear el registro.
- **Unwanted behavior**: SI se intenta registrar un rostro sin consentimiento biométrico vigente, ENTONCES EL SISTEMA DEBE responder `400` y no almacenar el descriptor.
- **State-driven**: MIENTRAS la casilla de aceptación no esté marcada, EL SISTEMA DEBE mantener deshabilitado el botón de guardar y, en el registro facial, la cámara.

### 7.2 Personal y versiones
- **Event-driven**: CUANDO un usuario del personal inicia sesión por primera vez o tras un cambio de versión del aviso, EL SISTEMA DEBE solicitar la aceptación antes de permitir el uso de los módulos.
- **Event-driven**: CUANDO se publica una nueva versión del aviso, EL SISTEMA DEBE conservar los consentimientos previos como historial.

### 7.3 Revocación y consulta
- **Event-driven**: CUANDO el administrador revoca el consentimiento biométrico de un cliente, EL SISTEMA DEBE eliminar su descriptor facial, registrar la revocación y rechazar sus intentos de acceso facial con el motivo correspondiente.
- **Event-driven**: CUANDO el administrador consulta a un cliente, EL SISTEMA DEBE mostrar el estado, la versión y la fecha de cada consentimiento.
- **Unwanted behavior**: SI un usuario con rol `recepcionista`, `entrenador` o `cliente` intenta revocar un consentimiento, ENTONCES EL SISTEMA DEBE responder `403 Forbidden`.
- **Ubiquitous**: EL SISTEMA DEBE registrar en `auditoria` cada aceptación, revocación y eliminación biométrica.

---

## 8. Fuera de alcance de este sprint

- Portal de autoservicio donde el cliente gestione sus propios derechos ARCO.
- Envío de correos o SMS de confirmación del consentimiento.
- Firma autógrafa o digital del aviso.
- Cifrado de campos adicionales de la base de datos más allá de lo existente.
- Dictamen jurídico del texto del aviso (el texto es una propuesta académica y debe revisarlo el responsable del proyecto).
- Modo offline y caché local (trabajo futuro).

---

## 9. Decisiones pendientes para `/speckit.clarify`

- ¿Quién otorga el consentimiento del cliente: lo marca la recepcionista en nombre del titular o se firma en un dispositivo del cliente?
- ¿Los clientes existentes sin consentimiento quedan bloqueados para el acceso facial hasta regularizarse o se les concede un periodo de gracia?
- ¿El aviso se almacena como archivo versionado en el repositorio o en una tabla de la base de datos?
- ¿Los consentimientos de datos personales también pueden revocarse, o solo los biométricos?
- ¿El texto del aviso incluye el nombre y domicilio de un responsable ficticio del gimnasio o un marcador configurable por variable de entorno?

---

## 10. Restricciones técnicas heredadas

- Mantenimiento estricto de **ES Modules** en el backend (`import`/`export`).
- React + Vite en el frontend; el frontend nunca accede a MySQL.
- La validación de consentimiento se realiza en el **backend**; ocultar controles en la interfaz no es suficiente (RN-13).
- Consultas parametrizadas y migración nueva numerada (`008_consentimientos.sql`); no se edita ninguna migración ya aplicada.
- Sin secretos en el repositorio; variables de entorno mediante `.env`.
- Idioma: español en documentación, comentarios, mensajes y nombres de las pruebas.
