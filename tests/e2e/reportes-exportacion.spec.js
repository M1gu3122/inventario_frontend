import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const uuid = '11111111-1111-4111-8111-111111111111';

test('exporta CSV y prepara PDF con todas las páginas del reporte filtrado', async ({ page }) => {
  const consultas = [];
  await page.addInitScript(() => {
    window.print = () => { window.impresionSolicitada = true; };
  });
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const responder = (body, status = 200) => route.fulfill({
      status, contentType: 'application/json',
      headers: { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true' },
      body: JSON.stringify(body)
    });
    if (request.method() === 'OPTIONS') return responder({});
    if (url.pathname.endsWith('/auth/refresh')) return responder({ access_token: 'test', user: { id: uuid, email: 'auditor@example.test', roles: ['auditor'] } });
    if (url.pathname === '/api/v1/auditoria/reportes/inventario') {
      const offset = Number(url.searchParams.get('offset') || 0);
      const limit = Number(url.searchParams.get('limit') || 20);
      consultas.push({ offset, limit, estado: url.searchParams.get('estado') });
      const inicio = offset;
      const fin = Math.min(offset + limit, 101);
      const items = Array.from({ length: fin - inicio }, (_, indice) => {
        const posicion = inicio + indice;
        return {
          id: uuid.slice(0, -12) + String(posicion).padStart(12, '0'),
          codigo_interno: posicion === 0 ? '=1+1' : `TI-COM-${posicion}`,
          serial: `SERIAL-${posicion}`,
          marca: 'Fabricante', modelo: 'Modelo técnico', estado: 'disponible',
          valor_compra: 1000, fecha_adquisicion: '2026-11-22',
          categoria: posicion === 1 ? null : { codigo: 'CMP', nombre: posicion === 2 ? '' : 'Computadoras portátiles' },
          ...(posicion === 1 ? {} : { ubicacion: { codigo: 'UBI01', nombre: 'Almacén', area: { codigo: 'A01', nombre: 'Sistemas' }, sede: { codigo: 'S01', nombre: 'Sede principal' } } })
        };
      });
      return responder({ items, total: 101, offset, limit });
    }
    return responder({ detail: `Ruta inesperada ${url.pathname}` }, 404);
  });

  await page.goto('/reportes');
  await expect(page.getByRole('status').filter({ hasText: '101 resultados' })).toBeVisible();
  const consultasIniciales = consultas.length;
  await page.getByLabel('Estado', { exact: true }).fill('disponible');
  await page.getByRole('button', { name: 'Consultar reporte' }).click();
  await expect.poll(() => consultas.length).toBeGreaterThan(consultasIniciales);
  await expect(page.getByRole('status').filter({ hasText: '101 resultados' })).toBeVisible();
  const tabla = page.locator('main tbody');
  const filaInicial = tabla.locator('tr').first();
  for (const valor of ['Computadoras portátiles', 'Sede principal / Sistemas / Almacén', '22/11/2026', '11111111-1111-4111-8111-000000000000']) {
    await expect(filaInicial.getByText(valor, { exact: true })).toBeVisible();
  }
  await expect(filaInicial.getByText(/COP\s*1\.000/)).toBeVisible();
  await expect(tabla.locator('tr').nth(1).getByText('—', { exact: true })).toHaveCount(2);
  await expect(tabla.locator('tr').nth(2).getByText('CMP', { exact: true })).toBeVisible();
  const filasEnPantalla = await tabla.locator('tr').allTextContents();
  const selector = page.getByLabel('Reporte', { exact: true });
  const areaPulsable = await selector.evaluate((control) => {
    const interior = control.parentElement.getBoundingClientRect();
    const area = control.getBoundingClientRect();
    const x = area.left + area.width / 2;
    return {
      visible: interior.height,
      interactiva: area.height,
      bordeSuperior: document.elementFromPoint(x, area.top + 2) === control,
      bordeInferior: document.elementFromPoint(x, area.bottom - 2) === control
    };
  });
  expect(areaPulsable).toEqual({ visible: 34, interactiva: 44, bordeSuperior: true, bordeInferior: true });
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const archivo = await descarga;
  const contenido = await readFile(await archivo.path(), 'utf8');
  expect(contenido.split('\r\n')).toHaveLength(102);
  expect(contenido.split('\r\n')[0]).toContain('"codigo_interno","serial"');
  expect(contenido).toContain("'=1+1");
  expect(contenido).toContain('"{""codigo"":""CMP"",""nombre"":""Computadoras portátiles""}"');
  expect(contenido).toContain('"1000","2026-11-22"');
  expect(contenido).toContain('"TI-COM-100","SERIAL-100"');
  await expect(page.getByRole('status').filter({ hasText: 'CSV exportado: 101 resultados' })).toBeVisible();
  expect(consultas.some(({ offset, limit }) => offset === 100 && limit === 100)).toBe(true);

  await page.getByRole('button', { name: 'Imprimir / guardar PDF' }).click();
  await page.waitForFunction(() => window.impresionSolicitada);
  await expect(page.getByRole('status').filter({ hasText: 'listo para imprimir o guardar como PDF' })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(101);
  const filasParaImprimir = await tabla.locator('tr').allTextContents();
  expect(filasParaImprimir.slice(0, 20)).toEqual(filasEnPantalla);
  expect(filasParaImprimir.at(-1)).toContain('11111111-1111-4111-8111-000000000100');

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.barra-superior')).toBeHidden();
  await expect(page.locator('.barra-lateral')).toBeHidden();
  await expect(page.getByText('Desplaza la tabla para ver más columnas.')).toBeHidden();
  await expect(page.locator('main form')).toBeHidden();
  await expect(page.locator('main button:visible')).toHaveCount(0);
  await expect(page.locator('thead')).toHaveCSS('display', 'table-header-group');
  const pdf = await page.pdf({ preferCSSPageSize: true, path: test.info().outputPath('reporte-a4-horizontal.pdf') });
  const limites = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(pdf.toString('latin1'));
  expect(Number(limites?.[1])).toBeCloseTo(841.89, 0);
  expect(Number(limites?.[2])).toBeCloseTo(595.28, 0);
  const paginas = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  expect(paginas).toBeGreaterThan(1);

  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('tbody tr')).toHaveCount(20);
  await expect(page.getByRole('button', { name: 'Exportar CSV' })).toBeVisible();

  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('reportes-claro.png') });
  const vistaPrevia = page.getByRole('button', { name: 'Vista previa' });
  await vistaPrevia.click();
  const dialogo = page.getByRole('dialog', { name: 'Vista previa de impresión' });
  await expect(dialogo.locator('tbody tr')).toHaveCount(101);
  expect(await dialogo.locator('tbody tr').allTextContents()).toEqual(filasParaImprimir);
  expect(consultas.slice(consultasIniciales).every(({ estado }) => estado === 'disponible')).toBe(true);
  await page.mouse.move(0, 0);
  await page.screenshot({ animations: 'disabled', path: test.info().outputPath('vista-previa-impresion.png') });
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(vistaPrevia).toBeFocused();
  await expect(page.locator('tbody tr')).toHaveCount(20);

  await vistaPrevia.click();
  await expect(dialogo.locator('tbody tr')).toHaveCount(101);
  const consultasAntesDeImprimir = consultas.length;
  await page.evaluate(() => { window.impresionSolicitada = false; });
  await dialogo.getByRole('button', { name: 'Imprimir desde la vista previa' }).click();
  await page.waitForFunction(() => window.impresionSolicitada);
  await expect(dialogo).toBeHidden();
  expect(consultas).toHaveLength(consultasAntesDeImprimir);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('tbody tr')).toHaveCount(20);
});
