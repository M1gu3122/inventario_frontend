# D5 — Licencias, garantías e importación CSV

## Correspondencia y fuente de datos

| Módulo real | Pantalla D5 | Servicios existentes | Datos conservados |
| --- | --- | --- | --- |
| Licencias | Listado compacto, filtros, formulario inline, asignaciones e historial | `api_licencias.js`, `api_empleados.js`, `api_activos.js` | Resumen de asientos, proveedor, costo, vigencia, asignaciones, titular y motivo de liberación |
| Garantías | Listado compacto y formulario inline de alta/edición | `api_garantias.js`, `api_activos.js`, `api_documentos.js` | Activo, proveedor, vigencias, condiciones y documento asociado |
| Importación CSV | Stepper de tres etapas según el flujo real: selección/mapeo, validación del servicio y confirmación | `api_importacion.js` | Plantilla descargada del servicio, filas/errores del dry-run, conflictos y resultado final |

La sesión y los permisos se siguen leyendo de la sesión actual. La interfaz no añade accesos ni operaciones.

## Drawer móvil de Documentos (verificación D4 previa)

Se añadió `clave_fuente` a los metadatos del drawer a partir del detalle real devuelto por `obtenerDocumento`; la referencia se quiebra en líneas para no ensanchar la página. La prueba móvil controlada verifica que el cuerpo del drawer tiene desplazamiento propio, se llega al último enlace, el enlace sigue siendo el objetivo de interacción en su centro, el hash y una referencia larga no producen desbordamiento horizontal, el drawer no depende del footer y la acción de reproceso autorizada sigue disponible.

Escape y el botón Cerrar fueron verificados por separado: ambos cierran el drawer y devuelven foco al disparador. La captura móvil de D4 se regeneró al tamaño del viewport (375 CSS px) en vez de capturar toda la página; el footer que aparecía bajo el drawer en la anterior captura full-page estaba fuera del viewport del diálogo.

## Funcionalidad preservada

- Licencias conserva alta, edición, filtro de vigentes, resumen API, asignación por UUID, consulta paginada de empleados/activos, filtro del historial y liberación con motivo obligatorio.
- Garantías conserva alta/edición, selección del activo, fechas con límite mínimo, condiciones y asociación opcional a documentos ya registrados.
- CSV conserva descarga de plantilla, lectura local de encabezados, codificación y delimitador, mapeo, dry-run, errores por fila, conflictos, consentimiento explícito de sobrescritura y confirmación final. El botón final solo se habilita cuando la respuesta del servicio satisface las validaciones actuales.
- Se mantiene el bloqueo de doble envío existente (`ocupada`) y los permisos existentes para encargado y técnico.

## Diferencias y límites del prototipo

- El prototipo combina Licencias y Garantías en una vista por pestañas. La aplicación tiene rutas independientes; se mantienen sus URLs y módulos.
- El prototipo de CSV tiene cuatro pasos y selectores de tipo de importación. La aplicación real agrupa selección y mapeo y sus servicios actuales exponen plantilla, dry-run y confirmación para activos. No se añadió un paso artificial ni importación de empleados/ubicaciones.
- No se crearon alertas independientes, operaciones de garantía, métricas, asignaciones, filas CSV ni notificaciones que la API no entregue.
- La consulta para elegir activos/documentos en Garantías conserva el límite actual de 100 registros por consulta y su paginación de activos. No se alteró ese contrato.

## Evidencias

Las capturas se generaron con respuestas controladas exclusivamente por Playwright; sus identidades, filas y operaciones no existen en la aplicación de producción.

- `artifacts/d5/licencias-dark-1440.png`
- `artifacts/d5/licencias-light-1440.png`
- `artifacts/d5/garantias-dark-1440.png`
- `artifacts/d5/importacion-dark-1440.png`
- `artifacts/d5/importacion-validation-errors-1440.png`
- `artifacts/d5/importacion-mobile-375.png`
- `artifacts/d4/documentos-movil-drawer-375.png` (evidencia D4 actualizada)

## Pruebas

Resultados de esta entrega:

- `npm run check`: aprobado, sin errores ni advertencias.
- `npm run build`: aprobado.
- `npm test`: 29 pruebas aprobadas en 6 archivos.
- E2E D5 controladas (desktop y mobile): 14 aprobadas.
- E2E controladas del drawer móvil D4: 3 aprobadas.
- Pruebas con backend/credenciales reales: no ejecutadas; no hay `E2E_PASSWORD` configurada.

No se modificaron Reportes ni sus pruebas pendientes de 34 px frente a 44 px.
