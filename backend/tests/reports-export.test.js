import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { exportAccessReport } from '../src/services/reports.service.js';
import { resetTestDatabase, createUser, createClient, closePool } from './helpers/db.js';
import { createMembership, createMembershipType } from './helpers/factories.js';
import { tokenFor, bearer } from './helpers/auth.js';

// Exportación de reportes a PDF y CSV (feature 005, historia 4). El servidor entrega los datos
// completos y audita; el archivo se arma en el navegador (research R-04).

after(closePool);

const PERIODO = { desde: '2026-10-01', hasta: '2026-10-31' };

const auditRows = async () => (await pool.execute('SELECT * FROM auditoria ORDER BY id_auditoria')).at(0);

describe('exportación con datos', () => {
  let admin;
  let adminToken;
  let cliente;

  before(async () => {
    await resetTestDatabase();
    admin = await createUser({ rol: 'administrador', nombre: 'Admin Exporta' });
    adminToken = tokenFor(admin);
    const tipo = await createMembershipType({ nombre: 'Mensual' });
    cliente = await createClient({ nombre: 'José', apellido: 'Muñoz' });
    const membresia = await createMembership({ id_cliente: cliente.id_cliente, id_tipo_membresia: tipo.id_tipo_membresia });
    const pagos = Array.from({ length: 120 }, (_, i) => [
      cliente.id_cliente,
      membresia.id_membresia,
      '10.50',
      'efectivo',
      'pagado',
      `2026-10-${String((i % 28) + 1).padStart(2, '0')} 09:${String(i % 60).padStart(2, '0')}:00`,
    ]);
    await pool.query('INSERT INTO pagos (id_cliente, id_membresia, monto, metodo_pago, estado, fecha_pago) VALUES ?', [pagos]);
    const accesos = Array.from({ length: 70 }, (_, i) => [
      i % 7 === 0 ? null : cliente.id_cliente,
      i % 7 === 0 ? 'rechazado' : 'autorizado',
      i % 7 === 0 ? 'rostro_no_identificado' : null,
      admin.id_usuario,
      `2026-10-${String((i % 28) + 1).padStart(2, '0')} 07:${String(i % 60).padStart(2, '0')}:00.000`,
    ]);
    await pool.query('INSERT INTO accesos (id_cliente, resultado, motivo, registrado_por, fecha_hora) VALUES ?', [accesos]);
  });

  it('exporta_el_detalle_completo_sin_paginar_y_con_meta', async () => {
    const exportado = await request(app)
      .get('/api/reports/financial/export')
      .query({ ...PERIODO, formato: 'csv' })
      .set(bearer(adminToken));
    assert.equal(exportado.status, 200);
    assert.equal(exportado.body.data.detalle.length, 120, 'el detalle no se pagina');
    const pantalla = (await request(app).get('/api/reports/financial').query(PERIODO).set(bearer(adminToken))).body.data;
    assert.equal(exportado.body.data.total, pantalla.total, 'los totales son los mismos que en pantalla');
    assert.deepEqual(exportado.body.data.por_metodo, pantalla.por_metodo);
    const { meta } = exportado.body;
    assert.equal(meta.total, 120);
    assert.equal(meta.formato, 'csv');
    assert.equal(meta.incluye_detalle, true);
    assert.ok(!Number.isNaN(Date.parse(meta.generado_en)), 'generado_en es una fecha');
    assert.deepEqual(meta.generado_por, { id_usuario: admin.id_usuario, nombre: 'Admin Exporta' });

    const accesos = await request(app)
      .get('/api/reports/access/export')
      .query({ ...PERIODO, formato: 'pdf' })
      .set(bearer(adminToken));
    assert.equal(accesos.status, 200);
    assert.equal(accesos.body.data.detalle.length, 70);
    assert.equal(accesos.body.data.por_hora.length, 24);
    assert.equal(accesos.body.meta.formato, 'pdf');
    assert.equal(accesos.body.meta.incluye_detalle, true);
  });

  it('valida_el_formato_de_exportacion', async () => {
    for (const query of [PERIODO, { ...PERIODO, formato: 'xlsx' }]) {
      const response = await request(app).get('/api/reports/financial/export').query(query).set(bearer(adminToken));
      assert.equal(response.status, 400);
      assert.equal(
        response.body.error.details.find((detalle) => detalle.field === 'formato').message,
        'El formato debe ser "pdf" o "csv".',
      );
    }
  });

  it('registra_auditoria_de_cada_exportacion', async () => {
    await pool.execute('DELETE FROM auditoria');
    await request(app).get('/api/reports/financial/export').query({ ...PERIODO, formato: 'pdf' }).set(bearer(adminToken));
    await request(app)
      .get('/api/reports/access/export')
      .query({ ...PERIODO, formato: 'csv', resultado: 'rechazado' })
      .set(bearer(adminToken));
    const filas = await auditRows();
    assert.equal(filas.length, 2, 'cada exportación deja una fila');
    filas.forEach((fila) => {
      assert.equal(fila.accion, 'reporte.exportar');
      assert.equal(fila.entidad, 'reportes');
      assert.equal(Number(fila.id_registro), 0);
      assert.equal(fila.id_usuario, admin.id_usuario);
      assert.ok(!fila.descripcion.includes('Muñoz'), 'la descripción no tiene nombres de clientes');
      assert.ok(!fila.descripcion.includes('10.50'), 'la descripción no tiene montos');
    });
    assert.equal(filas[0].descripcion, 'Ingresos PDF 2026-10-01 a 2026-10-31; método: todos');
    assert.equal(filas[1].descripcion, 'Accesos CSV 2026-10-01 a 2026-10-31; cliente: todos; resultado: rechazado');
  });

  it('un_csv_rechazado_por_tamano_no_se_audita', async () => {
    await pool.execute('DELETE FROM auditoria');
    await assert.rejects(
      exportAccessReport({ ...PERIODO, id_cliente: null, resultado: null }, 'csv', admin, { csvLimit: 3 }),
      (error) => {
        assert.equal(error.status, 422);
        assert.equal(error.message, 'El reporte tiene demasiados registros para exportar. Reduce el periodo.');
        return true;
      },
    );
    assert.equal((await auditRows()).length, 0, 'un CSV rechazado no deja auditoría');
  });
});

describe('exportación en PDF con muchos registros', () => {
  let adminToken;

  before(async () => {
    await resetTestDatabase();
    const admin = await createUser({ rol: 'administrador' });
    adminToken = tokenFor(admin);
    const filas = Array.from({ length: 5001 }, (_, i) => [
      null,
      'rechazado',
      'rostro_no_identificado',
      admin.id_usuario,
      `2026-10-${String((i % 28) + 1).padStart(2, '0')} ${String(i % 24).padStart(2, '0')}:00:00.000`,
    ]);
    // Lotes de 1 000 filas para no superar max_allowed_packet de MariaDB
    for (let i = 0; i < filas.length; i += 1000) {
      await pool.query('INSERT INTO accesos (id_cliente, resultado, motivo, registrado_por, fecha_hora) VALUES ?', [
        filas.slice(i, i + 1000),
      ]);
    }
  });

  it('el_pdf_omite_el_detalle_con_mas_de_5000_registros', async () => {
    const pdf = await request(app).get('/api/reports/access/export').query({ ...PERIODO, formato: 'pdf' }).set(bearer(adminToken));
    assert.equal(pdf.status, 200);
    assert.deepEqual(pdf.body.data.detalle, []);
    assert.equal(pdf.body.meta.incluye_detalle, false);
    assert.equal(pdf.body.meta.total, 5001);
    assert.equal(pdf.body.data.totales.total, 5001, 'los totales sí se incluyen');

    const csv = await request(app).get('/api/reports/access/export').query({ ...PERIODO, formato: 'csv' }).set(bearer(adminToken));
    assert.equal(csv.body.data.detalle.length, 5001);
    assert.equal(csv.body.meta.incluye_detalle, true);
  });
});
