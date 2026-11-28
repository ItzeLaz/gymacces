# Matriz de pruebas en producción — GymAccess

Plantilla de la historia 5 de `specs/007-despliegue-produccion/spec.md` (FR-016). Se llena sobre la
URL pública después del despliegue. Los resultados se copian a la bitácora de calidad de Notion
(vistas 4.1, 4.2 y 4.3) y cada defecto se enlaza a su incidencia de Jira.

## Datos de la ejecución

| Campo | Valor |
|---|---|
| URL probada (sin credenciales) | |
| Fecha | |
| Navegador y versión | |
| Versión probada (commit) | |
| Responsable | |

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

Columna **Resultado**: `Aprobado` o `No aprobado`. **Defecto y seguimiento** solo se llena si no
se aprueba.

| ID | Requisito | Rol o cuenta | Pasos | Resultado esperado | Resultado | Evidencia | Fecha | Defecto y seguimiento |
|---|---|---|---|---|---|---|---|---|
| MP-001 | US3, RN-S6-06 | Visitante | Abrir la URL pública | Carga con HTTPS (candado) y muestra el inicio de sesión | | | | |
| MP-002 | US2, SC-002 | Administrador principal | Iniciar sesión con las credenciales de producción | Entra al sistema y pide aceptar el aviso la primera vez | | | | |
| MP-003 | US2-6, RN-S6-02 | Visitante | Intentar iniciar sesión con cualquier correo y `Admin1234` | "Credenciales inválidas", igual que con otra contraseña equivocada | | | | |
| MP-004 | US2-7 | Demo administrador | En Usuarios, crear un usuario con `Admin1234` | "Esa contraseña no está permitida en producción." | | | | |
| MP-005 | Flujo 3, RN-S5-01 | Demo recepcionista | Registrar un cliente con nombre con tildes y consentimiento de datos personales | Cliente creado; el nombre se ve con tildes y el consentimiento queda vigente | | | | |
| MP-006 | Flujo 3 | Demo recepcionista | Asignar una membresía al cliente | Membresía activa con fechas correctas | | | | |
| MP-007 | Flujo 3 | Demo recepcionista | Registrar un pago | Pago registrado y adeudo actualizado | | | | |
| MP-008 | Flujo 3, RN-S5-02 | Demo recepcionista | Registrar el consentimiento biométrico y el rostro | La cámara se activa solo después del consentimiento; el rostro queda activo | | | | |
| MP-009 | Flujo 3, RN-07 | Demo recepcionista | Estación de acceso con el cliente registrado | Acceso autorizado | | | | |
| MP-010 | RN-11 | Demo recepcionista | Estación de acceso con una persona no registrada o un cliente vencido | Acceso rechazado con el motivo | | | | |
| MP-011 | Flujo 3 | Demo administrador | Consultar el historial de accesos | Aparecen MP-009 y MP-010 con fecha y hora correctas | | | | |
| MP-012 | R-05, FR-021 | Demo administrador | Revisar en el dashboard un acceso registrado después de las 18:00 (hora del gimnasio) | Cuenta en el día correcto, no en el día siguiente (UTC) | | | | |
| MP-013 | Flujo 3 | Demo administrador | Abrir el dashboard | Indicadores y gráficas con los datos de la prueba | | | | |
| MP-014 | Flujo 3 | Demo administrador | Generar el reporte financiero y exportarlo a PDF y CSV | Los dos archivos se descargan con tildes correctas | | | | |
| MP-015 | US3-2, FR-008 | Visitante | Abrir `/privacy` sin sesión y recargar | Muestra el aviso con el responsable real; no hay 404 | | | | |
| MP-016 | US3-3, SC-004 | Demo administrador | Recargar `/clients` y `/clients/<id>` | La página se vuelve a cargar sin 404 | | | | |
| MP-017 | Permisos | Demo entrenador | Intentar abrir Pagos, Reportes y Dashboard financiero | No ve los módulos financieros; la API responde 403 | | | | |
| MP-018 | Permisos | Demo recepcionista | Buscar Reportes y el botón de revocar consentimiento | No ve Reportes ni el botón de revocar | | | | |
| MP-019 | RN-S6-01, SC-001 | Autora | En Railway, vaciar temporalmente `PRIVACY_CONTROLLER_NAME` y volver a desplegar | El despliegue falla con "Faltan variables de entorno obligatorias: PRIVACY_CONTROLLER_NAME" y sigue la versión anterior. Restaurar la variable | | | | |
| MP-020 | RN-S6-03, US1-5 | Autora | Desde otro origen (por ejemplo, la consola de otra página), `fetch` a `/api/health` | El navegador bloquea la respuesta por CORS | | | | |
| MP-021 | RN-S6-04 | Autora | Provocar un error (por ejemplo, un identificador inexistente en la URL de la API) | Mensaje genérico sin trazas | | | | |
| MP-022 | RN-S6-05, SC-010 | Autora | Ejecutar las búsquedas de secretos y respaldos de `docs/auditoria-produccion.md` | Sin resultados | | | | |
| MP-023 | SC-006 | Autora | Respaldar producción y restaurar en `gym_access_restore` en local | "Restauración completa…" con las mismas filas y sin texto dañado | | | | |
| MP-024 | SC-005 | Autora | `railway ssh` y `npm run measure:access --prefix backend` | Percentil 95 menor a 200 ms. Anotar el método: servidor (`railway ssh`) o respaldo local (`access-performance.test.js`) | | | | |
| MP-025 | US4-3 | Autora | (No se ejecuta en producción) | No verificado en producción; cubierto por la prueba local de migración fallida | No verificado | `backend/tests/database.test.js` | | |
| MP-026 | SC-009 | Autora | Capturas de facturación de Vercel y Railway | $0 y sin tarjeta registrada, sin datos personales visibles | | | | |
| MP-027 | FR-020 | Autora | Al terminar la evaluación, desactivar las tres cuentas de demostración | Las cuentas ya no pueden iniciar sesión | | | | |

## Resumen

| Aprobados | No aprobados | No verificados | Defectos abiertos |
|---|---|---|---|
| | | | |

El dictamen de producción está en `docs/auditoria-produccion.md`.
