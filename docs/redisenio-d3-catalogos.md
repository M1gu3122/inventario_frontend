# D3: catálogos y organización

## Correspondencia entre vistas y datos

| Módulo y ruta preservada | Vista aplicada | Servicio existente | Límites de datos |
| --- | --- | --- | --- |
| Categorías — `/categorias` | Tabla compacta, búsqueda, filtro de estado, badges de atributos y diálogo para crear/editar | `api_categorias.js` | No hay conteo de activos por categoría; la columna se omite. |
| Ubicaciones — `/ubicaciones` | Selector de nivel Sedes/Áreas/Ubicaciones, búsqueda, estado y formulario contextual en línea | `api_sedes.js`, `api_areas.js`, `api_ubicaciones.js` | La aplicación conserva la jerarquía bajo una sola ruta. No hay conteo de activos por ubicación. |
| Empleados — `/empleados` | Tabla compacta y diálogo existente para crear/editar; área contextual derivada de la ubicación | `api_empleados.js`, `api_ubicaciones.js`, `api_areas.js` | El servicio de empleados no incluye activos asignados ni área directa. No se muestran conteos; el área se deriva de catálogos completos ya consultados. |
| Usuarios y roles — `/usuarios` | Tabla compacta, badges para todos los roles y diálogo para crear/editar | `api_usuarios.js` | La API admite más de un rol; se muestran todos para representar los permisos acumulados. |

Las listas, filtros, paginación, formularios, mutaciones y controles de acceso siguen usando las rutas y servicios existentes. No se trasladaron datos del prototipo a producción. Los diálogos se usan en Categorías, Empleados y Usuarios; Ubicaciones mantiene el formulario en línea porque la edición depende del nivel jerárquico seleccionado.

## Sistema visual y componentes

Las páginas reutilizan `Catalogo.svelte` y `TablaCatalogo.svelte` para la estructura compacta, filtros, estados y tablas. `Dialogo.svelte` centraliza el ciclo de vida accesible de los diálogos y `Avisos.svelte` presenta confirmaciones visuales. Se conservan los tokens, tipografías y temas de D1. Las tablas estrechas en móvil desplazan su contenido internamente; la página no necesita desplazamiento horizontal.

## Capturas

Las capturas de `artifacts/d3/` se generaron con rutas API controladas por `tests/e2e/d3-evidencias.spec.js`; esa fixture existe solo en E2E.

- Categorías, escritorio oscuro: `categorias-dark-1440.png`
- Categorías, escritorio claro: `categorias-light-1440.png`
- Ubicaciones, escritorio oscuro: `ubicaciones-dark-1440.png`
- Empleados, diálogo abierto: `empleados-modal-dark-1440.png`
- Usuarios y roles, escritorio oscuro: `usuarios-dark-1440.png`
- Categorías, móvil 375 px: `catalogos-mobile-375.png`

## Diferencias frente al prototipo

- Se omiten conteos de activos que no ofrecen los servicios actuales; no se calculan a partir de resultados paginados.
- Ubicaciones conserva su navegación jerárquica dentro de `/ubicaciones`, porque crear rutas separadas alteraría la arquitectura existente.
- Usuarios muestra todos los roles acumulados, aunque el ejemplo HTML represente uno solo.
- El área del empleado se obtiene de la ubicación y los catálogos completos ya disponibles. No se agrega un campo ni endpoint.
- El HTML de referencia disponible en el workspace original se llama `index.html`; el archivo con nombre literal `index(1).html` no está presente en el checkout D3.

## Verificación

Las pruebas de interfaz y CRUD controlan las respuestas HTTP dentro de Playwright y no incorporan fixtures a producción. Las pruebas de integración con backend real necesitan `E2E_PASSWORD`; su estado se informa por separado en la entrega. Reportes y sus pruebas pendientes de altura 34 px/44 px quedan fuera de D3.
