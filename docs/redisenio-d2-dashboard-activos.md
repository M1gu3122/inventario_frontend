# D2 · Dashboard y Activos

## Correspondencia entre prototipo y aplicación

| Vista / patrón de `index(1).html` | Implementación D2 | Fuente real / comportamiento |
| --- | --- | --- |
| Panel con indicadores compactos | `src/routes/+page.svelte` | `obtenerKpis()` (`GET /api/v1/auditoria/reportes/kpis`); pinta únicamente claves numéricas recibidas. |
| Próximos vencimientos agregados | Desglose por tramos, solo cuando el endpoint devuelve objetos con cantidades numéricas | Mismos KPIs del servicio de auditoría; no se crean listas de entidades ni fechas. |
| Gráfica por categoría y estado | Omitida | Los KPIs no incluyen la distribución por categoría. La lista de activos está paginada y no permite calcular un total completo sin recorrer datos o un endpoint específico. |
| Vencimientos individuales | Omitidos | La API consultada solo ofrece agregados; no contiene fechas/filas detalladas en este flujo. |
| Activos sin movimiento | Omitidos | No existe un servicio agregado para medir inactividad; el historial expuesto es por activo y paginado. |
| Mantenimiento pendiente y movimientos recientes | Omitidos del Dashboard | No hay en los servicios actuales una consulta completa y autorizada para esos resúmenes en la vista Dashboard. Las operaciones y el historial individual siguen disponibles desde Activos. |
| Tabla compacta de activos | Tabla existente, con densidad y colores alineados al prototipo | `listarActivos()` paginado; catálogos actuales para nombres de categoría y ubicación. |
| Filtros y chips | Filtros actuales por categoría y estado; chips para los filtros aplicados | Envían los parámetros existentes `categoria`, `estado`, `offset`, `limit`; quitar chip vuelve a consultar el servicio. |
| Selector de columnas | Controles locales de visibilidad para Categoría, Ubicación y Estado | Solo cambia presentación; no modifica datos, consultas ni permisos. |
| Drawer de activo | Dialog nativo lateral con datos, operaciones permitidas e historial | `obtenerActivo()`, `listarMovimientos()` y `registrarMovimiento()` existentes. Conserva reglas de rol, validación, confirmación y tratamiento de conflicto/error. |
| Vista Kanban | Omitida | La respuesta de activos se pagina; un tablero derivado de la página visible presentaría como inventario completo un conjunto parcial. |
| Registro y edición | Formulario real existente, visualmente adaptado | Se conservan `crearActivo()`, `actualizarActivo()`, atributos dinámicos y validaciones actuales. Permanece expandido en la página para no alterar el flujo existente. |

## Cobertura funcional protegida

Se mantienen rutas, importaciones de servicio, parámetros, contratos, envío de formularios, restricciones por rol, edición y operaciones del ciclo de vida. El detalle cambió de sección en flujo al drawer solicitado por el prototipo; usa `<dialog>` nativo, se cierra con botón o Escape, retiene el foco durante la tarea y permite restaurar el foco al control que abrió la ficha.

La sesión de capturas procede de una respuesta controlada **solo en `tests/e2e/d2-evidencias.spec.js`**. Los valores y el correo `example.test` no se incorporan a producción. No se dispuso de credenciales/backend real durante la captura. La prueba no crea una ruta o servicio en la aplicación.

## Limitaciones visuales conocidas

- No se muestran la gráfica por categoría/estado ni las listas de vencimientos, inactividad, mantenimiento pendiente o movimientos recientes que el prototipo calcula con arreglos ficticios.
- Kanban se omite hasta disponer de una respuesta completa que no confunda la página actual con el inventario total.
- El formulario de alta/edición sigue visible debajo de la tabla porque el flujo real actual está implementado inline. El contenido y operaciones se conservaron; no se transformó en un modal para evitar alterar el patrón funcional existente.
- Las capturas utilizan fixtures de prueba controlados y no representan un estado de base de datos real.

## Verificación móvil de revisión

A 375 px, la captura de Activos se genera con el menú cerrado. La página no desborda horizontalmente; el listado mantiene su propio desplazamiento horizontal; filtros, acciones de fila y formulario de registro permanecen accesibles. El drawer llena el viewport, su contenido conserva el desplazamiento vertical interno y no genera desplazamiento horizontal. Escape lo cierra.

La ficha móvil se captura tras terminar su transición de entrada para evitar una imagen translúcida intermedia. No fue necesario cambiar los estilos del drawer.

El formulario ya está separado en grupos de identificación/ubicación y compra/documentación, con campos obligatorios y opcionales indicados. Mantenerlo inline preserva el flujo actual y evita agregar un paso modal a un formulario largo; la mejora visual viable ya está aplicada mediante esos grupos y el espaciado responsive.

## Evidencias

Las capturas D2 están en `artifacts/d2/`: Dashboard dark/light desktop (1440 px), Activos desktop dark, detalle lateral, Activos móvil con el menú cerrado, drawer móvil y una captura adicional del menú móvil abierto (375 px). Las genera Playwright a partir del test controlado; no utilizan datos de producción.
