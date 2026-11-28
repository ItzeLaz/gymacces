-- Migración 008: aviso de privacidad versionado y consentimientos (feature 006, Sprint 5).
-- No modifica las migraciones 001 a 007 (constitución, principio IV).

-- Versiones del aviso. La vigente es la de mayor vigente_desde que ya empezó; "previa" nunca es
-- vigente: identifica los consentimientos dados con la casilla del Sprint 2 (research R-03, R-07).
CREATE TABLE IF NOT EXISTS avisos_privacidad (
  version VARCHAR(20) NOT NULL,
  vigente_desde DATETIME NULL,
  texto MEDIUMTEXT NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version),
  UNIQUE KEY uq_avisos_vigente_desde (vigente_desde)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Consentimientos de clientes (datos personales y biométricos) y del personal (datos personales).
-- Un titular tiene como máximo un consentimiento vigente por tipo; el resto es historial (R-06).
CREATE TABLE IF NOT EXISTS consentimientos (
  id_consentimiento INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_cliente INT UNSIGNED NULL,
  id_usuario INT UNSIGNED NULL,
  tipo ENUM('datos_personales', 'datos_biometricos') NOT NULL,
  version VARCHAR(20) NOT NULL,
  estado ENUM('vigente', 'reemplazado', 'revocado') NOT NULL DEFAULT 'vigente',
  aceptado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  registrado_por INT UNSIGNED NOT NULL,
  reemplazado_en DATETIME NULL,
  revocado_en DATETIME NULL,
  revocado_por INT UNSIGNED NULL,
  motivo_revocacion VARCHAR(255) NULL,
  id_cliente_vigente INT UNSIGNED AS (IF(estado = 'vigente', id_cliente, NULL)) STORED,
  id_usuario_vigente INT UNSIGNED AS (IF(estado = 'vigente', id_usuario, NULL)) STORED,
  PRIMARY KEY (id_consentimiento),
  UNIQUE KEY uq_consentimientos_cliente_vigente (id_cliente_vigente, tipo),
  UNIQUE KEY uq_consentimientos_usuario_vigente (id_usuario_vigente, tipo),
  KEY idx_consentimientos_cliente (id_cliente, aceptado_en),
  KEY idx_consentimientos_usuario (id_usuario, aceptado_en),
  CONSTRAINT chk_consentimientos_titular CHECK ((id_cliente IS NULL) <> (id_usuario IS NULL)),
  CONSTRAINT chk_consentimientos_personal CHECK (id_usuario IS NULL OR tipo = 'datos_personales'),
  CONSTRAINT chk_consentimientos_revocacion CHECK (
    (estado = 'revocado') = (revocado_en IS NOT NULL AND revocado_por IS NOT NULL AND motivo_revocacion IS NOT NULL)
  ),
  CONSTRAINT chk_consentimientos_revocable CHECK (estado <> 'revocado' OR tipo = 'datos_biometricos'),
  CONSTRAINT fk_consentimientos_clientes FOREIGN KEY (id_cliente)
    REFERENCES clientes (id_cliente) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_consentimientos_usuarios FOREIGN KEY (id_usuario)
    REFERENCES usuarios (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_consentimientos_avisos FOREIGN KEY (version)
    REFERENCES avisos_privacidad (version) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_consentimientos_registrado_por FOREIGN KEY (registrado_por)
    REFERENCES usuarios (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_consentimientos_revocado_por FOREIGN KEY (revocado_por)
    REFERENCES usuarios (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Versión especial para los rostros registrados antes del aviso (Clarifications, pregunta 1)
INSERT INTO avisos_privacidad (version, vigente_desde, texto) VALUES (
  'previa',
  NULL,
  'Consentimiento otorgado con la casilla del registro facial antes de la publicación del aviso de privacidad (Sprint 2).'
);

-- Versión inicial. Texto académico propuesto: debe revisarlo el responsable del proyecto.
-- Los marcadores {{RESPONSABLE_NOMBRE}} y {{RESPONSABLE_DOMICILIO}} los sustituye el backend (R-04).
INSERT INTO avisos_privacidad (version, vigente_desde, texto) VALUES (
  '1.0',
  '2026-11-28 00:00:00',
  '## Responsable del tratamiento

{{RESPONSABLE_NOMBRE}}, con domicilio en {{RESPONSABLE_DOMICILIO}}, es responsable del tratamiento de los datos personales que se recaban en el gimnasio mediante el sistema GymAccess.

## Datos que se recaban

De los clientes: nombre, apellido, teléfono, correo electrónico y dirección; las membresías contratadas, los pagos realizados y el registro de cada intento de acceso al gimnasio.

Del personal (administración, recepción y entrenadores): nombre, correo electrónico y rol dentro del sistema, así como las acciones que realiza en él.

## Datos biométricos

Con la autorización expresa del cliente, independiente de la aceptación de este aviso, se registra información facial en forma de vectores numéricos cifrados. No se guardan fotografías.

La información facial se usa únicamente para identificar al cliente en el punto de acceso del gimnasio y validar su membresía. No se usa para vigilancia, seguimiento ni ninguna otra finalidad.

## Finalidades

Administrar el registro de clientes y sus membresías; registrar pagos y adeudos; controlar el acceso al gimnasio; administrar las cuentas del personal; y conservar el historial necesario para aclaraciones y revisiones.

## Transferencias

Los datos no se transfieren a terceros. Se almacenan en el servidor del gimnasio y solo los consulta el personal autorizado según su rol.

## Conservación

Los datos se conservan mientras exista la relación con el gimnasio. El historial de pagos y de accesos se conserva aunque se revoque el consentimiento biométrico, porque forma parte del registro financiero y de control del gimnasio.

## Derechos y revocación del consentimiento

El titular puede solicitar en la recepción del gimnasio el acceso, la rectificación o la cancelación de sus datos, o la oposición a su tratamiento.

En cualquier momento puede revocar su consentimiento para el tratamiento de datos biométricos: al hacerlo, su información facial se elimina de forma permanente y deja de usarse para identificarlo en el punto de acceso. Podrá seguir entrando al gimnasio por los medios que este determine.

## Cambios al aviso

Cuando este aviso cambie, se publicará la nueva versión en esta misma página con su fecha de vigencia y se solicitará de nuevo la aceptación.'
);

-- Consentimientos existentes: cada cliente con información facial (activa o desactivada) dio la
-- casilla del Sprint 2; se conserva como versión previa, con la fecha y el usuario de su registro
-- facial más reciente (FR-021, research R-07).
INSERT INTO consentimientos (id_cliente, tipo, version, estado, aceptado_en, registrado_por)
SELECT r.id_cliente, 'datos_biometricos', 'previa', 'vigente', r.creado_en, r.registrado_por
FROM rostros r
WHERE r.id_rostro = (SELECT MAX(r2.id_rostro) FROM rostros r2 WHERE r2.id_cliente = r.id_cliente);
