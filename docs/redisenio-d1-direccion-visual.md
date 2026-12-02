# Rediseño del frontend — D1: dirección visual y plan de ejecución

## Dirección visual aprobada para implementación

Tomar `index.html` como especificación visual: interfaz compacta de administración, superficies carbón, acento lima, tipografía editorial para títulos, sans para lectura y mono para metadatos. Mantener densidad de tablas, bordes discretos, estados cromáticos, botones pequeños, navegación lateral fija, topbar sticky y adaptación móvil. El tema claro usará la variante explícita del prototipo.

Tokens de referencia: fondo `#101214`, panel `#171a1f`, superficie elevada `#1e2228`, líneas `#2b3139` / `#3a414c`, texto `#ebe7de`, secundario `#a1a8b2`, acento `#c5f25b`; estados verde `#4fd1a5`, azul `#7db4ff`, ámbar `#f0b35a`, violeta `#b99cff`, rojo `#ff7d6e`. Fuente display `Bricolage Grotesque`, cuerpo `IBM Plex Sans`, datos `IBM Plex Mono`, con los fallbacks indicados en el prototipo.

## Mapeo de superficies

| URL actual | Alcance visual D1 |
| --- | --- |
| `/` | Dashboard enmarcado con encabezado, métricas y módulos que se alimentan exclusivamente de las consultas reales ya disponibles. Sin KPIs simulados. |
| `/login` | Composición compacta oscura del prototipo, conservando formulario, validación y autenticación actuales. |
| `/activos` | Filtros, tabla/detalle y controles con densidad y estados del prototipo; conservar CRUD/acciones y permisos actuales. |
| `/propuestas` | Lista y estados de revisión con badges compactos; mantener flujo OCR y revisión humana actual. |
| `/empleados`, `/ubicaciones`, `/categorias` | Catálogos con encabezados, filtros, formularios y tablas compartiendo tokens; conservar validaciones y CRUD actuales. |
| `/licencias`, `/garantias` | Tablas y badges de vencimiento/uso con datos reales y operaciones existentes. |
| `/documentos` | Estados y controles del proceso actual; no fabricar adjuntos ni estados. |
| `/reportes`, `/auditoria` | Listados/formato compacto respetando generación, filtros, exportaciones y permisos existentes. |
| `/usuarios` | Tabla y controles visuales; respetar gestión real de roles, permisos y sesión. |
| `/importacion` | Pasos visuales compactos inspirados en el prototipo, conservando el flujo CSV real, sus validaciones y confirmación. |

## Componentización prevista

1. Centralizar tokens globales y preferencias de tema en el shell compartido, manteniendo `/login` sin navegación autenticada.
2. Adaptar `Navbar`, `Topbar` y `Footer` al sistema visual sin reemplazar navegación, estado de sesión ni handlers existentes.
3. Aplicar patrones comunes de encabezado, botones, inputs, tablas, chips, tarjetas, mensajes, diálogos y responsive a páginas actuales. Reutilizar componentes solo donde reduzca duplicación sin cambiar eventos ni contratos.
4. Mantener interacciones de cada página conectadas a sus funciones actuales. No agregar paleta de comandos, notificaciones ficticias, shortcuts, datos agregados ni acciones nuevas por similitud con el HTML.

## Fases posteriores (no autorizadas en este turno)

- **D2 — Shell y fundamentos:** tokens, tema, tipografías verificadas, layout, sidebar, topbar y login.
- **D3 — Dashboard y catálogos:** aplicar estética a inicio, activos, empleados, ubicaciones, categorías y usuarios.
- **D4 — Procesos operativos:** propuestas/documentos, licencias/garantías, importación, auditoría y reportes.
- **D5 — Regresión y acabado:** corregir responsive/accesibilidad, ejecutar suites existentes y revisar visualmente los estados reales.

Cada fase respetará las URLs, servicios, eventos, validaciones, permisos y contratos. No se harán cambios de backend/API, push, merge o despliegue sin autorización expresa. Este documento no inicia D2.

## Limitaciones del prototipo

El HTML incluye registros, conteos, fechas, usuario actual, notificaciones, filtros guardados, algunos reportes y acciones simuladas. Se excluyen como fuente de datos y comportamiento. Si una tarjeta del dashboard no tiene endpoint/consulta actual, se conserva el contenido funcional actual o un estado vacío; se documentará al implementar. Las fuentes se cargarán solo si hay recursos disponibles localmente o ya configurados.
