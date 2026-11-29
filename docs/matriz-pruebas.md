# Matriz de pruebas en producción — GymAccess

Plantilla de la historia 5 de `specs/007-despliegue-produccion/spec.md` (FR-016). Se llena sobre la
URL pública después del despliegue. Los resultados se copian a la bitácora de calidad de Notion
(vistas 4.1, 4.2 y 4.3) y cada defecto se enlaza a su incidencia de Jira.

## Datos de la ejecución

| Campo | Valor |
|---|---|
| URL probada (sin credenciales) | Frontend `https://gymacces.vercel.app`; backend `https://gymacces-production-26139076.up.railway.app` |
| Fecha | 2026-11-28 |
| Navegador y versión | |
| Versión probada (commit) | |
| Responsable | La autora |

Las contraseñas de las cuentas **no** se escriben en este documento.

## Cuentas usadas

| Cuenta | Rol |
|---|---|
| Administrador principal | administrador (creado con `db:create-admin`) |
| Demo administrador | administrador |
| Demo recepcionista | recepcionista |
| Demo entrenador | entrenador |
| Visitante | sin sesión |

## Casos

Columna **Resultado**: `Aprobado`, `No aprobado`, `Pendiente` (todavía no se prueba) o
`No verificado` (no se probará en producción). **Defecto y seguimiento** solo se llena si no se
aprueba.

| ID | Requisito | Rol o cuenta | Pasos | Resultado esperado | Resultado | Evidencia | Fecha | Defecto y seguimiento |
|---|---|---|---|---|---|---|---|---|
| MP-001 | US3, RN-S6-06 | Visitante | Abrir `https://gymacces.vercel.app` | Carga con HTTPS (candado), muestra el inicio de sesión y el frontend se conecta al backend | Aprobado | Navegador: HTTPS y API conectada | 2026-11-28 | |
| MP-002 | US2, SC-002 | Administrador principal | Iniciar sesión con las credenciales de producción | Entra al sistema y pide aceptar el aviso la primera vez | Aprobado | Sesión iniciada y aviso aceptado | 2026-11-28 | |
| MP-003 | US2-6, RN-S6-02 | Visitante | Intentar iniciar sesión con cualquier correo y `Admin1234` | "Correo o contraseña incorrectos", igual que con otra contraseña equivocada | Aprobado | Con `admin.demo`: "Correo o contraseña incorrectos" | 2026-11-28
| MP-004 | US2-7 | Demo administrador | En Usuarios, crear un usuario con `Admin1234` | "Esa contraseña no está permitida en producción." | Aprobado | "Esa contraseña no está permitida en producción." | 2026-11-28
| MP-005 | Flujo 3, RN-S5-01 | Administrador principal | Registrar un cliente con consentimiento de datos personales | Cliente creado y consentimiento vigente | Aprobado | Alta del cliente en producción | 2026-11-28 | |
| MP-006 | Flujo 3 | Demo recepcionista | Asignar una membresía al cliente | Membresía activa con fechas correctas | Aprobado | 3 membresías activas creadas en producción; una membresía encimada se rechaza con "Usa la renovación" | 2026-11-28
| MP-007 | Flujo 3 | Demo recepcionista | Registrar un pago | Pago registrado y adeudo actualizado | Aprobado | 3 pagos registrados, uno por método, reflejados en el reporte | 2026-11-28
| MP-008 | Flujo 3, RN-S5-02 | Administrador principal | Registrar el consentimiento biométrico y el rostro | La cámara se activa solo después del consentimiento; el rostro queda activo | Aprobado | Registro facial en producción | 2026-11-28 | |
| MP-009 | Flujo 3, RN-07 | Administrador principal | Estación de acceso con el cliente registrado | Acceso autorizado | Aprobado | Similitud 0.9133, por HTTPS | 2026-11-28 | |
| MP-010 | RN-11 | Demo recepcionista | Estación de acceso con una persona no registrada | Acceso rechazado con el motivo | No verificado | No se probó en producción por tiempo | 2026-11-28
| MP-011 | Flujo 3 | Administrador principal | Consultar los accesos | Aparece el acceso de MP-009 con fecha y hora correctas | Aprobado | Reporte de accesos | 2026-11-28 | |
| MP-012 | R-05, FR-021 | Administrador principal | Revisar la hora de un acceso registrado después de las 18:00 (hora del gimnasio) | Hora local, no UTC, y en el día correcto | Aprobado | Acceso a las 8:45 p. m.; hora pico 20:00-20:59 en el reporte de accesos | 2026-11-28 | |
| MP-013 | Flujo 3, R-06 | Administrador principal | Abrir el dashboard | Indicadores y gráficas con los datos de la prueba | Aprobado | Dashboard en MySQL 8 de Railway | 2026-11-28 | |
| MP-014 | Flujo 3, R-06 | Administrador principal | Generar el reporte financiero | El reporte de ingresos muestra los datos | Aprobado | Reporte de ingresos en MySQL 8 de Railway | 2026-11-28 | |
| MP-015 | Flujo 3 | Administrador principal | Exportar el reporte financiero a PDF y CSV | Los dos archivos se descargan con tildes correctas | Aprobado | PDF con encabezado, totales y desgloses; el CSV abre en Excel (la fecha muestra ##### solo por el ancho de la columna) | 2026-11-28
| MP-016 | US3-2, FR-008 | Visitante | Abrir `/privacy` sin sesión y recargar | Muestra el aviso con el responsable real; no hay 404 | Aprobado | Recarga de `/privacy` sin sesión | 2026-11-28
| MP-017 | US3-3, SC-004 | Administrador principal | Recargar `/clients` | La página se vuelve a cargar sin 404 | Aprobado | Recarga en el navegador | 2026-11-28 | |
| MP-018 | US3-3, SC-004 | Administrador principal | Recargar `/clients/<id>` | La ficha se vuelve a cargar sin 404 | No verificado | No se probó en producción por tiempo; misma regla de `vercel.json` que MP-017 | 2026-11-28
| MP-019 | Permisos | Demo entrenador | Buscar Pagos, Reportes y el dashboard financiero | No ve los módulos financieros | No verificado | No se probó en producción por tiempo; permisos cubiertos por las pruebas automáticas del backend | 2026-11-28
| MP-020 | Permisos | Demo recepcionista (`recepcion.demo`) | Buscar Reportes en el menú | No ve Reportes | Aprobado | Menú sin Reportes | 2026-11-28 | |
| MP-021 | Permisos | Demo recepcionista | Abrir la ficha de un cliente con consentimiento biométrico | No ve el botón de revocar | No verificado | No se probó en producción por tiempo; cubierto por las pruebas automáticas de la feature 006 | 2026-11-28
| MP-022 | FR-020 | Administrador principal | Crear las tres cuentas de demostración | Demo administrador, recepcionista y entrenador creadas | Aprobado | Lista de Usuarios | 2026-11-28 | |
| MP-023 | US2-2, FR-005 | Autora | `db:create-admin` con una contraseña débil y después una fuerte | Rechaza la débil y crea el administrador con la fuerte | Aprobado | Salida del comando | 2026-11-28 | |
| MP-024 | US2, FR-003 | Administrador principal | Revisar el aviso de privacidad al aceptarlo | Muestra el responsable configurado, no `[Responsable por configurar]` | Aprobado | Pantalla del aviso | 2026-11-28 | |
| MP-025 | US3-5 | Visitante | Abrir `https://gymacces-production-26139076.up.railway.app/api/health` | `{"data":{"status":"ok"}}` | Aprobado | Respuesta del navegador | 2026-11-28 | |
| MP-026 | R-06, SC-008 | Administrador principal | Usar el dashboard y los reportes contra MySQL 8 de Railway | Sin errores de `ONLY_FULL_GROUP_BY` | Aprobado | MP-011 a MP-014 (sustituye la suite contra MySQL 8, T053) | 2026-11-28 | |
| MP-027 | RN-S6-01, SC-001 | Autora | En Railway, vaciar temporalmente `PRIVACY_CONTROLLER_NAME` y volver a desplegar | El despliegue falla con "Faltan variables de entorno obligatorias: PRIVACY_CONTROLLER_NAME" y sigue la versión anterior. Restaurar la variable | No verificado | No se ejecutó para no afectar el sistema publicado; cubierto por `env.test.js` | 2026-11-28
| MP-028 | RN-S6-03, US1-5 | Autora | Desde la consola de otra página, `fetch` a `/api/health` | El navegador bloquea la respuesta por CORS | No verificado | No se probó en producción por tiempo; cubierto por `cors.test.js` | 2026-11-28
| MP-029 | RN-S6-04 | Autora | Abrir una ruta inexistente de la API | Mensaje genérico sin trazas | Aprobado | `/api/no-existe` responde `NOT_FOUND` sin trazas | 2026-11-28
| MP-030 | RN-S6-05, SC-010 | Autora | Búsquedas de secretos y respaldos de `docs/auditoria-produccion.md` | Sin resultados | Aprobado | T050 de `tasks.md` (repositorio) | 2026-11-28 | |
| MP-031 | SC-006 | Autora | Respaldar producción y restaurar en `gym_access_restore` en local | "Restauración completa…" sin texto dañado | Aprobado | 13 tablas y 36 filas restauradas | 2026-11-28 | |
| MP-032 | Seguridad | Autora | Retirar la conexión pública de MySQL en Railway después de usarla | La base ya no acepta conexiones desde internet | Aprobado | Settings de MySQL en Railway | 2026-11-28 | |
| MP-033 | SC-005 | Autora | `railway ssh` y `npm run measure:access --prefix backend` | Percentil 95 menor a 200 ms. Anotar el método | No verificado | Medido en local, no en el servidor: percentil 95 de 32 ms | 2026-11-28
| MP-034 | US4-3 | Autora | (No se ejecuta en producción) | Cubierto por la prueba local de migración fallida | No verificado | `backend/tests/database.test.js` | | |
| MP-035 | SC-009 | Autora | Capturas de facturación de Vercel y Railway | $0 y sin tarjeta registrada, sin datos personales visibles | Aprobado | Vercel Hobby sin cargos; Railway Trial sin método de pago ni historial de cobros | 2026-11-28
| MP-036 | US3, `/models/` | Visitante | Abrir `https://gymacces.vercel.app/models/no-existe.json` | 404, no la aplicación | Aprobado | `/models/no-existe.json` responde 404 | 2026-11-28
| MP-037 | FR-020 | Autora | Al terminar la evaluación, desactivar las tres cuentas de demostración | Las cuentas ya no pueden iniciar sesión | Pendiente | | | |

## Resumen

| Aprobados | No aprobados | Pendientes | No verificados | Defectos abiertos |
|---|---|---|---|---|
| 28 | 0 | 1 | 8 | 0 |

El dictamen de producción está en `docs/auditoria-produccion.md`.

## Notas

- **No verificados** (MP-010, MP-018, MP-019, MP-021, MP-027, MP-028, MP-033 y MP-034): no se
  probaron en producción, por tiempo o para no afectar el sistema publicado. Su comportamiento está
  cubierto por las pruebas automáticas o por una medición local, como indica cada fila.
- **Pendiente** (MP-037): desactivar las cuentas de demostración se hace después de la evaluación.
- **Observación menor**: el formulario de Usuarios indica "Entre 8 y 72 caracteres" (regla del
  Sprint 1), mientras que el administrador de producción exige 12. Registrada como deuda técnica en
  `docs/auditoria-produccion.md`.
