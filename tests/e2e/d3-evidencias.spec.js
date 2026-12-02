import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

test('D3 genera evidencias controladas de catálogos y organización', async ({ page }, testInfo) => {
  const origin = process.env.E2E_BASE_URL || 'http://localhost:5173';
  const headers = {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type'
  };
  const sedes = [{ id: 'sede-qa', codigo: 'QA', nombre: 'Oficina de pruebas', direccion: 'Bogotá', activa: true }];
  const areas = [{ id: 'area-qa', sede_id: 'sede-qa', codigo: 'SOP', nombre: 'Soporte TI', activa: true }];
  const ubicaciones = [{ id: 'ubicacion-qa', area_id: 'area-qa', codigo: 'LAB', nombre: 'Laboratorio', activa: true }];
  const datos = {
    categorias: [{ id: 'categoria-qa', codigo: 'CMP', nombre: 'Equipos portátiles', esquema_campos: { ram_gb: { tipo: 'numero', requerido: true }, plataforma: { tipo: 'texto', requerido: false } }, activa: true }],
    sedes,
    areas,
    ubicaciones,
    empleados: [{ id: 'empleado-qa', documento: 'QA-100', nombre_completo: 'Persona de pruebas', ubicacion_id: 'ubicacion-qa', cargo: 'Soporte de campo', correo: 'persona@example.test', activo: true }],
    usuarios: [{ id: 'usuario-qa', nombre_completo: 'Cuenta de pruebas', correo: 'cuenta@example.test', roles: ['admin', 'auditor'], activo: true }]
  };
  const pagina = (items, url) => {
    const offset = Number(url.searchParams.get('offset') || 0);
    const limit = Number(url.searchParams.get('limit') || 100);
    return { items: items.slice(offset, offset + limit), total: items.length, offset, limit };
  };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname } = url;
    const responder = (body, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (pathname.endsWith('/auth/refresh')) return responder({ access_token: 'captura-controlada-solo-e2e', user: { id: 'usuario-qa', email: 'cuenta@example.test', roles: ['admin'] } });
    const [, , , recurso, id] = pathname.split('/');
    if (!(recurso in datos)) return responder({ detail: `Fixture sin ruta para ${recurso}` }, 404);
    if (request.method() === 'GET' && id) {
      return responder(datos[recurso].find((registro) => registro.id === id) || { detail: 'No encontrado' }, id ? 200 : 404);
    }
    if (request.method() === 'GET') return responder(pagina(datos[recurso], url));
    return responder({ detail: 'Operación no prevista en la captura' }, 405);
  });

  const evidence = testInfo.outputPath('capturas');
  await mkdir(evidence, { recursive: true });
  await page.setViewportSize(testInfo.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
  await page.goto('/categorias');
  await expect(page.getByRole('heading', { name: 'Categorías', exact: true })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Equipos portátiles' })).toBeVisible();

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: path.join(evidence, 'categorias-dark-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema claro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.screenshot({ path: path.join(evidence, 'categorias-light-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema oscuro' }).click();

    await page.goto('/ubicaciones');
    await expect(page.getByRole('row').filter({ hasText: 'Oficina de pruebas' })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'ubicaciones-dark-1440.png'), fullPage: true });

    await page.goto('/empleados');
    await page.getByRole('button', { name: 'Nuevo empleado', exact: true }).click();
    const dialogoEmpleado = page.getByRole('dialog', { name: 'Registrar empleado' });
    await expect(dialogoEmpleado).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'empleados-modal-dark-1440.png'), fullPage: true });
    await page.keyboard.press('Escape');
    await expect(dialogoEmpleado).toBeHidden();

    await page.goto('/usuarios');
    await expect(page.getByRole('row').filter({ hasText: 'Cuenta de pruebas' })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'usuarios-dark-1440.png'), fullPage: true });
  } else {
    await expect(page.getByRole('dialog', { name: 'Menú de navegación' })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: path.join(evidence, 'catalogos-mobile-375.png'), fullPage: true, scale: 'css' });
  }
});
