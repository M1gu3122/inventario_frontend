# D7 · Auditoría integral del rediseño

Base local `66dc731`. La referencia es el `index.html` original con SHA-256 `4030bcac69110cacc9ca6f46a45f5924263f308419e2def04855d00f1ea5ef80`. La matriz compara las 14 rutas reales en modo oscuro y claro, a 1440, 1024, 768 y 375 px. Son 112 composiciones de la aplicación y 112 del prototipo. El listado `matriz.json` registra por captura el título, el tema, el ancho del documento, errores de ejecución y alertas visibles. La matriz final aprobó esas comprobaciones en las 112 combinaciones.

## Comparación con el prototipo

| Rutas | Resultado de la comparación |
| --- | --- |
| Acceso y Panel | El acceso vuelve a la tarjeta centrada del prototipo, con correo y contraseña reales. El Panel usa los indicadores y accesos que devuelve la API y conserva la composición aprobada en D2. |
| Activos | Se mantienen navegación, filtros y densidad. El registro completo sigue en página y el historial se abre en el drawer. |
| Categorías, Ubicaciones, Empleados y Usuarios | Tablas y controles compactos. Ubicaciones conserva el flujo Sede → Área → Ubicación y los editores conservan sus validaciones y permisos. |
| Documentos y Propuestas | Mantienen las tablas compactas y las acciones disponibles. La revisión OCR ocupa espacio suficiente para revisar confianza, campos críticos y decisiones. |
| Licencias y Garantías | Usan rutas independientes y datos del servicio. El prototipo agrupa ambos módulos en pestañas. |
| Importación | Conserva los tres pasos del flujo real, con mapeo, validación y confirmación. |
| Reportes y Auditoría | Conservan filtros y paginación. Reportes usa los formatos legibles de D6 y Auditoría abre un drawer de solo lectura. |
| Navegación | Sidebar con el indicador lima aprobado en escritorio. Menú modal a 768 y 375 px, con la paleta limitada a los módulos que permite el rol. |

Los datos en las capturas de la aplicación son respuestas controladas. El prototipo de referencia conserva sus propios datos de demostración. Los gráficos y los módulos exclusivos del prototipo se documentan en las fases anteriores. El diff de D7 se limita a la interfaz, pruebas y documentación.

## Hallazgos y correcciones

- **Alta · Acceso.** El formulario seguía con la paleta anterior y el texto del tema oscuro quedaba sobre blanco. Se aplicó la tarjeta compacta del prototipo, con tokens compartidos y controles táctiles de 44 px. La prueba sigue ejercitando el inicio de sesión y la restauración de la sesión.
- **Alta · Contraste.** Se separaron el texto de acento y el contorno de foco del lima usado en superficies. Las muestras de etiqueta miden 5,68:1 en fondo oscuro elevado y 5,01:1 en claro elevado. El acento de texto claro mide 7,24:1 sobre el fondo de página. Los estados en claro también recibieron tonos más oscuros.
- **Media · Semántica y consistencia.** Se eliminó el encabezado anidado del Panel y el pie de página adoptó los tokens compartidos.
- **Media · Pruebas desactualizadas.** Los seis fallos del Panel reproducidos en D6 correspondían al estado accesible de carga y al antiguo bloque «Detalles de sesión». Se corrigieron los localizadores para verificar carga, error, reintento, vacío, acceso por rol y cuenta en la barra superior. Los casos reales ahora esperan el encabezado del Panel y el segundo navegador de Fase 1 recibe el mismo origen base. Los casos de catálogos abren el menú en móvil y la prueba de carga del Panel se independizó de la descarga de fuentes. Las capturas de fases anteriores salen a la carpeta temporal de Playwright para que una ejecución de pruebas no reescriba archivos versionados.
- **Informativa · Detector.** Impeccable señaló dos reglas antiguas de bordes laterales en Propuestas. Las declaraciones de tema posteriores redefinen el borde completo de esos avisos. El indicador lateral del módulo activo sigue la decisión aprobada del prototipo.

Evaluación de Impeccable para el alcance comprobado, 16/20. Accesibilidad 3/4, rendimiento 3/4, temas 3/4, responsive 3/4 e integridad de implementación 4/4. Se revisaron estados, teclado, foco y contraste de muestras. Quedan pendientes una auditoría completa con lectores de pantalla, pruebas en dispositivos físicos y un perfil de rendimiento en red real.

## Verificación

- Línea base integral en D6. 156 aprobadas, 14 fallidas y 2 omitidas. Seis eran los casos del Panel. Ocho exigían credenciales en el proceso de pruebas. Las dos omitidas correspondían al flujo real de Fase 1.
- Análisis de Svelte y compilación aprobados. 40 pruebas unitarias.
- Suite Playwright final en Chromium de escritorio y móvil. 172 aprobadas, sin fallos ni omisiones, con PostgreSQL desechable, migraciones y seed de demostración. Las escrituras de los casos de catálogos, usuarios, importación y licencias se ejecutaron solo en ese entorno. En una corrida anterior, 170 casos habían pasado y dos navegaciones agotaron el tiempo en el evento de carga. La corrida final resolvió los dominios de Google Fonts como no disponibles para aislar la suite funcional de esa descarga. La matriz visual usa la carga habitual del navegador.
- API demo existente. Se validaron inicio, renovación y cierre de sesión con cuatro roles y 26 comprobaciones de ruta. Reportes y Auditoría devuelven 403 en la interfaz para técnico y la aplicación no consulta esos endpoints. El backend exige un origen autorizado para renovar o cerrar sesión. El origen alternativo de prueba devolvía 403, y el mismo flujo pasó en el puerto permitido.
- Exportación. Se confirmó CSV protegido frente a fórmulas, coincidencia entre consulta y vista previa e impresión A4 horizontal. La extracción del PDF confirmó los 101 seriales y UUID completos, encabezados repetidos y 7 páginas para la muestra.

La evidencia local está en `test-results/d7-matriz/` (ocho comparaciones y la matriz), `test-results/d7-estable/` (Playwright) y `test-results/d7-detector.json`.
