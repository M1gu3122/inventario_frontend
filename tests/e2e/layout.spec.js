import { test, expect } from '@playwright/test';

test('acceso legible sin desbordamiento horizontal', async ({ page }, informacion) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
  await expect(page.getByLabel('Correo electrónico')).toBeVisible();
  await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: informacion.outputPath('login.png'), fullPage: true });
});

async function prepararSesion(page, roles, baseURL, espera = Promise.resolve()) {
  let autenticada = roles !== null;
  let cierres = 0;
  const headers = {
    'access-control-allow-origin': new URL(baseURL).origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type'
  };

  await page.route('**/api/v1/**', async (ruta) => {
    const { pathname } = new URL(ruta.request().url());
    if (ruta.request().method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers });
    if (pathname.endsWith('/auth/refresh')) {
      await espera;
      return ruta.fulfill(autenticada
        ? { json: { access_token: 'prueba', user: { email: 'qa@example.test', roles } }, headers }
        : { status: 401, json: { detail: 'Sin sesión' }, headers });
    }
    if (pathname.endsWith('/auth/logout')) {
      cierres += 1;
      autenticada = false;
      return ruta.fulfill({ status: 204, headers });
    }
    if (pathname.endsWith('/reportes/kpis')) return ruta.fulfill({ json: {}, headers });
    return ruta.fulfill({ json: { items: [], total: 0 }, headers });
  });

  return () => cierres;
}

const comunes = ['/', '/ubicaciones', '/empleados', '/categorias', '/licencias', '/garantias'];
const menus = [
  { nombre: 'admin', roles: ['admin'], rutas: [...comunes, '/auditoria', '/reportes', '/activos', '/documentos', '/usuarios'] },
  { nombre: 'encargado', roles: ['encargado'], rutas: [...comunes, '/importacion', '/activos', '/documentos', '/propuestas'] },
  { nombre: 'auditor', roles: ['auditor'], rutas: [...comunes, '/auditoria', '/reportes', '/activos'] },
  { nombre: 'técnico', roles: ['tecnico'], rutas: [...comunes, '/activos'] },
  { nombre: 'sin roles', roles: [], rutas: [...comunes, '/activos'] }
];

for (const { nombre, roles, rutas } of menus) {
  test(`la navegación respeta el menú de ${nombre}`, async ({ page, baseURL, isMobile }) => {
    await prepararSesion(page, roles, baseURL);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();

    const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
    if (isMobile) {
      await expect(navegacion).toBeHidden();
      await page.getByRole('button', { name: 'Menú de navegación' }).click();
    }
    const enlaces = navegacion.getByRole('list').getByRole('link');
    await expect(enlaces).toHaveCount(rutas.length);
    const inicio = navegacion.getByRole('list', { name: 'Espacio de trabajo' }).getByRole('link').first();
    await expect(inicio).toHaveAccessibleName('Inicio');
    await expect(inicio).toHaveAttribute('aria-current', 'page');
    const destinos = await enlaces.evaluateAll((elementos) => elementos.map((enlace) => enlace.getAttribute('href')));
    expect(destinos.sort()).toEqual([...rutas].sort());
  });
}

test('el menú responde al teclado y el cierre de sesión se mantiene disponible', async ({ page, baseURL, isMobile }) => {
  const contarCierres = await prepararSesion(page, ['admin'], baseURL);
  await page.goto('/');
  const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
  const empleados = navegacion.getByRole('link', { name: 'Empleados' });

  if (isMobile) {
    const control = page.getByRole('button', { name: 'Menú de navegación', includeHidden: true });
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(control).toHaveAttribute('aria-expanded', 'true');
    await expect(navegacion.getByRole('link', { name: 'Inventario TI, inicio' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(control).toBeFocused();
    await expect(control).toHaveAttribute('aria-expanded', 'false');
    await expect(navegacion).toBeHidden();
    await control.click();
  } else {
    await page.getByRole('button', { name: 'Contraer navegación' }).click();
    await expect(page.getByRole('button', { name: 'Expandir navegación' })).toBeFocused();
    for (const ancho of [1440, 1200, 1024, 961]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      await expect(navegacion).toHaveCSS('width', '72px');
      expect(await page.locator('#contenido').evaluate((contenido) => contenido.getBoundingClientRect().left)).toBeGreaterThanOrEqual(72);
    }
  }

  await empleados.click();
  await expect(page).toHaveURL(/\/empleados$/);
  if (isMobile) {
    await expect(navegacion).toBeHidden();
    await page.getByRole('button', { name: 'Menú de navegación' }).click();
  }
  await expect(empleados).toHaveAttribute('aria-current', 'page');
  if (isMobile) await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(contarCierres()).toBe(1);
});

test('Topbar espera a que termine la restauración de sesión', async ({ page, baseURL }) => {
  let completarRestauracion;
  const espera = new Promise((resolver) => { completarRestauracion = resolver; });
  await prepararSesion(page, ['admin'], baseURL, espera);
  await page.goto('/');
  const barra = page.getByRole('banner');

  try {
    await expect(barra.getByRole('status')).toHaveText('Verificando sesión…');
    await expect(barra.getByRole('link', { name: 'Iniciar sesión' })).toBeHidden();
    await expect(barra.getByRole('button', { name: 'Cerrar sesión' })).toBeHidden();
  } finally {
    completarRestauracion();
  }

  await expect(barra.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  await expect(barra.getByRole('status')).toBeHidden();
});

test('el shell mantiene su posición y acceso al navegar en los cuatro anchos', async ({ page, baseURL, isMobile }) => {
  await prepararSesion(page, ['admin', 'encargado'], baseURL);
  const anchos = isMobile ? [768, 375] : [1440, 1024];

  for (const ancho of anchos) {
    await page.setViewportSize({ width: ancho, height: 600 });
    await page.goto('/empleados');
    const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
    const contenido = page.locator('#contenido');
    const consultar = contenido.getByRole('button', { name: 'Consultar' });
    await expect(consultar).toBeEnabled();
    expect(await paginaSinDesbordamiento(page)).toBe(true);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    if (isMobile) {
      const control = page.getByRole('button', { name: 'Menú de navegación' });
      await expect(control).toBeInViewport();
      const posicionContenido = await contenido.boundingBox();
      await control.click();
      const dialogo = page.getByRole('dialog', { name: 'Menú de navegación' });
      await expect(dialogo).toBeVisible();
      expect(await dialogo.boundingBox()).toMatchObject({ x: 0, y: 0, width: ancho, height: 600 });
      expect(await contenido.boundingBox()).toEqual(posicionContenido);
      expect(await paginaSinDesbordamiento(page)).toBe(true);

      await expect(navegacion.getByRole('link', { name: 'Inventario TI, inicio' })).toBeFocused();
      await contenido.evaluate((principal) => principal.querySelector('button[type="submit"]').focus());
      await expect(navegacion.getByRole('link', { name: 'Inventario TI, inicio' })).toBeFocused();
      for (const tecla of ['Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(tecla);
        expect(await page.evaluate(() => !document.activeElement?.closest('main, .barra-superior'))).toBe(true);
      }
      await expect(navegacion.getByRole('button', { name: 'Cerrar menú', exact: true })).toBeVisible();
      await dialogo.getByRole('button', { name: 'Cerrar menú desde el fondo' }).click();
      await expect(dialogo).toBeHidden();
      await expect(control).toBeFocused();
      expect(await contenido.boundingBox()).toEqual(posicionContenido);
      await control.click();
    } else {
      expect(Math.abs((await navegacion.boundingBox()).y)).toBeLessThan(1);
      await page.getByRole('button', { name: 'Contraer navegación' }).click();
      await expect(navegacion).toHaveCSS('width', '72px');
      expect(await paginaSinDesbordamiento(page)).toBe(true);
    }

    await expect(navegacion.getByRole('list', { name: 'Espacio de trabajo' }).getByRole('link', { name: 'Activos' })).toBeAttached();
    const categorias = navegacion.getByRole('list', { name: 'Organización' }).getByRole('link', { name: 'Categorías' });
    await expect(navegacion.getByRole('list', { name: 'Gestión y control' }).getByRole('link', { name: 'Auditoría' })).toBeAttached();
    await categorias.click();
    await expect(page).toHaveURL(/\/categorias$/);
    if (isMobile) await expect(navegacion).toBeHidden();
    else await expect(categorias).toHaveAttribute('aria-current', 'page');
    expect(await paginaSinDesbordamiento(page)).toBe(true);
  }
});

function paginaSinDesbordamiento(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
}
