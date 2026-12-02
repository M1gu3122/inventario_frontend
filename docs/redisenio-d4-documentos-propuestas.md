# D4: Documentos y Propuestas OCR

## Correspondencia de vistas y servicios

| Ruta preservada | Presentación D4 | Servicios existentes |
| --- | --- | --- |
| `/documentos` | Tabla compacta con estado OCR, referencia y relación con propuestas; filtros por tipo y estado; ficha en drawer lateral; registro en diálogo | `api_documentos.js`: listar, obtener detalle, consultar configuración, registrar referencia y reprocesar |
| `/propuestas` | Bandeja compacta; formulario de borrador; mesa de revisión de ancho completo con origen, confianza por campo, campos críticos, duplicados, trazabilidad y decisión | `api_propuestas.js`: listar, obtener, crear, actualizar, duplicados, revisar, aprobar individual/en lote, rechazar, marcar duplicada y vincular; catálogos/activos existentes para opciones y candidatos |

## Funcionalidad preservada

- Documentos conserva los enlaces originales a SharePoint, las referencias de origen, errores OCR, metadatos y propuestas asociadas que entrega la API. El reproceso sigue limitado al rol administrador y la configuración/registro mantiene su permiso actual.
- La revisión de propuestas sigue siendo humana. La confianza OCR solo se muestra como referencia; no cambia decisiones ni aprobaciones.
- Se conservan campos críticos, correcciones de borrador, invalidación de revisiones, consulta de duplicados, revisiones explícitas, justificaciones, conflictos y trazabilidad.
- La aprobación por lote continúa siendo una única operación atómica del servicio actual. No se añadió rechazo por lote, porque no existe esa operación en los servicios.
- La revisión compleja ocupa el área principal. Solo el detalle de documentos usa el drawer compartido `Dialogo.svelte`, con Escape y retorno del foco; el registro usa el mismo componente como diálogo.
- `TablaCatalogo.svelte` proporciona desplazamiento horizontal de tabla en móviles. La página no se desborda horizontalmente.

## Límites del contrato consumido

- Documentos ofrece filtros por tipo y estado, paginación y total de la consulta. No hay búsqueda textual en el servicio del frontend ni conteos simultáneos por estado; se conservan los filtros disponibles sin simular contadores.
- El servicio de documentos no expone contenido/preview del archivo. Se muestra el enlace real cuando existe; no se dibuja una vista ficticia del original.
- La ficha del documento muestra las propuestas asociadas que devuelve el contrato y el ID de activo creado/vinculado cuando el servicio lo incluye. No se deduce una relación desde una página incompleta.
- La propuesta expone `datos`, `confianzas_campos` y `revision_campos`, pero no un conjunto separado de campos OCR originales frente a una copia corregida. D4 presenta el valor vigente, confianza y estado de revisión; no inventa una comparación lado a lado.
- Las capturas se producen con fixtures Playwright locales y no representan datos de producción. Las operaciones reales siguen usando los servicios existentes.

## Capturas controladas

La prueba `tests/e2e/d4-evidencias.spec.js` genera:

- `artifacts/d4/documentos-dark-1440.png`
- `artifacts/d4/documentos-light-1440.png`
- `artifacts/d4/propuestas-dark-1440.png`
- `artifacts/d4/propuestas-light-1440.png`
- `artifacts/d4/propuestas-revision-ocr-dark-1440.png`
- `artifacts/d4/documentos-movil-drawer-375.png`

## Pruebas

`npm run check`, `npm run build`, `npm test` y las pruebas E2E controladas de Documentos/Propuestas se verifican en el commit D4. La suite requiere `E2E_BASE_URL` aislado para evitar reutilizar servidores de otros worktrees. `E2E_PASSWORD` no está configurada; las pruebas que exigen credenciales/backend real quedan fuera y no se reportan como aprobadas. Las pruebas pendientes de Reportes sobre 34 px/44 px no se modifican.
