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
   - Crear el proyecto con la plantilla MySQL y un servicio desde el repositorio (raíz `/`, con
     `railway.json`).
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

*(Se llena después del recorrido: fecha, navegador, URL desplegada (sin credenciales), resultado de
cada sección y lo que no se pudo medir.)*
