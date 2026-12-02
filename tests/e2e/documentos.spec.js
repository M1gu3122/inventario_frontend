import { expect, test } from '@playwright/test';

async function preparar(page, rol = 'encargado', referenciaLarga = false) {
  const llamadas = [];
  const origenE2E = new URL(process.env.E2E_BASE_URL || 'http://localhost:5173').origin;
  const documento = {
    id: 'doc-1', tipo: 'factura', fuente: 'sharepoint', clave_fuente: referenciaLarga ? `drive/${'carpeta-de-prueba/'.repeat(10)}factura.pdf` : 'drive/item',
    enlace: 'https://tenant.sharepoint.com/documentos/factura.pdf', nombre: 'factura.pdf',
    mime_type: 'application/pdf', sha256: 'a'.repeat(64), tamanio_bytes: 2048,
    estado: 'error', intentos: 2, error: 'Tiempo de espera del proveedor', paginas: null,
    campos_documento: {}, registrado_por: 'usuario-1', procesando_en: null,
    procesado_en: null, creado_en: '2026-11-22T12:00:00Z',
    actualizado_en: '2026-11-22T12:00:00Z', propuestas: [{
      id: 'prop-1', estado: 'pendiente', datos: { serial: 'SN-100' },
      confianzas_campos: { serial: 0.72 }, creado_en: '2026-11-22T12:00:00Z'
    }]
  };
  const cumplir = (route, status, body) => route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': origenE2E, 'access-control-allow-credentials': 'true' },
    body: JSON.stringify(body)
  });
  await page.route('**/api/v1/**', async (route) => {
    const solicitud = route.request();
    const url = new URL(solicitud.url());
    const ruta = url.pathname;
    const metodo = solicitud.method();
    if (metodo === 'OPTIONS') return cumplir(route, 200, {});
    llamadas.push({ ruta, metodo, consulta: url.search, datos: solicitud.postDataJSON() });
    if (ruta === '/api/v1/auth/refresh') return cumplir(route, 200, {
      access_token: 'e2e', user: { id: 'usuario-1', email: 'operador@example.test', roles: [rol] }
    });
    if (ruta === '/api/v1/documentos' && metodo === 'GET') {
      return cumplir(route, 200, { items: [documento], total: 1, offset: 0, limit: 20 });
    }
    if (ruta === '/api/v1/documentos/configuracion') {
      return cumplir(route, 200, { local: true, sharepoint: false, azure: false, paddle: false });
    }
    if (ruta === '/api/v1/documentos' && metodo === 'POST') {
      return cumplir(route, 202, { id: 'doc-1', creado: true });
    }
    if (ruta === '/api/v1/documentos/doc-1/reprocesar' && metodo === 'POST') {
      documento.estado = 'pendiente';
      documento.error = null;
      return cumplir(route, 202, documento);
    }
    if (ruta === '/api/v1/documentos/doc-1' && metodo === 'GET') return cumplir(route, 200, documento);
    return cumplir(route, 404, { detail: 'Ruta no prevista en la prueba' });
  });
  await page.goto('/documentos');
  return { llamadas };
}

test('encargado consulta documentos, abre detalle y ve confianza sin acción de reproceso', async ({ page }) => {
  const { llamadas } = await preparar(page);
  await expect(page.getByRole('heading', { name: 'Documentos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver detalle de factura.pdf' }).click();
  await expect(page.getByRole('heading', { name: 'factura.pdf' })).toBeVisible();
  await expect(page.getByText('SN-100')).toBeVisible();
  await expect(page.getByText('72%')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reprocesar OCR' })).toHaveCount(0);
  await page.getByRole('dialog', { name: 'factura.pdf' }).getByRole('button', { name: 'Cerrar' }).click();
  await page.getByLabel('Tipo de documento').selectOption('factura');
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  expect(llamadas.some(({ ruta, consulta }) => ruta === '/api/v1/documentos' && consulta.includes('tipo=factura'))).toBeTruthy();
});

test('admin puede solicitar reproceso de un documento fallido', async ({ page }) => {
  const { llamadas } = await preparar(page, 'admin');
  await page.getByRole('button', { name: 'Ver detalle de factura.pdf' }).click();
  await page.getByRole('button', { name: 'Reprocesar OCR' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'volvió a la cola' })).toBeVisible();
  await expect(page.getByText('Pendiente', { exact: true }).last()).toBeVisible();
  expect(llamadas.some(({ ruta, metodo }) => ruta.endsWith('/reprocesar') && metodo === 'POST')).toBeTruthy();
});

test('el drawer de documento cierra con Escape y devuelve el foco al disparador', async ({ page }) => {
  await preparar(page);
  const disparador = page.getByRole('button', { name: 'Ver detalle de factura.pdf' });
  await disparador.click();
  const drawer = page.getByRole('dialog', { name: 'factura.pdf' });
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(disparador).toBeFocused();
});

test('drawer móvil alcanza su último contenido, conserva la referencia larga y no queda cubierto', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await preparar(page, 'admin', true);
  const disparador = page.getByRole('button', { name: 'Ver detalle de factura.pdf' });
  await disparador.click();

  const drawer = page.getByRole('dialog', { name: 'factura.pdf' });
  const cuerpo = drawer.locator('.dialogo-cuerpo');
  const referencia = drawer.getByText(`drive/${'carpeta-de-prueba/'.repeat(10)}factura.pdf`, { exact: true });
  const hash = drawer.getByText('a'.repeat(64), { exact: true });
  const ultimoEnlace = drawer.getByRole('link', { name: 'Abrir bandeja de revisión' });
  await expect(referencia).toBeVisible();
  await expect(hash).toBeVisible();
  expect(await referencia.evaluate((nodo) => nodo.scrollWidth <= nodo.clientWidth)).toBe(true);
  expect(await hash.evaluate((nodo) => nodo.scrollWidth <= nodo.clientWidth)).toBe(true);
  expect(await cuerpo.evaluate((nodo) => nodo.scrollWidth <= nodo.clientWidth && nodo.scrollHeight > nodo.clientHeight)).toBe(true);

  await cuerpo.evaluate((nodo) => { nodo.scrollTop = nodo.scrollHeight; });
  await expect(ultimoEnlace).toBeInViewport();
  const enlace = await ultimoEnlace.boundingBox();
  const tocado = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href'), {
    x: enlace.x + enlace.width / 2,
    y: enlace.y + enlace.height / 2
  });
  expect(tocado).toBe('/propuestas');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await cuerpo.evaluate((nodo) => { nodo.scrollTop = 0; });
  await expect(drawer.getByRole('button', { name: 'Reprocesar OCR' })).toBeInViewport();
  await drawer.getByRole('button', { name: 'Cerrar' }).click();
  await expect(drawer).toBeHidden();
  await expect(disparador).toBeFocused();

  await disparador.click();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(disparador).toBeFocused();
});

test('admin registra una referencia local sin subir archivos', async ({ page }) => {
  const { llamadas } = await preparar(page, 'admin');
  await page.getByRole('button', { name: 'Registrar referencia', exact: true }).first().click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar referencia documental' });
  await expect(dialogo).toBeVisible();
  await dialogo.getByLabel('Ruta relativa').fill('acta.pdf');
  await dialogo.locator('#tipo-registro').selectOption('acta');
  await dialogo.getByRole('button', { name: 'Registrar referencia', exact: true }).click();
  await expect(page.getByText('Referencia registrada y añadida a la cola.')).toBeVisible();
  expect(llamadas.find(({ ruta, metodo }) => ruta === '/api/v1/documentos' && metodo === 'POST').datos)
    .toEqual({ fuente: 'local', clave: 'acta.pdf', tipo: 'acta' });
});

test('Documentos conserva los filtros, diferencia el error del vacío y expone la acción por teclado', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await preparar(page);
  const tabla = page.getByRole('region', { name: 'Documentos registrados' });
  const detalle = tabla.getByRole('button', { name: 'Ver detalle de factura.pdf' });
  await expect(detalle).toBeVisible();
  const marco = await tabla.boundingBox();
  const boton = await detalle.boundingBox();
  expect(boton.x + boton.width).toBeLessThanOrEqual(marco.x + marco.width);
  await tabla.focus();
  await page.keyboard.press('Tab');
  await expect(detalle).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'factura.pdf' })).toBeVisible();
  const huella = page.getByText('a'.repeat(64), { exact: true });
  await expect(huella).toBeVisible();
  expect(await huella.evaluate((codigo) => codigo.scrollWidth <= codigo.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('dialog', { name: 'factura.pdf' }).getByRole('button', { name: 'Cerrar' }).click();

  let consulta;
  let fallar = true;
  await page.route((url) => url.pathname === '/api/v1/documentos', async (ruta) => {
    const headers = { 'access-control-allow-origin': new URL(baseURL).origin, 'access-control-allow-headers': 'Authorization' };
    if (ruta.request().method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers });
    consulta = Object.fromEntries(new URL(ruta.request().url()).searchParams);
    if (fallar) return ruta.fulfill({ headers, status: 503, json: { detail: 'Consulta no disponible' } });
    return ruta.fulfill({ headers, json: { items: [], total: 0, offset: 0, limit: 20 } });
  });
  await page.getByLabel('Tipo de documento').selectOption('factura');
  await page.getByLabel('Estado OCR').selectOption('error');
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  await expect(page.getByRole('alert')).toContainText('Consulta no disponible');
  await expect(page.getByRole('heading', { name: 'No hay documentos para mostrar' })).toBeHidden();
  expect(consulta).toEqual({ tipo: 'factura', estado: 'error', offset: '0', limit: '20' });
  fallar = false;
  await page.getByRole('button', { name: 'Reintentar consulta' }).click();
  await expect(page.getByRole('heading', { name: 'No hay documentos para mostrar' })).toBeVisible();
});

test('tecnico no consulta documentos ni los ve en la navegación', async ({ page }) => {
  const { llamadas } = await preparar(page, 'tecnico');
  await expect(page.getByText('La consulta de documentos requiere rol admin o encargado.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Documentos', exact: true })).toHaveCount(0);
  expect(llamadas.some(({ ruta }) => ruta === '/api/v1/documentos')).toBeFalsy();
});
