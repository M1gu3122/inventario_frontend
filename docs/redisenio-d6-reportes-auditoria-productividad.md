# D6 · Reportes, Auditoría y productividad

D6 parte de `d29e7a4f7d3142425b24c4bd11d3b09c4a67669d`. La referencia visual es el `index.html` del worktree original, con SHA-256 `4030bcac69110cacc9ca6f46a45f5924263f308419e2def04855d00f1ea5ef80`.

## Reportes

- El panel conserva los ocho tipos, los filtros específicos, la paginación, la validación de UUID y los accesos existentes mediante `?tipo=`. La fila del reporte consultado toma del prototipo el nombre, el resumen y las acciones agrupadas. La consulta con filtros sigue disponible sobre los resultados.
- El selector nativo tiene un área pulsable de 44 px y un borde visible de 34 px. El foco se dibuja alrededor del borde. Las ocho comprobaciones existentes conservan su umbral de 44 px. Una prueba adicional comprueba el borde de 34 px y que el selector recibe eventos en los dos extremos de su caja.
- El CSV y la impresión conservan la consulta de todas las páginas con los filtros aplicados. La vista previa utiliza esa misma consulta y comparte la tabla de resultados. Imprimir desde la vista previa usa los datos que se acaban de revisar. Chromium aplica A4 horizontal al imprimir y devuelve el listado a su paginación al finalizar.

## Auditoría

- Conserva filtros, conversión de fechas a UTC, paginación y acceso para administrador o auditor. La fila resume el evento y abre un drawer de solo lectura con los metadatos y el JSON completo que ya devuelve la API.
- El drawer permite desplazar y seleccionar el contenido, copiar JSON y volver al botón de apertura con Escape. Si el navegador deniega acceso al portapapeles, selecciona el texto para copia manual.
- La acción de exportar Auditoría y las columnas simuladas del prototipo se omiten. El detalle muestra los campos presentes en la respuesta y el módulo conserva su flujo de consulta.

## Paleta y atajos

- «Ir a un módulo» reutiliza los mismos enlaces y reglas de visibilidad del menú. La entrada filtra esos nombres, incluso si se omiten tildes. El atajo es Ctrl+K o ⌘K, las flechas recorren enlaces, Enter abre y Escape cierra.
- El alcance de la paleta es la navegación. El reporte de Notificaciones conserva su consulta existente. La búsqueda global y la bandeja de notificaciones del prototipo quedan fuera de D6.

## Verificación local

- `npm run check`, `npm run build` y `npm test` pasaron. Vitest ejecutó 29 pruebas.
- Playwright aprobó 44 casos en Chromium en los proyectos desktop y mobile. La ejecución focalizada incluyó exportación, estados de carga y vacío, permisos, foco, copia de JSON y contención a 375, 768, 1024 y 1440 px. El PDF de prueba contiene 101 filas y mide aproximadamente 842 × 595 puntos.
- La selección más amplia de 60 casos aprobó 53. Seis fallos del Dashboard corresponden al texto de carga y al bloque «Detalles de sesión». El commit base D5 ya expone la carga como nombre accesible y carece de ese bloque. El caso de edición de Licencias que agotó el tiempo en escritorio pasó con un solo worker.

Las capturas y el PDF se generan en `test-results/d6-final/` a partir de respuestas controladas de Playwright. La vista previa presenta el contenido completo en pantalla y el navegador aplica los saltos de página a la salida impresa. Las pruebas con backend real, la suite E2E integral y la verificación completa con lectores de pantalla quedan pendientes.

## Cierre de D6 · Legibilidad de Reportes

El renderizador anterior aplicaba `JSON.stringify` a cualquier campo compuesto. La implementación de la API en `backend/app/routers/auditoria.py` devuelve categoría con nombre y código, ubicación con sede y área en Inventario, y ubicación simple en Responsables. Se revisaron también las salidas de Historial, Licencias, Garantías, Mantenimientos, Propuestas y Notificaciones para aplicar formatos según el significado del campo.

- Tabla, vista previa e impresión comparten la representación. Se muestra el nombre disponible, con código o ID como respaldo. Una ubicación jerárquica muestra los niveles presentes de sede a ubicación. Los valores vacíos se señalan con un guion y los objetos de catálogo sin referencias muestran un mensaje explícito.
- Las fechas de calendario conservan su día. Las horas con zona se muestran en hora de Bogotá y las horas sin zona conservan la hora recibida. Los importes se muestran en COP con hasta dos decimales. Las referencias técnicas disponen de una columna propia con UUID completos. Se ajustaron los anchos al contenido y la impresión conserva A4 horizontal, encabezados repetidos y control de saltos por fila.
- El CSV conserva las claves y valores originales, incluidos los objetos, y el prefijo que protege los valores de texto frente a fórmulas. La prueba compara la tabla, la vista previa y la impresión con el mismo filtro aplicado y verifica el CSV de 101 filas.

Se reprodujeron los seis fallos del Dashboard en `4133e81` antes de editar D6. Dos aserciones buscan «Cargando indicadores» en el texto del estado, que D2 (`330a981`) expone mediante `aria-label`. Las otras cuatro intentan abrir «Detalles de sesión» para técnico y encargado, un bloque retirado en D2. Los casos y el Dashboard se conservaron sin modificaciones.

La evidencia de cierre se generó en `test-results/d6-cierre-entrega/` con datos controlados de Playwright. La verificación incluye 40 pruebas unitarias, 44 E2E focalizadas, análisis de Svelte, compilación y comprobación del PDF extraído. La comprobación del backend real queda pendiente de D7.
