import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const activoId = 'b3000000-0000-4000-8000-000000000001';
const categoriaId = 'b3000000-0000-4000-8000-000000000002';
const ubicacionId = 'b3000000-0000-4000-8000-000000000003';

test('D2 evidencia visual controlada: dashboard, activos, drawer y menu móvil', async ({ page }, testInfo) => {
  const origin = process.env.E2E_BASE_URL || 'http://localhost:5173';
  const headers = {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type'
  };
  const categoria = { id: categoriaId, codigo: 'CMP', nombre: 'Computadoras', activa: true, esquema_campos: {} };
  const ubicacion = { id: ubicacionId, area_id: 'b3000000-0000-4000-8000-000000000004', codigo: 'LAB', nombre: 'Laboratorio', activa: true };
  const activo = {
    id: activoId, codigo_interno: 'TI-CMP-00042', categoria_id: categoriaId, ubicacion_id: ubicacionId,
    marca: 'Dell', modelo: 'Latitude 7440', serial: 'SN-CONTROLADO-42', estado: 'disponible',
    atributos: {}, codigo_externo: null, proveedor: null, numero_factura: null, valor_compra: null,
    fecha_adquisicion: null, observaciones: null, creado_por: activoId, actualizado_por: null,
    creado_en: '2026-11-22T12:00:00Z', actualizado_en: '2026-11-22T12:00:00Z'
  };
  const paginas = (items, limit = 100) => ({ items, total: items.length, offset: 0, limit });
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const responder = (body, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (pathname.endsWith('/auth/refresh')) return responder({ access_token: 'fixture-token-only-in-test', user: { id: activoId, email: 'captura-controlada@example.test', roles: ['admin', 'encargado'] } });
    if (pathname.endsWith('/auditoria/reportes/kpis')) return responder({ total_operativos: 18, asignados: 11, disponibles: 5, en_mantenimiento: 2, propuestas_pendientes: 1 });
    if (pathname === '/api/v1/categorias') return responder(paginas([categoria]));
    if (pathname === '/api/v1/ubicaciones') return responder(paginas([ubicacion]));
    if (pathname === '/api/v1/areas') return responder(paginas([{ id: ubicacion.area_id, sede_id: 'b3000000-0000-4000-8000-000000000005', codigo: 'TI', nombre: 'Tecnología', activa: true }]));
    if (pathname === '/api/v1/sedes') return responder(paginas([{ id: 'b3000000-0000-4000-8000-000000000005', codigo: 'BOG', nombre: 'Bogotá', activa: true }]));
    if (pathname === '/api/v1/empleados') return responder(paginas([]));
    if (pathname === '/api/v1/activos' && request.method() === 'GET') return responder(paginas([activo], 20));
    if (pathname === `/api/v1/activos/${activoId}` && request.method() === 'GET') return responder(activo);
    if (pathname === `/api/v1/activos/${activoId}/movimientos`) return responder({ items: [], total: 0, offset: 0, limit: 10 });
    return responder({ detail: `Fixture sin respuesta para ${request.method()} ${pathname}` }, 404);
  });

  const evidence = testInfo.outputPath('capturas');
  await mkdir(evidence, { recursive: true });
  if (testInfo.project.name === 'mobile') await page.setViewportSize({ width: 375, height: 812 });
  else await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Panel operativo' })).toBeVisible();
  expect(await page.locator('.dashboard .page-head .descripcion').evaluate((element) => getComputedStyle(element).color)).toBe('rgb(161, 168, 178)');
  await expect(page.getByText('18', { exact: true })).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: path.join(evidence, 'dashboard-dark-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema claro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(evidence, 'dashboard-light-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
  }

  await page.goto('/activos');
  await expect(page.getByRole('region', { name: 'Listado de activos' })).toBeVisible();
  expect(await page.locator('.pagina-activos .descripcion').evaluate((element) => getComputedStyle(element).color)).toBe('rgb(161, 168, 178)');
  await expect(page.getByRole('row').filter({ hasText: 'TI-CMP-00042' })).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: path.join(evidence, 'activos-dark-1440.png') });
    await page.locator('.column-picker summary').click();
    await page.getByRole('checkbox', { name: 'Categoría', exact: true }).uncheck();
    await expect(page.getByRole('columnheader', { name: 'Categoría' })).toBeHidden();
    await page.getByRole('checkbox', { name: 'Categoría', exact: true }).check();
    await expect(page.getByRole('columnheader', { name: 'Categoría' })).toBeVisible();
    await page.locator('.column-picker summary').click();
    await page.getByLabel('Filtrar estado').selectOption('disponible');
    await page.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(page.getByRole('button', { name: /Disponible/ })).toBeVisible();
    const abrirDrawer = page.getByRole('button', { name: 'Ciclo de vida TI-CMP-00042' });
    await abrirDrawer.click();
    await expect(page.getByRole('dialog', { name: /Ciclo de vida/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Historial del activo' })).toBeVisible();
    await page.waitForTimeout(220);
    await page.screenshot({ path: testInfo.outputPath('activo-drawer-dark-1440.png') });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /Ciclo de vida/ })).toBeHidden();
    await expect(abrirDrawer).toBeFocused();
  } else {
    const menu = page.getByRole('button', { name: 'Menú de navegación' });
    await expect(page.getByRole('dialog', { name: 'Menú de navegación' })).toBeHidden();
    await expect(page.getByLabel('Filtrar categoría')).toBeVisible();
    await expect(page.getByLabel('Filtrar estado')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ciclo de vida TI-CMP-00042' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar TI-CMP-00042' })).toBeVisible();
    await expect(page.getByRole('form', { name: 'Registrar activo' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const tabla = page.getByRole('region', { name: 'Listado de activos' });
    expect(await tabla.evaluate((region) => region.scrollWidth > region.clientWidth)).toBe(true);
    await page.screenshot({ path: path.join(evidence, 'activos-mobile-375.png'), fullPage: true, scale: 'css' });

    await page.getByRole('button', { name: 'Ciclo de vida TI-CMP-00042' }).click();
    const drawer = page.getByRole('dialog', { name: /Ciclo de vida/ });
    await expect(drawer).toBeVisible();
    for (const accion of ['Asignar', 'Solicitar traslado', 'Abrir mantenimiento', 'Dar de baja']) {
      await expect(drawer.getByRole('button', { name: accion, exact: true })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await drawer.locator('.drawer-body').evaluate((body) => body.scrollWidth <= body.clientWidth)).toBe(true);
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(evidence, 'activo-drawer-mobile-375.png'), scale: 'css' });
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    await menu.click();
    await expect(page.getByRole('dialog', { name: 'Menú de navegación' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Activos' })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'activos-mobile-menu-abierto-375.png'), scale: 'css' });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Menú de navegación' })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
