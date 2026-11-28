-- Migración 007: índices faltantes para reportes, alertas de vencimiento y acceso facial
-- (feature 005, research R-03). No crea tablas: los reportes se calculan al consultar.
-- Los demás índices que usan los reportes ya existen desde las migraciones 001 a 006.

ALTER TABLE membresias ADD KEY idx_membresias_estado_fin (estado, fecha_fin);

ALTER TABLE rostros ADD KEY idx_rostros_estado (estado);
