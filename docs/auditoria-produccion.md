# Auditoría de producción y deuda técnica — GymAccess

Historia 6 de `specs/007-despliegue-produccion/spec.md` (FR-017 y FR-018). Revisión hecha el
2026-11-28 sobre la rama `007-despliegue-produccion`. Cada hallazgo indica cómo volver a
comprobarlo.

## Hallazgos

| ID | Revisión | Archivo | Descripción y riesgo | Decisión | Comando de verificación |
|---|---|---|---|---|---|
| AU-01 | ES Modules | ninguno | No hay `require(` ni `module.exports` en el código del backend ni en los scripts de `database/`. Riesgo: Bajo | Corregido (sin hallazgos) | `git grep -nE "require\(\|module\.exports" -- backend/src backend/scripts database/scripts database/seeds` |
| AU-02 | SQL parametrizado | `backend/src/models/*.js` | Las consultas interpolan solo fragmentos internos: listas de columnas constantes (`COLUMNS`, `VIEW_SELECT`), condiciones `where` armadas con `?` y asignaciones `UPDATE` filtradas por la lista blanca `UPDATABLE`. Los valores del usuario siempre van como parámetros. Riesgo: Bajo | Riesgo aceptado | ``git grep -nE '(execute\|query)\(\s*`[^`]*\$\{' -- backend/src database/scripts`` y revisión de cada resultado |
| AU-03 | SQL parametrizado | `backend/src/config/db.js`, `database/scripts/backup.js`, `database/scripts/restore.js`, `database/scripts/migrate.js` | Interpolaciones que no son entrada del usuario: `SET time_zone = '<desfase>'` (valor calculado por `offsetFor`, con formato `±HH:MM` validado), y nombres de base o tabla con comillas invertidas en `CREATE DATABASE`, `DROP TABLE` y `SHOW CREATE TABLE` (el destino de `db:restore` se valida con `^[A-Za-z0-9_]{1,64}$`; las tablas vienen de `SHOW TABLES`). MySQL no permite parametrizar identificadores. Riesgo: Bajo | Riesgo aceptado | Igual que AU-02; pruebas `timezone.unit.test.js` y `restaurar_rechaza_un_nombre_de_base_invalido` |
| AU-04 | Secretos | ninguno | No hay secretos reales en el repositorio. La búsqueda solo encuentra la contraseña de prueba `Prueba2026` de `backend/tests/helpers/db.js` y textos de validación del frontend. Riesgo: Bajo | Corregido (sin hallazgos) | `git grep -nIE "(password\|secret\|key)\s*[:=]\s*['\"][^'\"]{6,}" -- . ':!*.test.js' ':!specs/' ':!*package-lock.json'` |
| AU-05 | Secretos | ninguno | Ningún `.env`, respaldo `.sql.gz` ni carpeta `respaldos/` está versionado; `.gitignore` los excluye y `database/.env.production` queda ignorado por `.env.*`. Riesgo: Bajo | Corregido (sin hallazgos) | `git ls-files \| grep -E "\.env$\|\.sql\.gz$\|respaldos/"` y `git check-ignore -v database/.env.production` |
| AU-06 | Configuración | `backend/src/config/env.js` | En producción el backend no arranca sin `DB_PASSWORD`, `PRIVACY_CONTROLLER_*` ni con `CORS_ORIGIN` que no sea HTTPS público. Riesgo: Bajo | Corregido | `npm test` (`env.test.js`, `origin.unit.test.js`, `cors.test.js`) |
| AU-07 | Configuración | `backend/src/services/auth.service.js`, `backend/src/validators/common.js` | `Admin1234` no sirve en producción para iniciar sesión ni al crear o editar usuarios. Riesgo: Bajo | Corregido | `npm test` (`production-password.test.js`) |
| AU-08 | Configuración | `backend/src/config/db.js` | Railway corre en UTC: sin corrección, `NOW()` y las agrupaciones por día del dashboard usarían la fecha UTC (un acceso a las 19:00 contaría al día siguiente). Cada conexión fija la hora del gimnasio (FR-021, R-05). Riesgo: Alto antes de corregir | Corregido | `npm test` (`timezone.unit.test.js`) y caso MP-012 de la matriz |
| AU-09 | MySQL 8+ | consultas de reportes y dashboard | Compatibilidad con `ONLY_FULL_GROUP_BY` de MySQL 8 (R-06). Se verificó en producción: el dashboard, el reporte de accesos y el reporte de ingresos funcionan contra el MySQL 8 de Railway sin errores. No se ejecutó la suite automática contra MySQL 8; la autora decidió que la verificación en producción cubre la tarea T053. Riesgo: Bajo | Corregido (sin hallazgos) | Casos MP-011 a MP-014 y MP-026 de `docs/matriz-pruebas.md` |
| AU-10 | Configuración | Pre-deploy Command de Railway | US4-3 (una migración que falla detiene el despliegue) **no se verificó en producción**: no se despliega una migración rota a propósito. Está cubierto en local por la prueba de migración fallida (`db:migrate` sale con 1 y no registra la migración). Riesgo: Bajo | Riesgo aceptado | `npm test` (`database.test.js`, `una_migracion_que_falla_no_se_registra_y_el_comando_sale_con_error`) |
| AU-11 | Rendimiento | `backend/src/services/faces.service.js` | La identificación facial responde en menos de 200 ms: con 1 000 rostros en caché en la prueba automática, y con `measure:access` en local (percentil 95 de 32 ms). No se midió en el servidor de Railway (SC-005 queda medido solo en local). Riesgo: Bajo | Riesgo aceptado | `npm test` (`access-performance.test.js`) y `npm run measure:access --prefix backend` |
| AU-12 | Dependencias | `backend/package-lock.json` | `npm audit --omit=dev` reportaba 2 vulnerabilidades transitivas de Express: `body-parser` 2.3.0 (alta, DoS con cuerpos comprimidos) y `qs` 6.16.0 (moderada, DoS en `stringify`). Se corrigió con `npm audit fix` (sin `--force`, sin dependencias nuevas): `body-parser` 2.4.0 y `qs` 6.17.1. La suite del backend sigue en verde (396 de 396). `frontend/` y `database/` no tienen vulnerabilidades. Riesgo: Medio antes de corregir | Corregido | `cd backend; npm audit --omit=dev` (0 vulnerabilidades) |
| AU-13 | Configuración | `railway.json` | Railway ignora `railway.json` en los servicios nuevos: su configuración como código (*Config as Code*) está obsoleta y deja de leerse el 1 de diciembre de 2026. En el despliegue real, Build Command, Pre-deploy Command, Start Command y Healthcheck Path se configuraron en Settings del servicio con los mismos valores. El archivo se conserva solo como referencia; si se edita, no cambia el servicio, así que puede quedar desalineado. Riesgo: Bajo | Riesgo aceptado | Comparar Settings del servicio en Railway con `railway.json` |
| AU-14 | Configuración | `backend/src/validators/common.js`, `frontend/src/pages/UserForm.jsx` | El formulario de Usuarios y la API aceptan contraseñas de 8 a 72 caracteres (regla del Sprint 1, con `Admin1234` prohibida en producción), mientras que el administrador de producción (`db:create-admin`) exige 12 o más con mayúscula, minúscula y número. Las cuentas de demostración se crearon con 12 o más por indicación (FR-020), pero el sistema no lo obliga. Riesgo: Bajo | Pendiente (deuda técnica) | Revisar el mensaje del formulario de Usuarios y `PASSWORD_MESSAGE` de `common.js` |

## Deuda técnica

| Tema | Situación | Decisión |
|---|---|---|
| Modo sin conexión (GYM-12) | La estación de acceso necesita conexión al backend | Riesgo aceptado para el curso |
| Un solo proceso del backend | La caché de rostros vive en memoria; una réplica en Settings de Railway | Riesgo aceptado; escalar exigiría una caché compartida |
| Usuario de MySQL | Railway entrega el usuario de la plantilla (`root`) en lugar de uno con permisos solo sobre la base (R-03) | Riesgo aceptado en el plan sin costo |
| Respaldos | Manuales (`db:backup`), antes de cada despliegue y una vez por semana; no hay respaldos programados | Pendiente (deuda técnica) |
| Plan gratuito de Railway | Al terminar la prueba de 30 días los recursos bajan y el servicio puede tardar más | Riesgo aceptado (R-01) |
| Contraseñas del personal | El formulario de Usuarios dice "Entre 8 y 72 caracteres" y el administrador de producción exige 12 (AU-14) | Pendiente (deuda técnica menor): unificar la regla de producción para todo el personal |
| Tamaño del frontend | Vite avisa de un bloque de más de 500 kB por la librería de reconocimiento facial | Pendiente (deuda técnica): dividir el código con importaciones dinámicas |

## Decisiones de despliegue

El método de despliegue y el hosting (Vercel Hobby y Railway, costo $0) están aprobados por el
equipo el 2026-11-28 en la constitución v2.2.0, "Decisiones resueltas". La tarea T051 lo refleja en
Jira y Notion.

## Dictamen

**Apto con riesgos aceptados** (2026-11-28).

**Justificación**:

- La matriz de pruebas (`docs/matriz-pruebas.md`) tiene 28 de 37 casos aprobados en producción y
  ninguno no aprobado ni defectos abiertos.
- El flujo principal completo funciona en la URL pública con HTTPS: inicio de sesión de producción,
  alta de clientes con consentimiento, membresías, pagos, registro facial con consentimiento
  biométrico, acceso facial autorizado con la hora local correcta, consulta de accesos, dashboard y
  reportes exportados a PDF y CSV.
- La configuración de producción es segura: `Admin1234` se rechaza al iniciar sesión y en Usuarios,
  el administrador se creó con la regla fuerte, el aviso muestra el responsable configurado, los
  errores no muestran trazas y no hay secretos ni respaldos en el repositorio (AU-04 a AU-07).
- La base MySQL 8 de Railway funciona con el dashboard y los reportes (AU-09), y el respaldo de
  producción se restauró sin pérdidas en local (SC-006). La conexión pública de MySQL se retiró
  después de usarla.
- El costo es $0 y no hay método de pago registrado en Vercel ni en Railway (SC-009).
- `npm audit` no reporta vulnerabilidades (AU-12).

**Riesgos aceptados**:

- Ocho casos no se verificaron en producción, por tiempo o para no afectar el sistema publicado
  (MP-010, MP-018, MP-019, MP-021, MP-027, MP-028, MP-033 y MP-034). Su comportamiento está
  cubierto por las 396 pruebas automáticas del backend, las 134 del frontend o una medición local.
- El percentil 95 del acceso facial se midió en local (32 ms) y no en el servidor (AU-11).
- La migración fallida durante el despliegue no se probó en producción (AU-10).
- `railway.json` se conserva solo como referencia; la configuración real está en Settings de
  Railway (AU-13).
- Deuda técnica menor: un solo proceso del backend, usuario de MySQL de la plantilla, respaldos
  manuales, plan gratuito de Railway tras la prueba, tamaño del frontend y la regla de contraseñas
  del personal (AU-14).
- SC-003 no se midió con otra persona.

**Condición**: desactivar las tres cuentas de demostración al terminar la evaluación (MP-037,
FR-020).
