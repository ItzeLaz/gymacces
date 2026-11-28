# Contexto Maestro del Proyecto

## 1. Información general del proyecto

**Nombre del proyecto:**
Sistema de Gestión de Acceso y Control Financiero para Gimnasio con Reconocimiento Facial

**Tipo de proyecto:**
Proyecto académico de Ingeniería en Sistemas Computacionales.

**Propósito:**
Desarrollar un sistema web que permita administrar la información de los clientes de un gimnasio, sus membresías, pagos y accesos, utilizando reconocimiento facial para facilitar la identificación y validar si un cliente cuenta con una membresía vigente.

El sistema busca centralizar la información del gimnasio y facilitar las actividades administrativas, reduciendo el registro manual y permitiendo consultar de manera organizada la información de clientes, membresías, pagos y accesos.

---

## 2. Objetivo general

Desarrollar un sistema de gestión para un gimnasio que permita administrar clientes, membresías, pagos y accesos mediante reconocimiento facial, con el fin de facilitar el control de la información y mejorar la gestión de las operaciones del establecimiento.

---

## 3. Objetivos específicos

1. Diseñar un módulo para registrar, consultar y actualizar la información de los clientes.

2. Implementar un módulo para administrar los diferentes tipos de membresía y su vigencia.

3. Desarrollar un módulo para registrar y consultar los pagos realizados por los clientes.

4. Integrar reconocimiento facial para identificar a los clientes registrados.

5. Implementar un mecanismo de validación que determine si un cliente puede ingresar de acuerdo con la vigencia de su membresía.

6. Registrar los accesos autorizados y rechazados.

7. Establecer roles y permisos para controlar las funciones disponibles para cada tipo de usuario.

8. Generar información que permita consultar el estado de clientes, membresías, pagos y accesos.

9. Implementar un dashboard administrativo con información general del funcionamiento del gimnasio.

---

## 4. Alcance del proyecto

El sistema permitirá administrar las principales operaciones relacionadas con los clientes y el acceso al gimnasio.

El MVP contempla:

* Inicio de sesión.
* Gestión de usuarios.
* Gestión de roles.
* Registro y administración de clientes.
* Gestión de tipos de membresía.
* Asignación de membresías a clientes.
* Renovación de membresías.
* Consulta del estado de las membresías.
* Registro de pagos.
* Consulta de pagos y adeudos.
* Registro de información facial.
* Identificación mediante reconocimiento facial.
* Validación de acceso.
* Registro de accesos autorizados y rechazados.
* Dashboard administrativo.
* Reportes básicos.
* Registro de auditoría.

### Ampliación posterior al MVP

Después de completar el MVP (Sprints 1 a 3) se agrega:

* **Clases grupales y reservas** (Sprint 4, sección 7.11 y `docs/sprint-4.md`): horario semanal de
  clases con cupo limitado, reservas de clientes, cancelación y asistencia.

Esta ampliación la decidió la autora de la rama `004-reservas-clases` para su reporte individual.
La aprobación formal del equipo queda pendiente (constitución, principio VIII).

* **Aviso de privacidad y consentimientos** (Sprint 5, `docs/sprint-5.md` y
  `specs/006-privacidad-consentimientos/`): aviso de privacidad versionado y público, consentimiento
  de datos personales en el alta de clientes, consentimiento biométrico independiente antes del
  registro facial, aceptación del aviso por el personal, revocación del consentimiento biométrico
  con eliminación física de la información facial y consulta de consentimientos. Se ejecuta antes
  del despliegue porque los datos biométricos son datos personales sensibles y requieren
  consentimiento expreso.

---

## 5. Fuera del alcance del MVP

Las siguientes funciones no forman parte del MVP:

* Administración de múltiples sucursales.
* Aplicación móvil independiente para Android o iOS.
* Sistema de nómina.
* Administración de empleados como sistema de recursos humanos.
* Inventario de productos.
* Venta de productos.
* Contabilidad completa.
* Facturación electrónica.
* Procesamiento directo de pagos con bancos.
* Integración obligatoria con plataformas externas de pago.
* Sistema de vigilancia mediante cámaras.
* Seguimiento de personas mediante reconocimiento facial.
* Reconocimiento facial con fines diferentes al acceso al gimnasio.

Estas funciones podrían considerarse para futuras versiones.

---

# 6. Usuarios y roles

El sistema contará con cuatro tipos principales de usuarios.

## 6.1 Administrador

El administrador tendrá el nivel más alto de permisos dentro del sistema.

Podrá:

* Gestionar usuarios.
* Asignar roles.
* Registrar, modificar y consultar clientes.
* Gestionar tipos de membresía.
* Asignar y renovar membresías.
* Registrar y consultar pagos.
* Consultar adeudos.
* Gestionar información facial.
* Consultar accesos.
* Consultar dashboard.
* Generar reportes.
* Consultar auditoría.

---

## 6.2 Recepcionista

El recepcionista tendrá permisos relacionados principalmente con la atención y administración diaria de los clientes.

Podrá:

* Registrar clientes.
* Modificar información de clientes.
* Consultar clientes.
* Registrar membresías.
* Renovar membresías.
* Registrar pagos.
* Consultar información de membresías.
* Registrar información facial.
* Consultar accesos.

No podrá administrar usuarios ni roles ni consultar información administrativa que corresponda exclusivamente al administrador.

---

## 6.3 Entrenador

El entrenador tendrá acceso únicamente a información necesaria para apoyar la atención de los clientes.

Podrá:

* Consultar clientes.
* Consultar información básica de los clientes.
* Consultar el estado de una membresía.
* Consultar información relacionada con asistencia o accesos.

No tendrá acceso a información financiera ni a la administración de usuarios.

---

## 6.4 Cliente

El cliente solamente podrá consultar su propia información.

Podrá:

* Consultar su perfil.
* Consultar su membresía.
* Consultar la vigencia de su membresía.
* Consultar sus pagos.
* Consultar sus adeudos.
* Consultar su historial de accesos.

No podrá consultar información de otros clientes ni administrar información del sistema.

---

# 7. Módulos del sistema

## 7.1 Autenticación

Permitirá:

* Iniciar sesión.
* Validar credenciales.
* Generar y validar tokens JWT.
* Identificar el rol del usuario.
* Restringir funciones según permisos.

---

## 7.2 Gestión de usuarios

Permitirá al administrador:

* Registrar usuarios.
* Consultar usuarios.
* Modificar usuarios.
* Asignar roles.
* Activar o desactivar usuarios.

---

## 7.3 Gestión de clientes

Permitirá:

* Registrar clientes.
* Consultar clientes.
* Modificar clientes.
* Consultar información individual.
* Relacionar clientes con membresías.
* Relacionar clientes con pagos.
* Relacionar clientes con información facial.

---

## 7.4 Gestión de membresías

Permitirá:

* Registrar tipos de membresía.
* Consultar tipos de membresía.
* Modificar tipos de membresía.
* Asignar una membresía a un cliente.
* Renovar membresías.
* Consultar fechas de inicio y finalización.
* Identificar membresías activas, vencidas, suspendidas o canceladas.

---

## 7.5 Control financiero

Permitirá:

* Registrar pagos.
* Consultar pagos.
* Consultar historial de pagos.
* Consultar adeudos.
* Relacionar pagos con clientes y membresías.
* Consultar información de ingresos registrada por el sistema.

---

## 7.6 Reconocimiento facial

Permitirá:

* Registrar la información facial de un cliente.
* Asociar la información facial con un cliente existente.
* Identificar a un cliente mediante reconocimiento facial.
* Utilizar el resultado de identificación para validar el acceso.

El reconocimiento facial se utilizará únicamente para identificación y control de acceso.

---

## 7.7 Control de acceso

Permitirá:

* Identificar al cliente.
* Consultar su membresía.
* Validar la vigencia de la membresía.
* Autorizar el acceso cuando corresponda.
* Rechazar el acceso cuando la membresía no sea válida.
* Registrar todos los intentos de acceso.
* Registrar el motivo cuando un acceso sea rechazado.

---

## 7.8 Dashboard

El dashboard permitirá al administrador consultar información general del gimnasio, como:

* Cantidad de clientes.
* Membresías activas.
* Membresías vencidas.
* Pagos registrados.
* Información de ingresos.
* Accesos recientes.
* Accesos rechazados.

---

## 7.9 Reportes

Permitirá consultar información relacionada con:

* Clientes.
* Membresías.
* Pagos.
* Adeudos.
* Accesos.

Los reportes se generarán utilizando la información almacenada en la base de datos.

Implementado en la feature `005-reportes-alertas` (solo para el administrador):

* **Reporte financiero de ingresos**: total, desglose por método de pago y por tipo de membresía,
  y detalle de los pagos no anulados de un periodo de hasta un año.
* **Reporte de accesos**: autorizados y rechazados, rechazos por motivo, 24 franjas horarias con
  la hora pico y detalle, con filtros por cliente y resultado.
* **Exportación a PDF y CSV** generada en el navegador, sin guardar archivos en el servidor. Cada
  exportación queda en la auditoría. El PDF incluye el detalle hasta 5 000 registros y el CSV
  admite hasta 100 000.

---

## 7.10 Auditoría

Permitirá registrar y consultar acciones importantes realizadas dentro del sistema.

La auditoría podrá incluir:

* Usuario que realizó la acción.
* Acción realizada.
* Fecha y hora.
* Módulo involucrado.
* Resultado de la operación.

La consulta de auditoría será exclusiva del administrador.

---

## 7.11 Clases grupales y reservas

Ampliación posterior al MVP (sección 4). Especificación completa en
`specs/004-reservas-clases/spec.md`.

Permitirá:

* Registrar, modificar y desactivar clases semanales (nombre, entrenador, día, hora, duración y
  cupo). Solo el administrador.
* Consultar el horario de los próximos 7 días con los lugares disponibles de cada sesión.
* Reservar un lugar para un cliente en una sesión, incluso durante la clase si hay lugar.
* Cancelar una reserva antes de que empiece la clase.
* Consultar la lista de reservados de cada sesión y cuántos lugares quedan.
* Marcar la asistencia de los reservados el día de la clase.

El administrador y el recepcionista usan el horario, las reservas, la cancelación y la asistencia.
El entrenador y el cliente no tienen acceso a este módulo.

---

# 8. Arquitectura del sistema

El sistema utilizará una arquitectura separada en tres partes principales:

```text
┌─────────────────────────┐
│       FRONTEND          │
│ React + JavaScript      │
└────────────┬────────────┘
             │
             │ API REST
             ▼
┌─────────────────────────┐
│        BACKEND          │
│ Node.js + Express       │
│ JavaScript              │
└────────────┬────────────┘
             │
             │ Consultas
             ▼
┌─────────────────────────┐
│       BASE DE DATOS     │
│       MySQL LOCAL       │
└─────────────────────────┘
```

El frontend no tendrá acceso directo a MySQL.

En producción (Sprint 6, `specs/007-despliegue-produccion/`), el frontend compilado se sirve en
Vercel y el backend y MySQL 8+ corren en Railway, con HTTPS y un solo proceso del backend. El
desarrollo y las pruebas siguen con MySQL local (constitución v2.2.0, principio I).

Todas las operaciones relacionadas con la base de datos pasarán por el backend.

---

# 9. Tecnologías

## 9.1 Frontend

* React.
* JavaScript.
* HTML.
* CSS.
* Consumo de API REST.

## 9.2 Backend

* Node.js.
* Express.
* JavaScript.
* ES Modules.

El backend utilizará:

```json
"type": "module"
```

Se utilizarán:

```javascript
import
export
```

No se utilizará:

```javascript
require
module.exports
```

---

## 9.3 Base de datos

* MySQL.
* Ejecución local.
* InnoDB.
* UTF-8 mediante `utf8mb4`.
* Llaves primarias.
* Llaves foráneas.

La base de datos no estará alojada en la nube durante el desarrollo del MVP. Desde el Sprint 6,
solo el entorno de producción usa MySQL 8+ administrado en Railway, con la zona horaria del gimnasio
en cada conexión y respaldos fuera del repositorio (constitución v2.2.0).

---

## 9.4 Seguridad

* JWT para autenticación.
* bcrypt para protección de contraseñas.
* Variables de entorno para credenciales.
* Validación de información en backend.
* Autorización mediante roles.
* Protección de información facial.

---

# 10. Estructura general del proyecto

La estructura propuesta será:

```text
proyecto-gimnasio/
│
├── client/
│   └── ...
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── middlewares/
│   ├── validators/
│   └── utils/
│
├── database/
│   ├── migrations/
│   ├── seeds/
│   ├── scripts/
│   └── README.md
│
├── docs/
│   ├── project-context.md
│   ├── reglas.md
│   └── sprints/
│
├── .env.example
├── .gitignore
└── README.md
```

---

# 11. Reglas generales de seguridad

1. Las contraseñas nunca deben almacenarse en texto plano.

2. Las contraseñas deben protegerse utilizando bcrypt.

3. Los secretos y credenciales deben almacenarse mediante variables de entorno.

4. El archivo `.env` no debe subirse al repositorio.

5. Debe existir un archivo `.env.example` sin información sensible.

6. El backend debe validar los permisos de cada usuario.

7. Ocultar una opción en el frontend no se considera una medida de seguridad suficiente.

8. El frontend nunca debe conectarse directamente a MySQL.

9. No se deben mostrar errores internos ni stack traces al usuario.

10. La información facial debe protegerse y utilizarse únicamente para identificación y control de acceso.

---

# 12. Reglas de negocio

## RN-01 - Registro de clientes

Un cliente debe existir en el sistema antes de poder asignarle una membresía, registrar pagos o asociarle información facial.

## RN-02 - Membresías

Toda membresía debe estar relacionada con un cliente y un tipo de membresía válido.

## RN-03 - Vigencia

Toda membresía debe contar con una fecha de inicio y una fecha de finalización.

## RN-04 - Estado de membresía

Una membresía puede encontrarse en alguno de los siguientes estados:

* Activa.
* Vencida.
* Suspendida.
* Cancelada.

## RN-05 - Pagos

Todo pago debe estar relacionado con un cliente y su membresía correspondiente.

## RN-06 - Historial de pagos

Los pagos registrados forman parte del historial financiero y no deben eliminarse de manera ordinaria.

## RN-07 - Acceso

Un cliente solamente puede ingresar cuando su membresía sea válida y se encuentre vigente.

## RN-08 - Membresía no válida

Una membresía vencida, suspendida, cancelada o inexistente debe provocar el rechazo del acceso.

## RN-09 - Reconocimiento facial

El sistema debe identificar al cliente mediante reconocimiento facial antes de realizar la validación de acceso.

## RN-10 - Registro de acceso

Todos los intentos de acceso deben registrarse.

## RN-11 - Acceso rechazado

Cuando un acceso sea rechazado, debe registrarse el motivo correspondiente.

## RN-12 - Información facial

La información facial solo debe utilizarse para identificación y control de acceso.

## RN-13 - Permisos

Las funciones disponibles deben depender del rol del usuario y los permisos deben validarse desde el backend.

## RN-14 - Información del cliente

Un cliente solamente puede consultar su propia información.

## RN-15 - Pagos parciales

Una membresía puede pagarse en varios abonos hasta liquidar su monto. El adeudo es el saldo
pendiente de las membresías no canceladas.

## RN-16 - Adeudo y acceso

Un adeudo pendiente no impide el acceso: el acceso depende solo de la identificación facial, del
estado del cliente y de la vigencia de la membresía.

## RN-17 - Suspensión de membresías

Solo el administrador puede suspender o reactivar una membresía, indicando el motivo. La
suspensión no compensa días: las fechas de la membresía no cambian.

## RN-18 - Sin periodo de tolerancia

Una membresía es válida hasta el final de su fecha de fin y está vencida a partir del día
siguiente.

## RN-19 - Cupo máximo por sesión

Una sesión de una clase nunca puede tener más reservas activas que su cupo máximo, aunque se
reserve al mismo tiempo desde varios lugares. Las reservas canceladas no ocupan lugar.

## RN-20 - Membresía vigente en la fecha de la sesión

Solo puede reservar un cliente activo con una membresía activa que cubra la fecha de la sesión. Un
adeudo pendiente no impide reservar.

## RN-21 - Sin reservas duplicadas ni empalmadas

Un cliente no puede tener dos reservas activas en la misma sesión ni en sesiones del mismo día cuyos
horarios se empalmen.

## RN-22 - Cancelación antes del inicio

Una reserva solo se puede cancelar antes de que empiece la clase. La reserva cancelada se conserva
en el historial.

## RN-23 - Asistencia el mismo día

La asistencia se marca el mismo día de la sesión, a partir de su hora de inicio. Las reservas sin
asistencia de días anteriores se muestran como "No asistió".

## RN-S5-01 - Consentimiento en el alta

Ningún cliente puede darse de alta sin un consentimiento vigente de datos personales registrado en
el backend.

## RN-S5-02 - Consentimiento biométrico independiente

Ningún rostro puede registrarse sin un consentimiento vigente de datos biométricos, independiente
del consentimiento de datos personales.

## RN-S5-03 - Datos de cada consentimiento

Cada consentimiento guarda el titular, el tipo, la versión del aviso aceptada, la fecha y hora, y el
usuario que lo registró.

## RN-S5-04 - Cambio de versión del aviso

Cuando cambia la versión del aviso, los consentimientos anteriores se conservan como historial y se
solicita una nueva aceptación en la siguiente interacción relevante.

## RN-S5-05 - Revocación biométrica

Al revocar el consentimiento biométrico se elimina el descriptor facial, pero los pagos, membresías y
accesos históricos no se eliminan (RN-06).

## RN-S5-06 - Sin exposición biométrica

El descriptor facial sigue sin exponerse en ninguna respuesta de la API (RN-S4-05).

## RN-S5-07 - Auditoría de consentimientos

Toda aceptación, revocación y eliminación biométrica se registra en `auditoria`.

---

# 13. Historias de usuario generales

## Autenticación

* **US-G01** - Como usuario, quiero iniciar sesión para acceder al sistema.

## Usuarios

* **US-G02** - Como administrador, quiero registrar usuarios para permitir el acceso al personal autorizado.

* **US-G03** - Como administrador, quiero asignar roles para controlar los permisos de cada usuario.

## Clientes

* **US-G04** - Como administrador o recepcionista, quiero registrar clientes para mantener su información organizada.

* **US-G05** - Como administrador o recepcionista, quiero modificar clientes para mantener actualizada su información.

* **US-G06** - Como cliente, quiero consultar mi información para conocer mis datos registrados.

## Membresías

* **US-G07** - Como administrador, quiero registrar tipos de membresía para definir los planes disponibles.

* **US-G08** - Como administrador o recepcionista, quiero asignar una membresía a un cliente.

* **US-G09** - Como administrador o recepcionista, quiero renovar una membresía.

## Pagos

* **US-G10** - Como administrador o recepcionista, quiero registrar pagos.

* **US-G11** - Como administrador, quiero consultar pagos y adeudos.

## Reconocimiento facial

* **US-G12** - Como administrador o recepcionista, quiero registrar la información facial de un cliente.

* **US-G13** - Como cliente, quiero identificarme mediante reconocimiento facial al ingresar.

## Acceso

* **US-G14** - Como sistema, quiero validar la membresía del cliente para determinar si puede ingresar.

* **US-G15** - Como administrador o recepcionista, quiero consultar los accesos registrados.

## Dashboard y reportes

* **US-G16** - Como administrador, quiero consultar información general del gimnasio mediante un dashboard.

* **US-G17** - Como administrador, quiero generar reportes de clientes, membresías, pagos y accesos.

## Auditoría

* **US-G18** - Como administrador, quiero consultar la auditoría para conocer las acciones importantes realizadas dentro del sistema.

---

# 14. Entidades y tablas

## 14.1 Tablas principales

| Tabla             | Descripción                                                                    |
| ----------------- | ------------------------------------------------------------------------------ |
| `usuarios`        | Almacena las cuentas de acceso al sistema y sus roles.                         |
| `clientes`        | Almacena la información de los clientes del gimnasio.                          |
| `tipos_membresia` | Contiene los diferentes planes de membresía disponibles.                       |
| `membresias`      | Relaciona un cliente con un tipo de membresía y registra su vigencia.          |
| `pagos`           | Registra los pagos realizados por los clientes.                                |
| `rostros`         | Almacena la información necesaria para identificar facialmente a los clientes. |
| `accesos`         | Registra los intentos de entrada al gimnasio.                                  |
| `auditoria`       | Registra acciones importantes realizadas dentro del sistema.                   |
| `avisos_privacidad` | Versiones del aviso de privacidad, con su texto y fecha de vigencia (Sprint 5). |
| `consentimientos` | Consentimientos de clientes y del personal: tipo, versión, estado y revocación (Sprint 5). |

---

## 14.2 Relaciones principales

```text
USUARIOS
   │
   └── controla el acceso al sistema


CLIENTES
   │
   ├── MEMBRESIAS
   │       │
   │       └── TIPOS_MEMBRESIA
   │
   ├── PAGOS
   │
   ├── ROSTROS
   │
   └── ACCESOS


USUARIOS
   │
   └── AUDITORIA
```

---

## 14.3 Relaciones entre tablas

### usuarios

Contendrá información como:

* `id_usuario`
* `nombre`
* `correo`
* `password`
* `rol`
* `estado`

---

### clientes

Contendrá información como:

* `id_cliente`
* `nombre`
* `apellido`
* `correo`
* `telefono`
* `direccion`
* `fecha_registro`
* `estado`

---

### tipos_membresia

Contendrá información como:

* `id_tipo_membresia`
* `nombre`
* `descripcion`
* `duracion`
* `precio`
* `estado`

---

### membresias

Contendrá información como:

* `id_membresia`
* `id_cliente`
* `id_tipo_membresia`
* `fecha_inicio`
* `fecha_fin`
* `estado`

---

### pagos

Contendrá información como:

* `id_pago`
* `id_cliente`
* `id_membresia`
* `monto`
* `fecha_pago`
* `metodo_pago`
* `estado`

---

### rostros

Contendrá información relacionada con la identificación facial del cliente.

* `id_rostro`
* `id_cliente`
* `descriptor_facial`
* `fecha_registro`
* `estado`

La forma definitiva de almacenar la información facial se definirá durante la etapa de diseño técnico.

---

### accesos

Contendrá información como:

* `id_acceso`
* `id_cliente`
* `fecha`
* `hora`
* `tipo`
* `resultado`
* `motivo_rechazo`

---

### auditoria

Contendrá información como:

* `id_auditoria`
* `id_usuario`
* `accion`
* `modulo`
* `fecha`
* `resultado`
* `descripcion`

---

# 15. Integridad de la base de datos

La base de datos debe utilizar:

* Llaves primarias para identificar registros.
* Llaves foráneas para establecer relaciones.
* Restricciones de integridad referencial.
* InnoDB.
* `utf8mb4`.

Las relaciones principales serán:

```text
clientes
   │
   ├──────────────< membresias
   │                    │
   │                    └──── tipos_membresia
   │
   ├──────────────< pagos
   │
   ├──────────────< rostros
   │
   └──────────────< accesos


usuarios
   │
   └──────────────< auditoria
```

---

# 16. Sprints del MVP

El MVP se desarrollará en **tres sprints**. El tercero se agregó el 2026-10-12 para el dashboard
administrativo, que ya formaba parte del alcance (sección 7.8).

## Sprint 1 - Base del sistema, usuarios y clientes

### Objetivo

Establecer la estructura inicial del sistema e implementar la autenticación, gestión de usuarios, roles y administración básica de clientes.

### Funcionalidades principales

* Inicio de sesión.
* Usuarios.
* Roles.
* Autenticación JWT.
* Protección de contraseñas con bcrypt.
* Registro de clientes.
* Consulta de clientes.
* Modificación de clientes.
* Consulta de información propia por parte del cliente.
* Estructura inicial de la base de datos MySQL.

---

## Sprint 2 - Membresías, pagos, reconocimiento facial y control de acceso

### Objetivo

Implementar la gestión de membresías y pagos, integrar el reconocimiento facial y establecer el control de acceso de los clientes de acuerdo con la vigencia de su membresía.

### Funcionalidades principales

* Tipos de membresía.
* Registro de membresías.
* Renovación de membresías.
* Registro de pagos.
* Consulta de pagos.
* Consulta de adeudos.
* Registro de información facial.
* Reconocimiento facial.
* Validación de membresías.
* Autorización de acceso.
* Rechazo de acceso.
* Registro de accesos.
* Auditoría.

---

## Sprint 3 - Dashboard administrativo

### Objetivo

Implementar el dashboard administrativo para que el administrador supervise de forma rápida el
estado de clientes, membresías, pagos, ingresos y accesos del gimnasio.

### Funcionalidades principales

* Clientes activos e inactivos.
* Clientes con membresía vigente, vencida y por vencer.
* Pagos, ingresos y adeudo total.
* Accesos autorizados, rechazados y rechazos por motivo.
* Evolución diaria por periodo.
* Acceso exclusivo del administrador.

### Mejoras futuras (fuera del MVP)

La gestión de entrenadores, la asignación de clientes a entrenadores, las rutinas, los objetivos y
el progreso de entrenamiento se propusieron para este sprint y se aplazaron; están descritos en la
sección 8 de `docs/sprint-3.md`.

---

## Sprint 4 - Clases grupales y reservas (ampliación posterior al MVP)

### Objetivo

Controlar el cupo y la asistencia de las clases grupales (spinning, yoga, funcional) mediante un
horario semanal y reservas hechas por recepción.

### Funcionalidades principales

* Registro, modificación y desactivación de clases semanales.
* Horario de los próximos 7 días con lugares disponibles.
* Reservas sin sobrecupo, solo para clientes con membresía vigente en la fecha de la sesión.
* Cancelación de reservas antes del inicio.
* Lista de reservados por sesión.
* Asistencia el día de la clase.

El detalle está en `docs/sprint-4.md` y en `specs/004-reservas-clases/`.

---

## Sprint 4 - Reportes, alertas de vencimiento y despliegue

### Objetivo

Dar al administrador reportes de ingresos y de accesos exportables, avisar a la recepción de las
membresías que están por vencer y dejar el sistema listo para desplegarse.

### Funcionalidades principales

* Reporte financiero de ingresos por periodo, con desgloses por método de pago y tipo de membresía.
* Reporte de accesos por periodo, con rechazos por motivo y horas pico.
* Exportación de ambos reportes a PDF y CSV.
* Alertas de membresías que vencen en 5 días o menos, para el administrador y la recepción, y
  resaltado en la ficha del cliente.
* Índices de base de datos (migración `007_reportes_indices.sql`) y caché de rostros para que el
  acceso facial responda en menos de 200 ms.
* Documentación de despliegue en el `README.md`.

El detalle está en `docs/sprint-4-reportes.md` y en `specs/005-reportes-alertas/`.

---

## Sprint 5 - Aviso de privacidad y consentimientos

### Objetivo

Incorporar un aviso de privacidad versionado y un mecanismo de consentimiento verificable, validado
en el backend y registrado con fecha y versión, para el alta de clientes y para el registro facial,
junto con la posibilidad de revocar el consentimiento y eliminar los datos biométricos.

### Funcionalidades principales

* Aviso de privacidad versionado y público, con enlaces desde el inicio de sesión, el pie, el alta
  de clientes y el registro facial.
* Consentimiento de datos personales obligatorio en el alta de clientes y opcional al editar a los
  clientes existentes.
* Consentimiento biométrico independiente, de la versión vigente, antes de activar la cámara del
  registro facial.
* Aceptación del aviso por el personal: el backend bloquea al personal que no aceptó la versión
  vigente.
* Revocación del consentimiento biométrico por el administrador, con eliminación física de las filas
  de `rostros` y retiro inmediato de la caché de reconocimiento. Se conservan pagos, membresías y
  accesos.
* Estado e historial de consentimientos en la ficha del cliente y filtro "Consentimiento pendiente".
* Tablas `avisos_privacidad` y `consentimientos` (migración `008_consentimientos.sql`).

El detalle está en `docs/sprint-5.md` y en `specs/006-privacidad-consentimientos/`.

## Sprint 6 - Despliegue en producción y cierre

### Objetivo

Publicar el sistema con HTTPS y costo $0 (frontend en Vercel Hobby, backend y MySQL 8+ en Railway),
con una configuración de producción segura, respaldos verificables y la evidencia de cierre del
curso.

### Funcionalidades principales

* Arranque de producción que exige `DB_PASSWORD`, `PRIVACY_CONTROLLER_*` y `CORS_ORIGIN` HTTPS.
* `Admin1234` rechazada en producción y administrador creado con `db:create-admin`, que pide la
  contraseña oculta.
* `railway.json` (migraciones automáticas antes de cada despliegue) y `frontend/vercel.json`
  (recarga de rutas de React).
* Hora del gimnasio en cada conexión a MySQL, aunque el servidor esté en UTC.
* Respaldo y restauración en Node (`db:backup` y `db:restore`) fuera del repositorio.
* Matriz de pruebas, auditoría con deuda técnica y paquete de entrega en `docs/`.

El detalle está en `docs/sprint-6.md` y en `specs/007-despliegue-produccion/`.

---

# 17. Criterios generales para considerar terminado el MVP

El MVP se considerará terminado cuando:

* El usuario pueda iniciar sesión.
* Los roles funcionen correctamente.
* Los permisos sean validados en backend.
* Los clientes puedan registrarse y consultarse.
* Las membresías puedan registrarse y renovarse.
* Los pagos puedan registrarse y consultarse.
* Se pueda identificar a un cliente mediante reconocimiento facial.
* El sistema pueda validar la vigencia de la membresía.
* El sistema autorice o rechace el acceso correctamente.
* Los accesos queden registrados.
* La información se almacene correctamente en MySQL.
* Los datos se consulten correctamente.
* Los errores previsibles sean manejados.
* Las funciones principales hayan sido probadas.
* No existan secretos dentro del repositorio.

---

# 18. Decisiones técnicas pendientes

Las decisiones del Sprint 1 y del Sprint 2 ya se resolvieron (driver `mysql2`, SQL directo,
`express-validator`, librería `@vladmandic/human`, almacenamiento cifrado de descriptores, métodos
de pago, pagos parciales, suspensión, tolerancia, cámara y condiciones de captura). Están
documentadas en `specs/001-base-usuarios-clientes/research.md`,
`specs/002-membresias-pagos-acceso/research.md` y en la sección 9 de `docs/sprint-2.md`.

Siguen pendientes:

* Librería de componentes para React.
* Manejo de estado en React.
* Diseño definitivo del dashboard.

Resueltas en la feature 005 (ver `specs/005-reportes-alertas/research.md`):

* ~~Formato de los reportes~~: reportes en pantalla con totales, desgloses y detalle paginado.
* ~~Formato de exportación de reportes~~: PDF con `jspdf` y `jspdf-autotable`, y CSV en UTF-8 con
  BOM, ambos generados en el navegador.

Resueltas en la feature 007 (ver `specs/007-despliegue-produccion/research.md` y la constitución
v2.2.0, "Decisiones resueltas"):

* ~~Método de despliegue~~ y ~~servicio de hosting~~: Vercel Hobby para el frontend y Railway para
  el backend y MySQL 8+, costo $0, aprobados por el equipo el 2026-11-28.

---

# 19. Convenciones de desarrollo

## Código

* El código del backend utilizará ES Modules.
* Los nombres de variables y funciones podrán utilizar términos técnicos en inglés cuando sea necesario.
* La documentación del proyecto se redactará en español.
* Los comentarios del código se escribirán en español.
* Los nombres de las tablas de MySQL se escribirán en minúsculas.
* Las relaciones entre tablas utilizarán llaves primarias y foráneas.

## Git

Las ramas utilizarán:

```text
feature/<nombre>
```

para nuevas funcionalidades.

Para correcciones:

```text
fix/<nombre>
```

No se trabajará directamente sobre `main`.

Los commits deben ser pequeños y relacionados con una sola funcionalidad.

---

# 20. Estructura de la base de datos en el repositorio

Los scripts relacionados con MySQL se almacenarán en:

```text
database/
├── migrations/
├── seeds/
├── scripts/
└── README.md
```

Los cambios de estructura deberán agregarse mediante nuevos scripts numerados.

Los archivos físicos de datos de MySQL no deben almacenarse en Git.

---

# 21. Variables de entorno

La conexión con MySQL deberá utilizar variables de entorno:

```text
DB_HOST
DB_PORT
DB_USER
DB_PASSWORD
DB_NAME
```

También se podrán agregar variables relacionadas con JWT y otras configuraciones sensibles.

El archivo `.env` no debe subirse al repositorio.

Debe existir:

```text
.env.example
```

sin información sensible.

---

# 22. Principios de desarrollo

1. El frontend y backend deben mantenerse separados.

2. El frontend nunca debe acceder directamente a MySQL.

3. La lógica de negocio debe permanecer principalmente en los servicios del backend.

4. Los controladores deben encargarse de recibir solicitudes y devolver respuestas.

5. Las rutas deben mantenerse organizadas.

6. Los permisos deben validarse en el backend.

7. Las reglas de negocio deben mantenerse consistentes.

8. No se deben agregar funcionalidades fuera del alcance sin aprobación.

9. El desarrollo debe seguir el orden de los sprints.

10. Las funcionalidades deben probarse antes de considerarse terminadas.

---

# 23. Resultado esperado del proyecto

Al finalizar el MVP se espera contar con un sistema web funcional para la administración de un gimnasio.

El flujo principal será:

```text
Registro del cliente
        ↓
Asignación de membresía
        ↓
Registro de pago
        ↓
Registro facial
        ↓
Identificación del cliente
        ↓
Validación de membresía
        ↓
┌─────────────────────┐
│ ¿Membresía vigente? │
└─────────┬───────────┘
          │
     ┌────┴────┐
     │         │
    Sí         No
     │         │
     ▼         ▼
  Acceso    Acceso
 autorizado rechazado
     │         │
     └────┬────┘
          ↓
   Registro del acceso
```

El sistema deberá permitir que el personal autorizado administre la información del gimnasio y que el acceso de los clientes se controle de acuerdo con su identidad y estado de membresía.
