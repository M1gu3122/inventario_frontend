# D1: Reportes y altura del selector

## Diagnóstico de las ocho aserciones

Las ocho repeticiones de `tests/e2e/fase1.spec.js` recorren el selector accesible como «Reporte» en 375, 768, 1024 y 1440 px, en los proyectos Playwright desktop y mobile. En cada caso el test enfoca el control y mide `getBoundingClientRect().height`; por tanto mide la caja CSS visible del `<select>`, no un hit target ampliado por separado.

El control es el selector de tipo de reporte de `/reportes`, renderizado por el filtro compartido. La prueba exige `>= 44 px`, valor que coincide con la recomendación de accesibilidad para objetivos táctiles. La prueba no mide el ancho/alto del área pulsable ni si esta excede la caja visible.

## Origen y decisión pendiente

El prototipo declara `--ctl: 34px` y aplica esa altura a sus controles compactos. Elevar directamente el selector a 44 px alteraría su altura visual y crearía una diferencia respecto a la especificación aprobada. El selector y la aserción de 44 px aparecen en cambios locales sin commit de Reportes y pruebas que ya estaban presentes antes de esta implementación de D1; no pertenecen al diff del shell D1. En las ocho ejecuciones, la diferencia observada es la altura del selector, no un fallo de navegación o de datos.

No se modifican el control de Reportes ni la prueba en D1. Para resolver la incompatibilidad hay que acordar un patrón que mantenga el control compacto y expanda su objetivo táctil, si el navegador y el componente lo permiten, o aprobar una excepción explícita al tamaño visual de 34 px. El test actual solo verifica el tamaño visual y no puede validar ese patrón de hit target por separado.

## Impacto en autenticación y permisos

El diff de D1 solo cambia presentación y estado visual del tema en `+layout.svelte`, `Navbar.svelte`, `Topbar.svelte`, `Catalogo.svelte` y `app.html`. No cambia `api_auth.js`, servicios, endpoints ni filtros de rol. La navegación continúa derivándose de `usuario.roles`. Las capturas usan respuestas de red controladas exclusivamente por el script temporal de Playwright, ya eliminado.
