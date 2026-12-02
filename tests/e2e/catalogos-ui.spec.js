import { expect, test } from '@playwright/test';

async function prepararCatalogos(page, baseURL, rol = 'admin', cantidadCategorias = 2) {
  const datos = {
    categorias: [
      { id: 'categoria-portatil', codigo: 'PORT', nombre: 'Portátiles', esquema_campos: { ram_gb: { tipo: 'numero', requerido: true } }, activa: true },
      { id: 'categoria-monitor', codigo: 'MON', nombre: 'Monitores', esquema_campos: {}, activa: false },
      ...Array.from({ length: cantidadCategorias - 2 }, (_, indice) => ({
        id: 'categoria-' + indice, codigo: 'CAT' + String.fromCharCode(65 + indice),
        nombre: 'Categoría ' + (indice + 3), esquema_campos: {}, activa: true
      }))
    ],
    sedes: [{ id: 'sede-principal', codigo: 'PRIN', nombre: 'Sede principal', direccion: 'Edificio principal', activa: true }],
    areas: [{ id: 'area-soporte', sede_id: 'sede-principal', codigo: 'SOP', nombre: 'Soporte', activa: true }],
    ubicaciones: [{ id: 'ubicacion-almacen', area_id: 'area-soporte', codigo: 'ALM', nombre: 'Almacén', activa: true }],
    empleados: [{ id: 'empleado-soporte', documento: '1001', nombre_completo: 'Ana Pérez', ubicacion_id: 'ubicacion-almacen', cargo: 'Soporte TI', correo: null, activo: true }],
    usuarios: [{ id: 'cuenta-qa', nombre_completo: 'Cuenta de pruebas', correo: 'qa@example.test', roles: ['admin'], activo: true }]
  };
  const solicitudes = [];
  const estado = { errorListado: null };
  const headers = {
    'access-control-allow-origin': new URL(baseURL).origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type'
  };

  await page.route('**/api/v1/**', async (ruta) => {
    const peticion = ruta.request();
    const metodo = peticion.method();
    const url = new URL(peticion.url());
    const [, , , recurso, id] = url.pathname.split('/');
    const responder = (json, status = 200) => ruta.fulfill({ json, headers, status });

    if (metodo === 'OPTIONS') return ruta.fulfill({ headers, status: 204 });
    if (recurso === 'auth' && id === 'refresh') {
      return responder({ access_token: 'prueba-ui', user: { id: 'cuenta-qa', email: 'qa@example.test', roles: [rol] } });
    }

    const registros = datos[recurso];
    if (!registros) return responder({ detail: 'Ruta inesperada' }, 404);
    const cuerpo = peticion.postDataJSON();
    solicitudes.push({ metodo, recurso, id, consulta: Object.fromEntries(url.searchParams), cuerpo });

    if (metodo === 'GET' && id) return responder(registros.find((registro) => registro.id === id));
    if (metodo === 'GET') {
      if (estado.errorListado === recurso) return responder({ detail: 'Consulta no disponible' }, 503);
      const termino = (url.searchParams.get('q') ?? '').toLowerCase();
      const activo = url.searchParams.get('activo');
      const offset = Number(url.searchParams.get('offset'));
      const limit = Number(url.searchParams.get('limit')) || 20;
      const coincidencias = registros.filter((registro) => {
        const texto = [registro.nombre, registro.codigo, registro.nombre_completo, registro.documento].join(' ').toLowerCase();
        return texto.includes(termino) && (activo === null || String(registro.activa ?? registro.activo) === activo);
      });
      return responder({ items: coincidencias.slice(offset, offset + limit), total: coincidencias.length, offset, limit });
    }

    if (rol !== 'admin') return responder({ detail: 'Permiso denegado' }, 403);
    if (metodo === 'POST') {
      const claveEstado = ['empleados', 'usuarios'].includes(recurso) ? 'activo' : 'activa';
      const creado = { id: recurso + '-nuevo', [claveEstado]: true, ...cuerpo };
      if (recurso === 'usuarios') delete creado.password;
      registros.unshift(creado);
      return responder(creado, 201);
    }
    if (metodo === 'PUT') {
      const registro = registros.find((elemento) => elemento.id === id);
      Object.assign(registro, cuerpo);
      return responder(registro);
    }
    return responder({ detail: 'Método inesperado' }, 405);
  });

  return { solicitudes, estado };
}

function ultimaSolicitud(solicitudes, metodo, recurso) {
  return solicitudes.findLast((solicitud) => solicitud.metodo === metodo && solicitud.recurso === recurso);
}

test('Categorías conserva filtros, paginación, vacío y error', async ({ page, baseURL }) => {
  const { solicitudes, estado } = await prepararCatalogos(page, baseURL, 'admin', 21);
  await page.goto('/categorias');

  await expect(page.getByText('21 categorías · Página 1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anterior', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByText('21 categorías · Página 2')).toBeVisible();
  expect(ultimaSolicitud(solicitudes, 'GET', 'categorias').consulta).toEqual({ offset: '20', limit: '20' });
  await expect(page.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  await expect(page.getByText('21 categorías · Página 1')).toBeVisible();

  await page.getByLabel('Buscar categoría').fill(' Mon ');
  const filtros = page.getByRole('main').getByLabel('Estado', { exact: true });
  await filtros.selectOption('false');
  await page.getByRole('button', { name: 'Consultar', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Monitores' })).toContainText('Inactiva');
  await expect(page.getByRole('row').filter({ hasText: 'Portátiles' })).toHaveCount(0);
  expect(ultimaSolicitud(solicitudes, 'GET', 'categorias').consulta).toEqual({ offset: '0', limit: '20', q: 'Mon', activo: 'false' });

  await page.getByLabel('Buscar categoría').fill('sin resultados');
  await page.getByRole('button', { name: 'Consultar', exact: true }).click();
  await expect(page.getByText('No hay categorías para esta consulta.')).toBeVisible();
  estado.errorListado = 'categorias';
  await page.getByRole('button', { name: 'Consultar', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Consulta no disponible');
  await expect(page.getByText('No hay categorías para esta consulta.')).toHaveCount(0);
});

test('Categorías conserva creación, edición y validación de atributos dinámicos', async ({ page, baseURL }) => {
  const { solicitudes } = await prepararCatalogos(page, baseURL);
  await page.goto('/categorias');
  const abrir = page.getByRole('button', { name: 'Nueva categoría', exact: true });
  await abrir.click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar categoría' });
  await expect(dialogo).toBeVisible();
  const guardar = dialogo.getByRole('button', { name: 'Guardar categoría', exact: true });
  const codigo = dialogo.getByLabel('Código de categoría');
  const nombre = dialogo.getByLabel('Nombre', { exact: true });
  await expect(codigo).toBeFocused();

  await expect(guardar).toBeEnabled();
  await guardar.click();
  expect(await codigo.evaluate((campo) => campo.validity.valueMissing)).toBe(true);
  await codigo.fill('lab1');
  await nombre.fill('Laboratorio');
  await guardar.click();
  expect(await codigo.evaluate((campo) => campo.validity.patternMismatch)).toBe(true);
  expect(ultimaSolicitud(solicitudes, 'POST', 'categorias')).toBeUndefined();
  await codigo.fill('lab');

  const agregar = dialogo.getByRole('button', { name: 'Añadir campo' });
  await agregar.click();
  await dialogo.getByLabel('Nombre del campo').fill('serie');
  await agregar.click();
  await dialogo.getByLabel('Nombre del campo').last().fill('serie');
  await guardar.click();
  await expect(dialogo.getByRole('alert')).toHaveText('Cada campo personalizado debe tener un nombre diferente.');
  await dialogo.getByRole('button', { name: 'Quitar campo serie' }).last().click();
  await dialogo.getByLabel('Tipo de dato').selectOption('numero');
  await dialogo.getByLabel('Obligatorio').selectOption({ label: 'Sí' });
  await guardar.click();
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();
  await expect(page.getByRole('row').filter({ hasText: 'Laboratorio' })).toContainText('serie');
  expect(ultimaSolicitud(solicitudes, 'POST', 'categorias').cuerpo).toEqual({
    codigo: 'LAB', nombre: 'Laboratorio', esquema_campos: { serie: { tipo: 'numero', requerido: true } }
  });

  const editar = page.getByRole('button', { name: 'Editar Laboratorio' });
  await editar.click();
  const dialogoEdicion = page.getByRole('dialog', { name: 'Editar categoría' });
  await expect(dialogoEdicion).toBeVisible();
  await expect(dialogoEdicion.getByLabel('Nombre del campo')).toHaveValue('serie');
  await dialogoEdicion.getByLabel('Estado de la categoría').selectOption({ label: 'Inactiva' });
  await dialogoEdicion.getByRole('button', { name: 'Guardar categoría', exact: true }).click();
  await expect(dialogoEdicion).toBeHidden();
  await expect(abrir).toBeFocused();
  await expect(page.getByRole('row').filter({ hasText: 'Laboratorio' })).toContainText('Inactiva');
  expect(ultimaSolicitud(solicitudes, 'PUT', 'categorias')).toMatchObject({ id: 'categorias-nuevo', cuerpo: { activa: false } });
});

test('Categorías permite recorrer la tabla con teclado a 375 px', async ({ page, baseURL }) => {
  await prepararCatalogos(page, baseURL);
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/categorias');

  const tabla = page.getByRole('region', { name: 'Listado de categorías' });
  await expect(tabla).toBeVisible();
  await page.getByRole('button', { name: 'Consultar', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(tabla).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => tabla.evaluate((region) => region.scrollLeft)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Nueva categoría', exact: true }).click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar categoría' });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Añadir campo', exact: true }).click();
  await expect(dialogo.getByLabel('Nombre del campo')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Ubicaciones conserva las pestañas, las relaciones y la edición', async ({ page, baseURL }) => {
  const { solicitudes } = await prepararCatalogos(page, baseURL);
  await page.goto('/ubicaciones');
  const niveles = page.getByRole('navigation', { name: 'Niveles de ubicación' });
  await expect(page.locator('form.editor')).toHaveCount(0);

  await expect(niveles.getByRole('button', { name: 'Sedes' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('row').filter({ hasText: 'Sede principal' })).toBeVisible();
  await page.getByRole('button', { name: 'Nueva sede', exact: true }).click();
  let guardar = page.getByRole('button', { name: 'Guardar registro', exact: true });
  await page.getByLabel('Código', { exact: true }).fill('alternativa');
  await page.getByLabel('Nombre', { exact: true }).fill('Sede alternativa');
  await guardar.click();
  await expect(page.getByRole('row').filter({ hasText: 'Sede alternativa' })).toBeVisible();
  expect(ultimaSolicitud(solicitudes, 'POST', 'sedes').cuerpo).toEqual({ codigo: 'ALTERNATIVA', nombre: 'Sede alternativa', direccion: null });
  await expect(page.locator('form.editor')).toHaveCount(0);

  await niveles.getByRole('button', { name: 'Áreas', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Soporte' })).toContainText('Sede principal');
  await page.getByRole('button', { name: 'Nueva área', exact: true }).click();
  guardar = page.getByRole('button', { name: 'Guardar registro', exact: true });
  await page.getByLabel('Código', { exact: true }).fill('sala');
  await page.getByLabel('Nombre', { exact: true }).fill('Sala técnica');
  await page.getByLabel('Sede', { exact: true }).selectOption('sedes-nuevo');
  await guardar.click();
  await expect(page.getByRole('row').filter({ hasText: 'Sala técnica' })).toContainText('Sede alternativa');
  expect(ultimaSolicitud(solicitudes, 'POST', 'areas').cuerpo).toEqual({ codigo: 'SALA', nombre: 'Sala técnica', sede_id: 'sedes-nuevo' });
  await expect(page.locator('form.editor')).toHaveCount(0);

  await niveles.getByRole('button', { name: 'Ubicaciones', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Almacén' })).toContainText('Sede principal / Soporte');
  await page.getByRole('button', { name: 'Nueva ubicación', exact: true }).click();
  guardar = page.getByRole('button', { name: 'Guardar registro', exact: true });

  await page.getByLabel('Código', { exact: true }).fill('dep');
  await page.getByLabel('Nombre', { exact: true }).fill('Depósito');
  const area = page.getByLabel('Área', { exact: true });
  await guardar.click();
  expect(await area.evaluate((campo) => campo.validity.valueMissing)).toBe(true);
  expect(ultimaSolicitud(solicitudes, 'POST', 'ubicaciones')).toBeUndefined();
  await area.selectOption('areas-nuevo');
  await guardar.click();
  await expect(page.getByRole('row').filter({ hasText: 'Depósito' })).toBeVisible();
  expect(ultimaSolicitud(solicitudes, 'POST', 'ubicaciones').cuerpo).toEqual({ codigo: 'DEP', nombre: 'Depósito', area_id: 'areas-nuevo' });
  await page.getByRole('button', { name: 'Editar Depósito' }).click();
  await expect(area).toHaveValue('areas-nuevo');
  await page.getByLabel('Nombre', { exact: true }).fill('Depósito central');
  await guardar.click();
  await expect(page.getByRole('row').filter({ hasText: 'Depósito central' })).toBeVisible();
  expect(ultimaSolicitud(solicitudes, 'PUT', 'ubicaciones').cuerpo.nombre).toBe('Depósito central');
  await expect(page.locator('form.editor')).toHaveCount(0);
});

test('Empleados conserva campos obligatorios y edición con la ubicación asignada', async ({ page, baseURL }) => {
  const { solicitudes } = await prepararCatalogos(page, baseURL);
  await page.goto('/empleados');

  await expect(page.getByRole('row').filter({ hasText: 'Ana Pérez' })).toContainText('Sede principal / Soporte / Almacén');
  const registrar = page.getByRole('button', { name: 'Nuevo empleado', exact: true });
  await registrar.click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar empleado' });
  const nombre = dialogo.getByLabel('Nombre completo');
  await expect(nombre).toBeFocused();
  await nombre.fill('Luis Rojas');
  await dialogo.getByLabel('Documento', { exact: true }).fill('1002');
  await dialogo.getByLabel('Ubicación', { exact: true }).selectOption('ubicacion-almacen');
  const cargo = dialogo.getByLabel('Cargo', { exact: true });
  const guardar = dialogo.getByRole('button', { name: 'Guardar empleado', exact: true });
  await guardar.click();
  expect(await cargo.evaluate((campo) => campo.validity.valueMissing)).toBe(true);
  expect(ultimaSolicitud(solicitudes, 'POST', 'empleados')).toBeUndefined();
  await cargo.fill('Soporte de campo');
  await guardar.click();
  await expect(page.getByRole('row').filter({ hasText: 'Luis Rojas' })).toBeVisible();
  await expect(dialogo).toBeHidden();
  await expect(registrar).toBeFocused();
  expect(ultimaSolicitud(solicitudes, 'POST', 'empleados').cuerpo).toEqual({
    documento: '1002', nombre_completo: 'Luis Rojas', ubicacion_id: 'ubicacion-almacen', cargo: 'Soporte de campo', correo: null
  });
  const editar = page.getByRole('button', { name: 'Editar Luis Rojas' });
  await editar.click();
  const dialogoEdicion = page.getByRole('dialog', { name: 'Editar empleado' });
  const cargoEdicion = dialogoEdicion.getByLabel('Cargo', { exact: true });
  await expect(cargoEdicion).toHaveValue('Soporte de campo');
  await cargoEdicion.fill('Coordinación');
  await dialogoEdicion.getByRole('button', { name: 'Guardar empleado', exact: true }).click();
  await expect(dialogoEdicion).toBeHidden();
  await expect(registrar).toBeFocused();
  await expect(page.getByRole('row').filter({ hasText: 'Luis Rojas' })).toContainText('Coordinación');
  expect(ultimaSolicitud(solicitudes, 'PUT', 'empleados').cuerpo).toMatchObject({ cargo: 'Coordinación', activo: true });
});

test('Usuarios conserva roles, protección de la cuenta propia y edición modal', async ({ page, baseURL }) => {
  const { solicitudes } = await prepararCatalogos(page, baseURL);
  await page.goto('/usuarios');
  const editarPropia = page.getByRole('button', { name: 'Editar Cuenta de pruebas', exact: true });
  await editarPropia.click();
  const dialogoPropia = page.getByRole('dialog', { name: 'Editar usuario' });
  await expect(dialogoPropia).toBeVisible();
  await expect(dialogoPropia.getByLabel('Estado de la cuenta')).toBeDisabled();
  await expect(dialogoPropia.getByRole('checkbox', { name: 'Administrador' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialogoPropia).toBeHidden();
  await expect(editarPropia).toBeFocused();

  const crear = page.getByRole('button', { name: 'Nuevo usuario', exact: true });
  await crear.click();
  const dialogo = page.getByRole('dialog', { name: 'Crear usuario' });
  const nombre = dialogo.getByLabel('Nombre completo');
  await expect(nombre).toBeFocused();
  await nombre.fill('Cuenta temporal');
  await dialogo.getByLabel('Correo de acceso').fill('temporal@example.test');
  await dialogo.getByLabel('Contraseña inicial').fill('Clave-temporal-123');
  const guardar = dialogo.getByRole('button', { name: 'Guardar usuario', exact: true });
  await guardar.click();
  await expect(dialogo.getByRole('alert')).toHaveText('Selecciona al menos un rol para esta cuenta.');
  expect(ultimaSolicitud(solicitudes, 'POST', 'usuarios')).toBeUndefined();
  await dialogo.getByRole('checkbox', { name: 'Técnico' }).check();
  await dialogo.getByRole('checkbox', { name: 'Auditor' }).check();
  await guardar.click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Cuenta temporal' })).toContainText('Técnico');
  expect(ultimaSolicitud(solicitudes, 'POST', 'usuarios').cuerpo).toMatchObject({ roles: ['tecnico', 'auditor'] });

  const editar = page.getByRole('button', { name: 'Editar Cuenta temporal', exact: true });
  await editar.click();
  const dialogoEdicion = page.getByRole('dialog', { name: 'Editar usuario' });
  await expect(dialogoEdicion.getByLabel('Correo de acceso')).toHaveValue('temporal@example.test');
  await dialogoEdicion.getByLabel('Estado de la cuenta').selectOption({ label: 'Inactivo' });
  await dialogoEdicion.getByRole('button', { name: 'Guardar usuario', exact: true }).click();
  await expect(dialogoEdicion).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Cuenta temporal' })).toContainText('Inactivo');
  expect(ultimaSolicitud(solicitudes, 'PUT', 'usuarios').cuerpo).toMatchObject({ activo: false, roles: ['tecnico', 'auditor'] });
});

test('los tres catálogos conservan la consulta para el auditor', async ({ page, baseURL }) => {
  const { solicitudes } = await prepararCatalogos(page, baseURL, 'auditor');
  for (const ruta of ['/categorias', '/ubicaciones', '/empleados']) {
    await page.goto(ruta);
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Consultar' })).toBeEnabled();
    await expect(page.locator('form.editor')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Nuevo|Nueva/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Editar / })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(solicitudes.every(({ metodo }) => metodo === 'GET')).toBe(true);
});
