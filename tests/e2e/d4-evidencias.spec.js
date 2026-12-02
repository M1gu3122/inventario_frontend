import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

test('D4 genera capturas con respuestas controladas de documentos y OCR', async ({ page }, testInfo) => {
  const origin = new URL(process.env.E2E_BASE_URL || 'http://localhost:5173').origin;
  const headers = {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type'
  };
  const documentos = [
    {
      id: 'doc-prueba-01', tipo: 'factura', fuente: 'sharepoint', clave_fuente: 'drive/factura-01',
      enlace: 'https://tenant.sharepoint.com/documentos/factura-01.pdf', nombre: 'Factura de equipos.pdf',
      mime_type: 'application/pdf', sha256: 'a'.repeat(64), tamanio_bytes: 2048,
      estado: 'error', intentos: 2, error: 'Tiempo de espera del proveedor OCR', paginas: 2,
      campos_documento: { proveedor: 'Distribuciones de prueba', numero_factura: 'FT-2048' },
      registrado_por: 'usuario-controlado', procesando_en: null, procesado_en: null,
      creado_en: '2026-11-22T12:00:00Z', actualizado_en: '2026-11-22T12:30:00Z',
      propuestas: [{ id: 'propuesta-ocr-01', estado: 'en_revision', datos: { serial: 'SN-TEST-8842' }, confianzas_campos: { serial: 0.72 } }]
    },
    {
      id: 'doc-prueba-02', tipo: 'acta', fuente: 'local', clave_fuente: 'actas/entrega-02.pdf',
      enlace: null, nombre: 'Acta de entrega.pdf', mime_type: 'application/pdf', sha256: 'b'.repeat(64),
      tamanio_bytes: 1024, estado: 'procesado', intentos: 1, error: null, paginas: 1,
      campos_documento: {}, registrado_por: 'usuario-controlado', procesando_en: null, procesado_en: '2026-11-22T11:00:00Z',
      creado_en: '2026-11-22T10:00:00Z', actualizado_en: '2026-11-22T11:00:00Z', propuestas: []
    }
  ];
  const categoria = { id: 'categoria-controlada', codigo: 'CMP', nombre: 'Computadoras', activa: true, esquema_campos: { ram: { tipo: 'numero', requerido: true }, garantia: { tipo: 'fecha', requerido: false } } };
  const ubicacion = { id: 'ubicacion-controlada', codigo: 'LAB', nombre: 'Laboratorio', activa: true };
  const propuestaOCR = {
    id: 'propuesta-ocr-01', estado: 'en_revision', origen: 'ocr',
    documento: { id: documentos[0].id, nombre: documentos[0].nombre, enlace: documentos[0].enlace },
    confianzas_campos: { marca: 0.98, modelo: 0.91, serial: 0.72, numero_factura: 0.87, valor_compra: 0.83 },
    categoria_id: categoria.id,
    datos: {
      ubicacion_id: ubicacion.id, marca: 'Dell', modelo: 'Latitude 7450', serial: 'SN-TEST-8842',
      codigo_interno: null, codigo_externo: 'EXT-2048', proveedor: 'Distribuciones de prueba',
      numero_factura: 'FT-2048', valor_compra: 4850000, fecha_adquisicion: '2026-10-14',
      observaciones: 'Valor extraído del documento de origen.', atributos: { ram: 16, garantia: null }
    },
    revision_campos: {}, creado_por: 'usuario-controlado', creado_en: '2026-11-22T12:00:00Z', actualizado_en: '2026-11-22T12:30:00Z'
  };
  const propuestaManual = {
    ...propuestaOCR, id: 'propuesta-manual-02', origen: 'manual', documento: null,
    estado: 'pendiente', datos: { ...propuestaOCR.datos, marca: 'Lenovo', modelo: 'ThinkPad L14', serial: null, numero_factura: null, valor_compra: null }
  };
  const pagina = (items, url) => {
    const offset = Number(url.searchParams.get('offset') || 0);
    const limit = Number(url.searchParams.get('limit') || 20);
    const estado = url.searchParams.get('estado');
    const filtrados = estado ? items.filter((item) => item.estado === estado) : items;
    return { items: filtrados.slice(offset, offset + limit), total: filtrados.length, offset, limit };
  };

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const responder = (body, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (pathname === '/api/v1/auth/refresh') return responder({ access_token: 'e2e-controlado-d4', user: { id: 'usuario-controlado', email: 'capturas@example.test', roles: ['admin', 'encargado'] } });
    if (pathname === '/api/v1/documentos/configuracion') return responder({ local: true, sharepoint: true, azure: true, paddle: false });
    if (pathname === '/api/v1/documentos' && request.method() === 'GET') return responder(pagina(documentos, url));
    if (pathname.startsWith('/api/v1/documentos/')) {
      const id = pathname.split('/')[4];
      return responder(documentos.find((documento) => documento.id === id) || { detail: 'No encontrado' }, documentos.some((documento) => documento.id === id) ? 200 : 404);
    }
    if (pathname === '/api/v1/categorias') return responder(pagina([categoria], url));
    if (pathname === '/api/v1/ubicaciones') return responder(pagina([ubicacion], url));
    if (pathname === '/api/v1/propuestas' && request.method() === 'GET') return responder(pagina([propuestaOCR, propuestaManual], url));
    if (pathname.endsWith('/duplicados')) return responder({ items: [], total: 0, offset: 0, limit: 20 });
    if (pathname === `/api/v1/propuestas/${propuestaOCR.id}`) return responder(propuestaOCR);
    if (pathname === `/api/v1/propuestas/${propuestaManual.id}`) return responder(propuestaManual);
    return responder({ detail: `Ruta no prevista en evidencia controlada: ${pathname}` }, 404);
  });

  const evidence = testInfo.outputPath('capturas');
  await mkdir(evidence, { recursive: true });
  await page.setViewportSize(testInfo.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
  await page.goto('/documentos');
  await expect(page.getByRole('row').filter({ hasText: 'Factura de equipos.pdf' })).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    await page.screenshot({ path: path.join(evidence, 'documentos-dark-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema claro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.screenshot({ path: path.join(evidence, 'documentos-light-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
    await page.goto('/propuestas');
    await expect(page.getByRole('row').filter({ hasText: 'propuesta-ocr-01' })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'propuestas-dark-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema claro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.screenshot({ path: path.join(evidence, 'propuestas-light-1440.png'), fullPage: true });
    await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
    await page.getByRole('button', { name: 'Ver detalle de la propuesta propuesta-ocr-01', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confianza por campo' })).toBeVisible();
    await expect(page.getByLabel('Serial · revisión crítica', { exact: true })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'propuestas-revision-ocr-dark-1440.png'), fullPage: true });
  } else {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Ver detalle de Factura de equipos.pdf' }).click();
    await expect(page.getByRole('dialog', { name: 'Factura de equipos.pdf' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: path.join(evidence, 'documentos-movil-drawer-375.png'), fullPage: false, scale: 'css' });
  }
});
