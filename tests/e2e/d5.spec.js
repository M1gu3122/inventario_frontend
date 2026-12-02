import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const uuid = '11111111-1111-4111-8111-111111111111';
const license = {
  id: 'licencia-controlada-01', producto: 'Suite de diseño', proveedor: 'Proveedor controlado',
  asientos_totales: 12, vigencia_inicio: '2026-01-01', vigencia_fin: '2026-12-20',
  costo: 850000, observaciones: ''
};
const summary = [{ id: license.id, asientos_usados: 9, asientos_disponibles: 3, dias_para_vencer: 20, por_vencer: true }];
const warranty = {
  id: 'garantia-controlada-01', activo_id: uuid, proveedor: 'Servicio técnico controlado',
  vigencia_inicio: '2026-01-01', vigencia_fin: '2026-12-20',
  condiciones: 'Cobertura según certificado', documento_id: 'documento-controlado-01'
};
const asset = { id: uuid, codigo_interno: 'IT-001', marca: 'Dell', modelo: 'Latitude', serial: 'SERIAL-001' };

async function interceptApi(page, baseURL, roles, handler) {
  const origin = new URL(baseURL).origin;
  const headers = {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type'
  };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const reply = (body, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/api/v1/auth/refresh') {
      return reply({ access_token: 'd5-e2e-controlled', user: { id: uuid, email: 'd5@example.test', roles } });
    }
    return handler({ route, request, url, reply });
  });
}

async function guardarCaptura(testInfo, page, nombre, scale = 'device') {
  const carpeta = testInfo.outputPath('capturas');
  await mkdir(carpeta, { recursive: true });
  await page.screenshot({ path: path.join(carpeta, nombre), fullPage: true, scale });
}

test('Licencias conserva edición, alta y estados reales del resumen; captura ambos temas', async ({ page, baseURL }, testInfo) => {
  const llamadas = [];
  const licencias = [{ ...license }];
  await interceptApi(page, baseURL, ['encargado'], async ({ request, url, reply }) => {
    if (url.pathname === '/api/v1/licencias/resumen') return reply(summary);
    if (url.pathname === '/api/v1/licencias' && request.method() === 'GET') return reply({ items: licencias, total: licencias.length, offset: 0, limit: 20 });
    if (url.pathname === `/api/v1/licencias/${license.id}` && request.method() === 'GET') return reply(licencias[0]);
    if (url.pathname === `/api/v1/licencias/${license.id}` && request.method() === 'PUT') {
      const body = request.postDataJSON();
      llamadas.push({ method: 'PUT', body });
      Object.assign(licencias[0], body);
      return reply(licencias[0]);
    }
    if (url.pathname === '/api/v1/licencias' && request.method() === 'POST') {
      const body = request.postDataJSON();
      llamadas.push({ method: 'POST', body });
      licencias.push({ ...body, id: 'licencia-controlada-02' });
      return reply(licencias[1], 201);
    }
    return reply({ detail: `Ruta controlada no prevista: ${url.pathname}` }, 404);
  });

  await page.goto('/licencias');
  await expect(page.getByRole('heading', { name: 'Licencias registradas' })).toBeVisible();
  await expect(page.getByText('12 / 9 / 3')).toBeVisible();
  await expect(page.getByText('Por vencer')).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    await guardarCaptura(testInfo, page, 'licencias-dark-1440.png');
    await page.getByRole('button', { name: 'Activar tema claro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await guardarCaptura(testInfo, page, 'licencias-light-1440.png');
    await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
  }

  await page.getByRole('button', { name: 'Editar Suite de diseño' }).click();
  await page.getByLabel('Proveedor', { exact: true }).fill('Proveedor actualizado');
  await page.getByRole('button', { name: 'Guardar licencia' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Licencia guardada' })).toBeVisible();
  await page.getByRole('button', { name: 'Nueva licencia' }).click();
  await page.getByLabel('Producto', { exact: true }).fill('Suite de inventario');
  await page.getByLabel('Proveedor', { exact: true }).fill('Proveedor nuevo');
  await page.getByLabel('Asientos totales').fill('5');
  await page.getByLabel('Costo (COP)').fill('120000');
  await page.getByLabel('Vigencia desde').fill('2026-12-01');
  await page.getByLabel('Vigencia hasta').fill('2027-12-01');
  await page.getByRole('button', { name: 'Guardar licencia' }).click();
  await expect(page.getByText('Suite de inventario')).toBeVisible();
  expect(llamadas.map((llamada) => llamada.method)).toEqual(['PUT', 'POST']);
  expect(llamadas[0].body.proveedor).toBe('Proveedor actualizado');
  expect(llamadas[1].body.producto).toBe('Suite de inventario');
});

test('Licencias conserva asignación, liberación con motivo y consulta del historial', async ({ page, baseURL }) => {
  const llamadas = [];
  const asignaciones = [{ id: 'asignacion-controlada-01', titular_tipo: 'empleado', titular_id: uuid, asientos: 1, asignada_en: '2026-06-01', liberada_en: null, motivo_liberacion: null }];
  await interceptApi(page, baseURL, ['encargado'], async ({ request, url, reply }) => {
    if (url.pathname === '/api/v1/licencias/resumen') return reply(summary);
    if (url.pathname === '/api/v1/licencias' && request.method() === 'GET') return reply({ items: [license], total: 1, offset: 0, limit: 20 });
    if (url.pathname === `/api/v1/licencias/${license.id}/asignaciones` && request.method() === 'GET') return reply({ items: asignaciones.filter((item) => !url.searchParams.get('solo_activas') || !item.liberada_en), total: asignaciones.length, offset: 0, limit: 20 });
    if (url.pathname === `/api/v1/licencias/asignaciones/${asignaciones[0].id}/liberar` && request.method() === 'POST') {
      const body = request.postDataJSON();
      llamadas.push({ action: 'release', body });
      Object.assign(asignaciones[0], { liberada_en: '2026-11-30', motivo_liberacion: body.motivo });
      return reply(asignaciones[0]);
    }
    if (url.pathname === `/api/v1/licencias/${license.id}/asignaciones` && request.method() === 'POST') {
      const body = request.postDataJSON();
      llamadas.push({ action: 'assign', body });
      return reply({ id: 'asignacion-controlada-02', ...body });
    }
    if (url.pathname === '/api/v1/empleados') return reply({ items: [{ id: uuid, nombre_completo: 'Persona controlada', documento: 'DOC-001' }], total: 1, offset: 0, limit: 20 });
    return reply({ detail: `Ruta controlada no prevista: ${url.pathname}` }, 404);
  });

  await page.goto('/licencias');
  await page.getByRole('button', { name: 'Asignaciones de Suite de diseño' }).click();
  await page.getByRole('button', { name: /^Liberar asignación/ }).click();
  await page.getByLabel('Motivo obligatorio').fill('Fin de uso controlado');
  await page.getByRole('button', { name: 'Confirmar liberación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Asignación liberada' })).toBeVisible();
  expect(llamadas[0]).toEqual({ action: 'release', body: { motivo: 'Fin de uso controlado' } });

  await page.getByLabel('UUID del titular').fill(uuid);
  await page.getByLabel('Asientos a asignar').fill('2');
  await page.getByRole('button', { name: 'Asignar asientos' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Asientos asignados' })).toBeVisible();
  expect(llamadas[1].body).toMatchObject({ titular_tipo: 'empleado', titular_id: uuid, asientos: 2, licencia_id: license.id });
});

test('Garantías muestra activo, vencimiento y respaldo real; alta y edición conservan payload', async ({ page, baseURL }, testInfo) => {
  const llamadas = [];
  const garantias = [{ ...warranty }];
  await interceptApi(page, baseURL, ['encargado'], async ({ request, url, reply }) => {
    if (url.pathname === '/api/v1/activos') return reply({ items: [asset], total: 1, offset: 0, limit: 100 });
    if (url.pathname === '/api/v1/documentos') return reply({ items: [{ id: warranty.documento_id, nombre: 'certificado-controlado.pdf', estado: 'procesado' }], total: 1, offset: 0, limit: 100 });
    if (url.pathname === '/api/v1/garantias' && request.method() === 'GET') return reply({ items: garantias, total: garantias.length, offset: 0, limit: 20 });
    if (url.pathname === `/api/v1/garantias/${warranty.id}` && request.method() === 'GET') return reply(garantias[0]);
    if (url.pathname === `/api/v1/garantias/${warranty.id}` && request.method() === 'PUT') {
      const body = request.postDataJSON();
      llamadas.push({ method: 'PUT', body });
      Object.assign(garantias[0], body);
      return reply(garantias[0]);
    }
    if (url.pathname === '/api/v1/garantias' && request.method() === 'POST') {
      const body = request.postDataJSON();
      llamadas.push({ method: 'POST', body });
      garantias.push({ ...body, id: 'garantia-controlada-02' });
      return reply(garantias[1], 201);
    }
    return reply({ detail: `Ruta controlada no prevista: ${url.pathname}` }, 404);
  });

  await page.goto('/garantias');
  await expect(page.getByText('IT-001')).toBeVisible();
  await expect(page.getByText('Referencia documento-controlado-01')).toBeVisible();
  if (testInfo.project.name === 'desktop') await guardarCaptura(testInfo, page, 'garantias-dark-1440.png');
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Proveedor', { exact: true }).fill('Servicio técnico actualizado');
  await page.getByRole('button', { name: 'Guardar garantía' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Garantía guardada' })).toBeVisible();
  await page.getByRole('button', { name: 'Registrar garantía' }).click();
  await page.getByLabel('Activo', { exact: true }).selectOption(uuid);
  await page.getByLabel('Proveedor', { exact: true }).fill('Garantía nueva controlada');
  await page.getByLabel('Vigencia desde').fill('2026-12-01');
  await page.getByLabel('Vigencia hasta').fill('2027-12-01');
  await page.getByLabel('Certificado de garantía asociado (opcional)').selectOption(warranty.documento_id);
  await page.getByRole('button', { name: 'Guardar garantía' }).click();
  await expect(page.getByText('Garantía nueva controlada')).toBeVisible();
  expect(llamadas.map((llamada) => llamada.method)).toEqual(['PUT', 'POST']);
  expect(llamadas[1].body).toMatchObject({ activo_id: uuid, documento_id: warranty.documento_id });
});

test('CSV espera la validación del servicio y muestra errores por fila sin permitir importar', async ({ page, baseURL }, testInfo) => {
  await interceptApi(page, baseURL, ['encargado'], async ({ request, url, reply }) => {
    if (url.pathname === '/api/v1/importacion/dry-run' && request.method() === 'POST') return reply({
      total_filas: 1, filas_validas: 0, filas_invalidas: 1, filas_crear: 0, filas_actualizar: 0, filas_omitir: 0,
      detalles: [{ numero_fila: 2, valida: false, accion: 'crear', datos: { serial: 'SERIAL-CONTROLADO' }, errores: ['La categoría indicada no existe.'] }]
    });
    return reply({ detail: `Ruta controlada no prevista: ${url.pathname}` }, 404);
  });
  await page.goto('/importacion');
  await expect(page.getByRole('heading', { name: 'Importación CSV' })).toBeVisible();
  if (testInfo.project.name === 'desktop') await guardarCaptura(testInfo, page, 'importacion-dark-1440.png');
  else {
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await guardarCaptura(testInfo, page, 'importacion-mobile-375.png', 'css');
  }
  await page.locator('#archivo').setInputFiles({
    name: 'activos-controlados.csv', mimeType: 'text/csv',
    buffer: Buffer.from('categoria_codigo,ubicacion_codigo,marca,modelo,serial\nCAT,LOC,Marca,Modelo,SERIAL-CONTROLADO\n')
  });
  await page.getByRole('button', { name: '2. Validar sin importar' }).click();
  await expect(page.getByText('La categoría indicada no existe.')).toBeVisible();
  await expect(page.getByRole('button', { name: '3. Importar definitivamente' })).toBeDisabled();
  await expect(page.locator('.pasos-importacion li').nth(1)).toHaveClass(/bloqueado/);
  if (testInfo.project.name === 'desktop') await guardarCaptura(testInfo, page, 'importacion-validation-errors-1440.png');
});

test('CSV requiere confirmación explícita de sobrescritura y envía una sola importación', async ({ page, baseURL }) => {
  const confirmaciones = [];
  await interceptApi(page, baseURL, ['encargado'], async ({ request, url, reply }) => {
    if (url.pathname === '/api/v1/importacion/dry-run' && request.method() === 'POST') return reply({
      total_filas: 1, filas_validas: 1, filas_invalidas: 0, filas_crear: 0, filas_actualizar: 1, filas_omitir: 0,
      detalles: [{ numero_fila: 2, valida: true, accion: 'actualizar', datos: { serial: 'SERIAL-CONTROLADO' }, errores: [] }]
    });
    if (url.pathname === '/api/v1/importacion/confirmar' && request.method() === 'POST') {
      confirmaciones.push(request.postData());
      return reply({ total_procesados: 1, creados: 0, actualizados: 1, errores: [] });
    }
    return reply({ detail: `Ruta controlada no prevista: ${url.pathname}` }, 404);
  });
  await page.goto('/importacion');
  await page.locator('#archivo').setInputFiles({
    name: 'actualizacion-controlada.csv', mimeType: 'text/csv',
    buffer: Buffer.from('categoria_codigo,ubicacion_codigo,marca,modelo,serial\nCAT,LOC,Marca,Modelo,SERIAL-CONTROLADO\n')
  });
  await page.getByRole('button', { name: '2. Validar sin importar' }).click();
  const importar = page.getByRole('button', { name: '3. Importar definitivamente' });
  await expect(importar).toBeDisabled();
  await expect(page.getByRole('region', { name: 'Advertencia de sobrescritura' })).toContainText('1 activos existentes');
  await page.getByLabel('Confirmo sobrescribir los activos existentes').check();
  await expect(importar).toBeEnabled();
  await importar.dblclick();
  await expect(page.getByRole('status').filter({ hasText: '1 creados y 1 actualizados' })).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Importación completada: 0 creados y 1 actualizados' })).toBeVisible();
  expect(confirmaciones).toHaveLength(1);
  expect(confirmaciones[0]).toMatch(/name="sobrescribir_existentes"\r?\n\r?\ntrue/);
});

test('roles sin permiso de gestión no reciben controles de edición o importación', async ({ page, baseURL }) => {
  await interceptApi(page, baseURL, ['tecnico'], async ({ url, reply }) => {
    if (url.pathname === '/api/v1/licencias/resumen') return reply(summary);
    if (url.pathname === '/api/v1/licencias') return reply({ items: [license], total: 1, offset: 0, limit: 20 });
    if (url.pathname === '/api/v1/garantias') return reply({ items: [warranty], total: 1, offset: 0, limit: 20 });
    return reply({ detail: `Ruta controlada no prevista: ${url.pathname}` }, 404);
  });
  await page.goto('/licencias');
  await expect(page.getByRole('button', { name: 'Nueva licencia' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editar Suite de diseño' })).toHaveCount(0);
  await page.goto('/garantias');
  await expect(page.getByRole('button', { name: 'Registrar garantía' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  await page.goto('/importacion');
  await expect(page.getByRole('alert').filter({ hasText: 'requiere el rol encargado' })).toBeVisible();
  await expect(page.locator('#archivo')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '2. Validar sin importar' })).toHaveCount(0);
});
