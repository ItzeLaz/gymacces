# Guía de validación (quickstart): Despliegue en producción y cierre del proyecto

**Feature**: `007-despliegue-produccion` | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Esta guía comprueba de extremo a extremo que la feature funciona. Los comandos exactos de cada
script están en [contracts/cli.md](./contracts/cli.md) y el comportamiento esperado del backend en
[contracts/backend-produccion.md](./contracts/backend-produccion.md). Los pasos del despliegue
quedan en el `README.md`; aquí solo se valida.

## 1. Requisitos previos

- Node 24, el MariaDB de XAMPP en marcha y `database/.env`, `backend/.env` y `frontend/.env` de
  desarrollo.
- Cuentas de Vercel (Hobby) y Railway (prueba), sin tarjeta.
- Para respaldar y crear el administrador: `database/.env.production` con la conexión **pública** de
  MySQL de Railway. Comprobar que Git lo ignora:

  ```powershell
  git check-ignore database/.env.production   # debe imprimir la ruta
  ```

## 2. Pruebas automáticas (en local)

```powershell
cd backend;  npm test
cd frontend; npm test; npm run build
```

Deben pasar al 100 % (SC-008). Las pruebas nuevas cubren:

- El arranque en producción con variables faltantes y `CORS_ORIGIN` inválido.
- El rechazo de `Admin1234` en el inicio de sesión y en los usuarios.
- La política de contraseña de producción y la creación del administrador con entradas inyectadas.
- El respaldo y la restauración de `gym_access_test` en `gym_access_test_restore`: mismas filas,
  tildes, columnas generadas, conversión de `utf8mb4_0900_ai_ci`, rechazo de una carpeta dentro del
  repositorio y de una base protegida.
- El desfase horario de las conexiones.

## 3. Validación en local

### 3.1 Arranque en producción (historia 1)

1. Con `$env:NODE_ENV='production'`, quitar una a la vez `DB_PASSWORD`, `PRIVACY_CONTROLLER_NAME` y
   `PRIVACY_CONTROLLER_ADDRESS`, y ejecutar `npm start` en `backend/`. Resultado esperado: el backend
   termina con "Faltan variables de entorno obligatorias: ..." y sin valores.
2. Con `CORS_ORIGIN=http://localhost:5173`: termina con el mensaje de CORS.
3. Sin `NODE_ENV=production`: arranca como siempre.

### 3.2 Respaldo y restauración (historia 4, aclaración 2)

1. `npm run db:backup -- --out ./respaldos` dentro de `database/`: se niega por estar dentro del
   repositorio.
2. `npm run db:backup`: crea `~/gymaccess-respaldos/gym_access_<fecha>.sql.gz`.
3. `npm run db:restore -- --file <ruta> --target gym_access`: se niega (base de la aplicación).
4. `npm run db:restore -- --file <ruta> --target gym_access_restore`: "Restauración completa…".
5. Repetir el paso 4: se niega porque ya hay tablas. Con `--replace`, restaura.
6. Comprobar que `git status` no muestra ningún respaldo.

## 4. Validación en producción

### 4.1 Despliegue (historia 3)

1. **Railway**:
   - Crear el proyecto con la plantilla MySQL y un servicio desde el repositorio (raíz `/`).
   - En **Settings** del servicio, escribir Build Command, Pre-deploy Command, Start Command y
     Healthcheck Path con los valores del `README.md`. Railway ignora `railway.json` en los
     servicios nuevos (*Config as Code* está obsoleto y deja de leerse el 1 de diciembre de 2026);
     el archivo queda solo como referencia.
   - Cargar las variables de research R-03 y desplegar.
   - En los registros, el comando previo muestra "Migración aplicada: 001…008" y `/api/health`
     responde 200.
2. **Vercel**:
   - Importar el repositorio con Root Directory `frontend`.
   - Definir `VITE_API_URL` y `VITE_FACE_MODELS_URL` en Production y desplegar.
3. **CORS**: `CORS_ORIGIN` en Railway es la URL de Vercel. Volver a desplegar el backend.
4. **Recarga de rutas**: abrir `https://<app>.vercel.app/clients` sin sesión, recargar y ver el
   inicio de sesión. Después de entrar, recargar `/clients/1`: no hay 404.
5. **Modelos**: `https://<app>.vercel.app/models/<inexistente>` responde 404.
6. **Migraciones repetidas**: volver a desplegar sin cambios. En los registros aparece "La base
   'railway' ya está al día."

### 4.2 Administrador de producción (historia 2)

1. En PowerShell, `npm run db:create-admin -- --env .env.production` dentro de `database/`:
   - Confirmar el nombre de la base.
   - Probar `Admin1234`: se rechaza.
   - Probar `Corta1`: se rechaza por la regla.
   - Usar una contraseña fuerte: "Administrador de producción creado".
2. En Git Bash, el mismo comando se niega a pedir la contraseña.
3. En la URL pública, iniciar sesión con la cuenta nueva y aceptar el aviso de privacidad. El aviso
   muestra el responsable real, no `[Responsable por configurar]`.
4. Desde **Usuarios**, intentar crear un usuario con `Admin1234`: error "Esa contraseña no está
   permitida en producción."
5. Crear las tres cuentas de demostración (FR-020).

### 4.3 Compatibilidad con MySQL 8+ (research R-06)

Ejecutar la suite del backend contra una base `gym_access_test` en el MySQL de Railway, con las
variables definidas solo en la sesión de PowerShell, **sin copiar ni crear archivos `.env` de
producción**. El comando exacto está en la tarea de compatibilidad de `tasks.md`. Debe pasar
completa (sin `access-performance.test.js`). Al terminar, se borra la base `gym_access_test` de
Railway y se cierra la ventana de PowerShell.

### 4.3.1 Migración fallida en el despliegue (historia 4, criterio 3)

**No verificado en producción**: no se despliega una migración rota a propósito. Se cubre con la
prueba local de que `db:migrate` termina con código 1 y no registra la migración que falla. Que
Railway conserve la versión anterior cuando el comando previo falla es comportamiento documentado
del proveedor y se anota como tal en la matriz.

### 4.4 Flujo principal y matriz (historias 5 y 6)

1. Llenar `docs/matriz-pruebas.md` sobre la URL pública, con las cuentas de demostración.
2. Ejecutar `npm run measure:access` con `railway ssh` y registrar el percentil 95 (SC-005).
3. Respaldar producción con `npm run db:backup -- --env .env.production` y restaurarlo en
   `gym_access_restore` (SC-006).
4. Completar `docs/auditoria-produccion.md` con su dictamen y `docs/paquete-entrega.md`.
5. Ejecutar las búsquedas de secretos y respaldos de la auditoría (SC-010).

## 5. Resultados de validación

Recorrido en producción del 2026-11-28 (resultados reportados por la autora).

| Sección | Resultado |
|---|---|
| 4.1 Backend en Railway | Desplegado en `https://gymacces-production-26139076.up.railway.app`; `/api/health` responde `ok` |
| 4.1 Configuración de Railway | `railway.json` fue ignorado (servicio nuevo, *Config as Code* obsoleto). Los comandos se configuraron en Settings: Build `npm ci --prefix database && npm ci --prefix backend`, Pre-deploy `npm run db:migrate --prefix database`, Start `npm start --prefix backend`, Healthcheck `/api/health` |
| 4.1 Migraciones | 001 a 008 aplicadas por el comando previo al despliegue; la base tiene 13 tablas (12 del sistema y `schema_migrations`) |
| 4.1 Frontend en Vercel | Conectado al backend (CORS con la URL de Vercel) |
| 4.2 Administrador de producción | Creado con `db:create-admin`; el comando rechazó una contraseña débil antes de aceptar una fuerte |
| 4.2 Aviso de privacidad | Muestra el responsable configurado en `PRIVACY_CONTROLLER_*` |
| 4.4 Acceso facial | Acceso autorizado en producción por HTTPS, con similitud 0.9133 y la hora local del gimnasio correcta |
| 4.4 Respaldo y restauración | Respaldo de producción (13 tablas, 36 filas) restaurado en `gym_access_restore` en local, sin texto dañado (SC-006) |
| Seguridad | La conexión pública de MySQL de Railway se retiró después de crear el administrador y respaldar |

**Resultados finales** (detalle en `docs/matriz-pruebas.md` y dictamen en
`docs/auditoria-produccion.md`):

- Matriz: 28 casos aprobados, 1 pendiente (MP-037, desactivar las cuentas de demostración después
  de la evaluación) y 8 no verificados en producción, sin defectos.
- 4.1: recarga de `/clients` y `/privacy` sin 404, y `/models/no-existe.json` responde 404.
- 4.2: las tres cuentas de demostración están creadas; `Admin1234` se rechaza al iniciar sesión y
  en Usuarios.
- 4.3: compatibilidad con MySQL 8+ verificada en producción con el dashboard y los reportes. La
  suite automática no se ejecutó contra MySQL 8.
- 4.4: membresías, pagos y exportación a PDF y CSV aprobados.
- SC-009: Vercel Hobby sin cargos y Railway Trial sin método de pago ni historial de cobros.
- Dictamen: **Apto con riesgos aceptados**.

**No medido o no verificado**:

- SC-005: percentil 95 medido solo en local (32 ms), no en el servidor.
- US4-3 (migración fallida en el despliegue): no verificado en producción, cubierto por la prueba
  local.
- MP-010, MP-018, MP-019, MP-021, MP-027 y MP-028: no verificados en producción, cubiertos por las
  pruebas automáticas.
- Migraciones repetidas (4.1, paso 6): no registradas.
- SC-003: no medido por otra persona.
- La conexión pública de MySQL se retiró: para volver a ejecutar `db:backup` o `db:create-admin`
  desde la computadora hay que habilitarla de nuevo temporalmente.
