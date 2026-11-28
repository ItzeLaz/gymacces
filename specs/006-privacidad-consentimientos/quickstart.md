# Guía de validación (quickstart): Aviso de privacidad y consentimientos

**Feature**: `006-privacidad-consentimientos` · Contrato: [contracts/api.md](./contracts/api.md) ·
Modelo: [data-model.md](./data-model.md)

## 1. Requisitos previos

- XAMPP con MariaDB en marcha, y `backend/.env`, `database/.env` y `frontend/.env` configurados.
- Opcional: en `backend/.env`, `PRIVACY_CONTROLLER_NAME` y `PRIVACY_CONTROLLER_ADDRESS`. Sin ellas,
  el aviso muestra "[Responsable por configurar]".
- Aplicar la migración 008 en la base de desarrollo **sin borrar datos** (no usar `db:reset`):

  ```powershell
  cd database; npm run db:migrate; npm run db:check-encoding
  ```

  Resultado esperado: "Migración aplicada: 008_consentimientos.sql" y ningún texto dañado.

## 2. Pruebas automáticas

```powershell
cd backend; npm test
cd ../frontend; npm test; npm run build
```

Resultado esperado: 0 pruebas fallidas en las dos carpetas. Las pruebas usan `gym_access_test`, que
se recrea con las migraciones 001 a 008.

## 3. Recorrido manual

### 3.1 Aviso público (historia 1)

1. Sin iniciar sesión, abre `/privacy`. Debe mostrar la versión 1.0, la fecha de vigencia, el texto
   por secciones y el responsable (o el marcador).
2. Comprueba el enlace "Aviso de privacidad" en el inicio de sesión y en el pie de cualquier página.

### 3.2 Aceptación del personal (historia 5)

1. Inicia sesión como recepcionista. Debe aparecer solo el aviso con el botón "Acepto el aviso de
   privacidad"; el menú no permite entrar a los módulos.
2. Pulsa el botón. Debe abrirse la página principal sin volver a iniciar sesión.
3. Cierra sesión y vuelve a entrar: ya no se pide la aceptación.

### 3.3 Alta de cliente (historia 2)

1. En "Nuevo cliente", llena los datos sin marcar la casilla: el botón Guardar debe estar
   deshabilitado.
2. Marca la casilla y guarda. En la ficha, "Datos personales" debe decir "Vigente · versión 1.0" con
   la fecha.
3. Contra la API, sin la interfaz: `POST /api/clients` sin `acepta_aviso` debe responder 400
   `CONSENT_REQUIRED`, y el cliente no debe existir.

### 3.4 Cliente existente pendiente (historia 2 y Clarifications)

1. En Clientes, filtra por "Consentimiento pendiente": aparecen los clientes anteriores a la feature.
2. Edita uno sin marcar la casilla: se guarda y sigue pendiente.
3. Edítalo marcando la casilla: pasa a "Vigente" y desaparece del filtro.

### 3.5 Consentimiento biométrico (historia 3)

1. Abre "Registrar rostro" de un cliente con datos personales vigentes: la cámara no se activa hasta
   marcar la casilla biométrica y pulsar "Registrar consentimiento y activar cámara".
2. Registra el rostro y comprueba que el cliente entra en la estación de acceso.
3. Un cliente con rostro anterior a la feature aparece como "Por actualizar · Previa al aviso" y
   sigue entrando en la estación (Clarifications, pregunta 1).

### 3.6 Revocación (historia 4)

1. Como administrador, en la ficha del cliente del paso 3.5, pulsa "Revocar consentimiento
   biométrico". Debe aparecer la advertencia de eliminación permanente; escribe el motivo y
   confirma.
2. Sin reiniciar el backend, ese cliente se presenta en la estación: el intento se rechaza como
   "Rostro no identificado".
3. En la ficha: "Datos biométricos: Revocado". Pagos, membresías y accesos siguen completos.
4. Comprueba en la base que no queda información facial:

   ```sql
   SELECT COUNT(*) FROM rostros WHERE id_cliente = <id>;   -- 0
   ```

5. Como recepcionista, la ficha no muestra el botón de revocar, y la API responde 403 a
   `POST /api/clients/<id>/consents/biometric/revocation`.

### 3.7 Historial (historia 6)

Como administrador, la ficha muestra el historial con el tipo, la versión, el estado, quién registró
y, en el revocado, la fecha, el usuario y el motivo. Como recepcionista solo se ve el estado.

## 4. Criterios de éxito medidos a mano

| Criterio | Cómo medirlo |
|---|---|
| SC-005 | Abrir `/privacy` sin sesión y cronometrar hasta ver el texto (menos de 2 s) |
| SC-006 | Desde "Iniciar sesión" hasta la página principal tras aceptar (menos de 1 minuto) |
| SC-007 | Desde la lista de clientes hasta ver el historial de uno (menos de 30 s) |

## 5. Resultados de validación

**Fecha**: 2026-11-28 · **Navegador**: Google Chrome · **Recorrido**: la autora, a mano (T053).

| Sección | Qué se comprobó | Resultado |
|---|---|---|
| 3.1 Aviso público | El aviso se abre en `/privacy` sin iniciar sesión | Aprobada |
| 3.2 Aceptación del personal | Al iniciar sesión, el administrador y la recepcionista ven la pantalla de aceptación y, tras aceptar, entran al sistema | Aprobada |
| 3.3 Alta de cliente | Guardar queda bloqueado sin la casilla del aviso | Aprobada |
| 3.5 Consentimiento biométrico | La cámara no se activa sin registrar el consentimiento biométrico; con él, el registro procede y la estación reconoce al cliente | Aprobada |
| 3.6 Revocación | El administrador revoca con motivo; se elimina el rostro y la estación responde "Acceso no autorizado"; la membresía y los pagos se conservan; después, la recepcionista registra un consentimiento nuevo y un nuevo registro facial | Aprobada |
| 3.6 Permisos | La recepcionista no ve el botón "Revocar consentimiento biométrico" | Aprobada |
| 3.7 Historial | La ficha muestra fecha, versión y estado de cada consentimiento, y el administrador ve el historial | Aprobada |

No se registraron por separado:

- La sección 3.4 (cliente existente pendiente). La cubren las pruebas automáticas de `ClientForm.test.jsx` y `consents-clients.test.js`.
- Los tiempos de SC-005, SC-006 y SC-007. Durante el recorrido no hubo demoras perceptibles, pero no se cronometraron.
