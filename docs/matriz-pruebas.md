# Matriz de pruebas en producción — GymAccess

Plantilla de la historia 5 de `specs/007-despliegue-produccion/spec.md` (FR-016). Se llena sobre la
URL pública después del despliegue. Los resultados se copian a la bitácora de calidad de Notion
(vistas 4.1, 4.2 y 4.3) y cada defecto se enlaza a su incidencia de Jira.

## Datos de la ejecución

| Campo | Valor |
|---|---|
| URL probada (sin credenciales) | Frontend `https://gymacces.vercel.app`; backend `https://gymacces-production-26139076.up.railway.app` |
| Fecha | 2026-11-28 (primer recorrido) |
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
| MP-003 | US2-6, RN-S6-02 | Visitante | Intentar iniciar sesión con cualquier correo y `Admin1234` | "Credenciales inválidas", igual que con otra contraseña equivocada | Pendiente | | | |
| MP-004 | US2-7 | Demo administrador | En Usuarios, crear un usuario con `Admin1234` | "Esa contraseña no está permitida en producción." | Pendiente | | | |
| MP-005 | Flujo 3, RN-S5-01 | Administrador principal | Registrar un cliente con consentimiento de datos personales | Cliente creado y consentimiento vigente | Aprobado | Alta del cliente en producción | 2026-11-28 | |
| MP-006 | Flujo 3 | Demo recepcionista | Asignar una membresía al cliente | Membresía activa con fechas correctas | Pendiente | | | |
| MP-007 | Flujo 3 | Demo recepcionista | Registrar un pago | Pago registrado y adeudo actualizado | Pendiente | | | |
| MP-008 | Flujo 3, RN-S5-02 | Administrador principal | Registrar el consentimiento biométrico y el rostro | La cámara se activa solo después del consentimiento; el rostro queda activo | Aprobado | Registro facial en producción | 2026-11-28 | |
| MP-009 | Flujo 3, RN-07 | Administrador principal | Estación de acceso con el cliente registrado | Acceso autorizado | Aprobado | Similitud 0.9133, por HTTPS | 2026-11-28 | |
| MP-010 | RN-11 | Demo recepcionista | Estación de acceso con una persona no registrada | Acceso rechazado con el motivo | Pendiente | | | |
| MP-011 | Flujo 3 | Administrador principal | Consultar los accesos | Aparece el acceso de MP-009 con fecha y hora correctas | Aprobado | Reporte de accesos | 2026-11-28 | |
| MP-012 | R-05, FR-021 | Administrador principal | Revisar la hora de un acceso registrado después de las 18:00 (hora del gimnasio) | Hora local, no UTC, y en el día correcto | Aprobado | Acceso a las 8:45 p. m.; hora pico 20:00-20:59 en el reporte de accesos | 2026-11-28 | |
| MP-013 | Flujo 3, R-06 | Administrador principal | Abrir el dashboard | Indicadores y gráficas con los datos de la prueba | Aprobado | Dashboard en MySQL 8 de Railway | 2026-11-28 | |
| MP-014 | Flujo 3, R-06 | Administrador principal | Generar el reporte financiero | El reporte de ingresos muestra los datos | Aprobado | Reporte de ingresos en MySQL 8 de Railway | 2026-11-28 | |
| MP-015 | Flujo 3 | Administrador principal | Exportar el reporte financiero a PDF y CSV | Los dos archivos se descargan con tildes correctas | Pendiente | | | |
| MP-016 | US3-2, FR-008 | Visitante | Abrir `/privacy` sin sesión y recargar | Muestra el aviso con el responsable real; no hay 404 | Pendiente | | | |
| MP-017 | US3-3, SC-004 | Administrador principal | Recargar `/clients` | La página se vuelve a cargar sin 404 | Aprobado | Recarga en el navegador | 2026-11-28 | |
| MP-018 | US3-3, SC-004 | Administrador principal | Recargar `/clients/<id>` | La ficha se vuelve a cargar sin 404 | Pendiente | | | |
| MP-019 | Permisos | Demo entrenador | Buscar Pagos, Reportes y el dashboard financiero | No ve los módulos financieros | Pendiente | | | |
| MP-020 | Permisos | Demo recepcionista (`recepcion.demo`) | Buscar Reportes en el menú | No ve Reportes | Aprobado | Menú sin Reportes | 2026-11-28 | |
| MP-021 | Permisos | Demo recepcionista | Abrir la ficha de un cliente con consentimiento biométrico | No ve el botón de revocar | Pendiente | | | |
| MP-022 | FR-020 | Administrador principal | Crear las tres cuentas de demostración | Demo administrador, recepcionista y entrenador creadas | Aprobado | Lista de Usuarios | 2026-11-28 | |
| MP-023 | US2-2, FR-005 | Autora | `db:create-admin` con una contraseña débil y después una fuerte | Rechaza la débil y crea el administrador con la fuerte | Aprobado | Salida del comando | 2026-11-28 | |
| MP-024 | US2, FR-003 | Administrador principal | Revisar el aviso de privacidad al aceptarlo | Muestra el responsable configurado, no `[Responsable por configurar]` | Aprobado | Pantalla del aviso | 2026-11-28 | |
| MP-025 | US3-5 | Visitante | Abrir `https://gymacces-production-26139076.up.railway.app/api/health` | `{"data":{"status":"ok"}}` | Aprobado | Respuesta del navegador | 2026-11-28 | |
| MP-026 | R-06, SC-008 | Administrador principal | Usar el dashboard y los reportes contra MySQL 8 de Railway | Sin errores de `ONLY_FULL_GROUP_BY` | Aprobado | MP-011 a MP-014 (sustituye la suite contra MySQL 8, T053) | 2026-11-28 | |
| MP-027 | RN-S6-01, SC-001 | Autora | En Railway, vaciar temporalmente `PRIVACY_CONTROLLER_NAME` y volver a desplegar | El despliegue falla con "Faltan variables de entorno obligatorias: PRIVACY_CONTROLLER_NAME" y sigue la versión anterior. Restaurar la variable | Pendiente | | | |
| MP-028 | RN-S6-03, US1-5 | Autora | Desde la consola de otra página, `fetch` a `/api/health` | El navegador bloquea la respuesta por CORS | Pendiente | | | |
| MP-029 | RN-S6-04 | Autora | Abrir una ruta inexistente de la API | Mensaje genérico sin trazas | Pendiente | | | |
| MP-030 | RN-S6-05, SC-010 | Autora | Búsquedas de secretos y respaldos de `docs/auditoria-produccion.md` | Sin resultados | Aprobado | T050 de `tasks.md` (repositorio) | 2026-11-28 | |
| MP-031 | SC-006 | Autora | Respaldar producción y restaurar en `gym_access_restore` en local | "Restauración completa…" sin texto dañado | Aprobado | 13 tablas y 36 filas restauradas | 2026-11-28 | |
| MP-032 | Seguridad | Autora | Retirar la conexión pública de MySQL en Railway después de usarla | La base ya no acepta conexiones desde internet | Aprobado | Settings de MySQL en Railway | 2026-11-28 | |
| MP-033 | SC-005 | Autora | `railway ssh` y `npm run measure:access --prefix backend` | Percentil 95 menor a 200 ms. Anotar el método | Pendiente | | | |
| MP-034 | US4-3 | Autora | (No se ejecuta en producción) | Cubierto por la prueba local de migración fallida | No verificado | `backend/tests/database.test.js` | | |
| MP-035 | SC-009 | Autora | Capturas de facturación de Vercel y Railway | $0 y sin tarjeta registrada, sin datos personales visibles | Pendiente | | | |
| MP-036 | US3, `/models/` | Visitante | Abrir `https://gymacces.vercel.app/models/no-existe.json` | 404, no la aplicación | Pendiente | | | |
| MP-037 | FR-020 | Autora | Al terminar la evaluación, desactivar las tres cuentas de demostración | Las cuentas ya no pueden iniciar sesión | Pendiente | | | |

## Resumen

| Aprobados | No aprobados | Pendientes | No verificados | Defectos abiertos |
|---|---|---|---|---|
| 19 | 0 | 17 | 1 | 0 |

El dictamen de producción está en `docs/auditoria-produccion.md`.
