# Frontend de Inventario TI

Aplicación SvelteKit para consultar y gestionar el inventario de equipos de TI. Usa la API existente para autenticación, permisos, consultas y operaciones de inventario.

## Requisitos e instalación

- Node.js 24 y npm. El Dockerfile usa Node.js 24.
- Acceso a la API de Inventario TI. Para desarrollo local, el frontend espera la API en `http://localhost:8000`.
- Chromium para las pruebas de navegador con Playwright.

Desde la raíz del repositorio, ejecuta `npm ci` y luego `npm run dev`. Abre [el acceso local](http://localhost:5173/login).

## Configuración de la API

Puedes usar `.env.example` como referencia para la configuración local. Para el proxy de desarrollo, exporta `API_PROXY_TARGET` en el entorno del proceso que inicia Vite.

| Variable | Uso |
| --- | --- |
| `VITE_API_ORIGIN` | Origen público de la API que el navegador usará. Se fija al compilar y por defecto es `http://localhost:8000`. |
| `API_PROXY_TARGET` | Destino del proxy de Vite para solicitudes a `/api` que llegan al servidor de desarrollo. Por defecto es `http://localhost:8000`. |
| `E2E_BASE_URL` | Origen del frontend para Playwright. Al definirlo, Playwright usa un servidor ya iniciado. |
| `E2E_EMAIL`, `E2E_PASSWORD` | Credenciales de prueba para los casos que consultan una API de demostración. Se configuran solo en el entorno de pruebas. |
| `E2E_REAL_API` | Con el valor `1`, habilita los casos de integración real de Fase 1 que requieren una cuenta demo. |

Las variables con prefijo `VITE_` son públicas. El backend debe permitir el origen del frontend para la autenticación y la renovación de sesión. Si quieres usar el proxy de desarrollo, configura `VITE_API_ORIGIN` con el origen del servidor Vite. En el build Node, usa el origen de la API o un proxy inverso configurado para ese entorno.

## Arquitectura y módulos

- `src/routes/` contiene las 14 rutas SvelteKit, el layout y la navegación por rol.
- `src/lib/components/` reúne la barra lateral y superior, la paleta de navegación, las tablas, los diálogos y los avisos compartidos.
- `src/lib/services/` centraliza las llamadas HTTP. La renovación de sesión usa la cookie que gestiona el backend.
- `tests/` contiene pruebas unitarias y de navegador. Los fixtures se cargan desde las pruebas.
- `docs/` conserva las decisiones, las comprobaciones y las limitaciones de D0 a D7.

La aplicación incluye el acceso y el Panel, Activos y su ciclo de vida, Categorías, Ubicaciones, Empleados, Usuarios y roles, Documentos y Propuestas OCR, Licencias, Garantías, Importación CSV, Reportes y Auditoría. Reportes permite exportar los resultados filtrados a CSV o imprimirlos en A4 horizontal. Las acciones visibles dependen del rol y de los datos de la API.

El tema oscuro se aplica por defecto. La barra superior permite cambiar al tema claro y el navegador conserva la preferencia. La barra lateral se contrae en escritorio y funciona como menú modal en pantallas de hasta 960 px.

## Comandos y pruebas

| Comando | Uso |
| --- | --- |
| `npm run dev` | Inicia Vite para desarrollo local. |
| `npm run check` | Comprueba los diagnósticos de Svelte. |
| `npm run build` | Construye la aplicación con el adaptador Node. |
| `node build` | Ejecuta el build de Node. |
| `npm test` | Ejecuta las pruebas unitarias con Vitest. |
| `npx playwright install chromium` | Instala Chromium para ejecutar las pruebas de navegador. |
| `npm run test:e2e` | Ejecuta la suite Playwright en escritorio y móvil. |

Para ejecutar una selección controlada sin backend real, usa `npm run test:e2e -- layout.spec.js fase1.spec.js reportes-exportacion.spec.js`. La suite completa incluye casos reales de sesión y catálogos. Usa una base de pruebas desechable cuando ejecutes los casos que escriben datos.

Esta rama pasó el análisis de Svelte, la compilación, 40 pruebas unitarias y 160 E2E controladas en escritorio y móvil. D7 aprobó 172 E2E, incluidas las comprobaciones contra una instancia demo aislada. El [informe D7](docs/redisenio-d7-auditoria-integral.md) documenta el entorno, las comprobaciones por rol y la comparación visual en ambos temas.

## Limitaciones conocidas

- La revisión responsive se hizo en Chromium con tamaños de ventana y emulación móvil. Quedan pendientes las pruebas en dispositivos físicos, la revisión completa con lectores de pantalla y el perfil de rendimiento en red real.
- La paleta busca módulos del menú según permisos. Las vistas de reportes y documentos muestran los datos y enlaces que entrega la API.
- Las notas D1–D5 conservan referencias a capturas históricas locales. Playwright genera nuevas evidencias en `test-results/`, una carpeta ignorada por Git.
