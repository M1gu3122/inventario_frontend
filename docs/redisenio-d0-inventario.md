# Rediseño del frontend — D0: inventario y diagnóstico

## Objetivo y límites

Reproducir en el frontend SvelteKit la apariencia de `index.html`, conservando las URLs, la sesión, los permisos, las validaciones, los eventos y los servicios reales. El prototipo es referencia visual, no fuente de lógica ni de datos. No se incorporan sus arrays, usuarios de demostración, cifras, operaciones locales ni endpoints.

Quedan fuera de alcance backend, migraciones, modelos, servicios HTTP, contratos API, reglas de negocio y despliegue. No se autoriza cambio de rama principal, push ni merge.

## Estado encontrado

- Aplicación SvelteKit con layout compartido en `src/routes/+layout.svelte`, dashboard en `src/routes/+page.svelte` y páginas de negocio en las rutas descritas abajo.
- El layout ya restaura/cierra sesión con `api_auth.js`, comparte sesión por contexto, y monta `Navbar` y `Topbar`. El rediseño debe conservar esa integración.
- Los servicios HTTP se encuentran en `src/lib/services/api_*.js`; existen servicios para activos, propuestas, movimientos, empleados, ubicaciones, sedes, áreas, licencias, garantías, reportes (a confirmar en su página/servicio), auditoría, documentos, usuarios, categorías, importación y autenticación.
- `index.html` declara una estética oscura con acento lima (`#c5f25b`), fondos carbón, bordes finos, radios de 5 px y controles de 34 px. Usa Bricolage Grotesque, IBM Plex Sans e IBM Plex Mono con fallback de sistema. Define tema claro alternativo.
- El prototipo simula estado en memoria: `DATA`, `NAV`, usuario/roles, indicadores, vencimientos, notificaciones, movimientos y operaciones de alta/aprobación/importación. No debe migrarse como implementación.
- Rutas actuales identificadas: `/`, `/login`, `/activos`, `/propuestas`, `/empleados`, `/ubicaciones`, `/licencias`, `/garantias`, `/reportes`, `/auditoria`, `/documentos`, `/usuarios`, `/categorias`, `/importacion`. No se crearán rutas nuevas ni se alterarán URLs.
- Hay pruebas existentes en `tests/` y `tests/e2e/` para autenticación, layout, activos, propuestas, documentos, catálogos, garantías y reportes. Constituyen la base de regresión al implementar; D0/D1 no ejecuta pruebas ni modifica comportamiento.

## Riesgos y decisiones

1. **Datos demo confundibles con datos reales:** usar solo la respuesta de las funciones de carga actuales; donde no exista dato real, conservar estado vacío o función actual y documentar la limitación.
2. **Fidelidad del tema claro:** el prototipo solo presenta variables claras básicas; tokens secundarios deberán derivarse de la paleta documentada, sin crear datos o funcionalidades.
3. **Fuentes:** declarar las tres familias y fallbacks. Verificar si los archivos de fuente existen antes de incluirlos; no inventar recursos remotos.
4. **Cobertura de pantallas:** el prototipo tiene vistas para sedes, áreas y movimientos, pero no todas corresponden necesariamente a URLs actuales. Se integrarán dentro de sus páginas actuales cuando corresponda; sin rutas nuevas.
5. **Componentes e interacciones:** drawer de detalle, filtros guardados, paleta de comandos, notificaciones, atajos y vista de impresión del prototipo se consideran ideas visuales. Solo se incorporan si existe una operación o estado equivalente en la aplicación; de lo contrario, se omiten y se registra la limitación.

## Línea base de archivos

- Estructura y shell: `src/routes/+layout.svelte`, `src/lib/components/Navbar.svelte`, `src/lib/components/Topbar.svelte`, `src/lib/components/Footer.svelte`.
- Pantallas: `src/routes/+page.svelte` y las páginas bajo `src/routes/` listadas arriba.
- Servicios existentes: `src/lib/services/`.
- Referencia visual no ejecutable como fuente de negocio: `index.html`.
- Verificación posterior a implementación: `npm run check`, `npm test`, `npm run test:e2e` y comparación visual responsive; no ejecutadas en esta fase.

## Criterios de aceptación globales

- Cada URL existente sigue resolviendo y conserva sus operaciones, permisos y contratos.
- Los datos visibles se obtienen mediante los servicios actuales; ninguna muestra demo del prototipo aparece en producción.
- El lenguaje visual, los tokens, el shell y los componentes reproducen el prototipo con adaptación responsive y accesible.
- Las regresiones de UI y operaciones pasan con la infraestructura de pruebas existente.
