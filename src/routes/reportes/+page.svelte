<script>
  import { getContext, onDestroy, onMount, tick } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import CargaTabla from '#lib/components/CargaTabla.svelte';
  import Dialogo from '#lib/components/Dialogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import { columnasReporte, esUuid, identificadoresReporte, valorReporte } from '#lib/presentacionReportes.js';
  import { obtenerReporte, obtenerNotificaciones, obtenerReporteCompleto } from '#lib/services/api_auditoria.js';
  const sesion = getContext('sesion');
  const reportes = [['inventario', 'Inventario'], ['responsables', 'Responsables'], ['historial', 'Historial de activo'], ['licencias', 'Licencias'], ['garantias', 'Garantías'], ['mantenimientos', 'Mantenimientos'], ['propuestas', 'Propuestas'], ['notificaciones', 'Notificaciones']];
  const camposPorTipo = {
    inventario: [['categoria_id', 'UUID de categoría', 'text'], ['ubicacion_id', 'UUID de ubicación', 'text'], ['estado', 'Estado', 'text'], ['incluir_baja', 'Incluir activos de baja', 'checkbox']],
    responsables: [['solo_asignados', 'Solo responsables con asignaciones', 'checkbox']],
    historial: [], licencias: [['solo_vigentes', 'Solo vigentes', 'checkbox'], ['por_vencer', 'Por vencer (30 días)', 'checkbox']],
    mantenimientos: [['tipo', 'Tipo (preventivo / correctivo)', 'text'], ['estado', 'Estado (abierto / cerrado)', 'text'], ['activo_id', 'UUID de activo', 'text']],
    garantias: [['por_vencer', 'Vencen en 30 días', 'checkbox']], propuestas: [['estado', 'Estado', 'text']], notificaciones: []
  };
  let montada = false, inicializada = false, tipo = 'inventario', filtros = {}, activoId = '', aplicado = null, registros = [], columnas = [], offset = 0, total = 0, cargando = false, exportando = false, mensajeExportacion = '', error = '', consultado = false, datosImpresion = null, columnasImpresion = [];
  let vistaPrevia = null;
  let botonVistaPrevia, errorExportacion = '';
  $: nombreReporte = reportes.find(([clave]) => clave === aplicado?.tipo)?.[1] ?? '';
  $: registrosTabla = datosImpresion ?? registros;
  $: columnasTabla = datosImpresion ? columnasImpresion : columnas;
  $: permitido = $sesion.usuario?.roles.some(r => ['admin', 'auditor'].includes(r));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && permitido && !inicializada) { inicializada = true; iniciar(); }
  onMount(() => { montada = true; });
  onDestroy(() => {
    if (!montada) return;
    montada = false;
    window.removeEventListener('afterprint', limpiarImpresion);
  });
  function iniciar() { const buscado = new URLSearchParams(window.location.search).get('tipo'); if (reportes.some(([clave]) => clave === buscado)) tipo = buscado; cambiar(); if (tipo !== 'historial') consultar(); }
  function cambiar() { filtros = tipo === 'responsables' ? {solo_asignados: true} : {}; registros = []; columnas = []; error = ''; mensajeExportacion = ''; errorExportacion = ''; consultado = false; aplicado = null; offset = 0; }
  async function consultar() { offset = 0; aplicado = {tipo, filtros: {...filtros}, activoId: activoId.trim()}; await cargar(); }
  async function cargar() {
    cargando = true; error = ''; errorExportacion = ''; mensajeExportacion = ''; registros = []; columnas = []; consultado = true;
    try {
      const resultado = aplicado.tipo === 'notificaciones' ? await obtenerNotificaciones() : await obtenerReporte(aplicado.tipo, {...aplicado.filtros, offset, limit: 20}, aplicado.activoId);
      registros = Array.isArray(resultado) ? resultado : resultado.items; total = Array.isArray(resultado) ? resultado.length : resultado.total;
      columnas = [...new Set(registros.flatMap(registro => Object.keys(registro)))];
    } catch(e) { error = `${e.status === 403 ? '403: Reportes requiere rol admin o auditor. ' : ''}${e.message}`; } finally { cargando = false; }
  }
  async function obtenerTodosLosRegistros() {
    if (!aplicado || aplicado.tipo === 'historial' && !aplicado.activoId) throw new Error('Consulta el reporte con sus filtros antes de exportar.');
    return obtenerReporteCompleto(aplicado.tipo, aplicado.filtros, aplicado.activoId);
  }
  function columnasDe(items) { return [...new Set(items.flatMap(registro => Object.keys(registro)))]; }
  function valorCSV(valor) {
    let texto = valor === null || valor === undefined ? '' : typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
    const esNumero = typeof valor === 'string' && /^-?\d+(?:\.\d+)?$/.test(texto);
    if (typeof valor === 'string' && !esNumero && /^[\t\r ]*[=+\-@]/.test(texto)) texto = `'${texto}`;
    return `"${texto.replaceAll('"', '""')}"`;
  }
  async function exportarCSV() {
    if (exportando) return;
    exportando = true; errorExportacion = ''; mensajeExportacion = '';
    try {
      const filas = await obtenerTodosLosRegistros();
      if (!montada) return;
      if (!filas.length) throw new Error('No hay resultados para exportar.');
      const encabezados = columnasDe(filas);
      const contenido = [encabezados.map(valorCSV).join(','), ...filas.map(fila => encabezados.map(columna => valorCSV(fila[columna])).join(','))].join('\r\n');
      const archivo = URL.createObjectURL(new Blob([`\uFEFF${contenido}`], { type: 'text/csv;charset=utf-8' }));
      const enlace = document.createElement('a');
      enlace.href = archivo; enlace.download = `reporte-${aplicado.tipo}.csv`; enlace.click();
      setTimeout(() => URL.revokeObjectURL(archivo), 1000);
      mensajeExportacion = `CSV exportado: ${filas.length} resultados.`;
    } catch (e) { errorExportacion = e.message; }
    finally { exportando = false; }
  }
  function limpiarImpresion() {
    datosImpresion = null;
    columnasImpresion = [];
  }

  async function prepararImpresion(abrirVistaPrevia = false) {
    if (exportando || datosImpresion) return;
    exportando = true;
    errorExportacion = '';
    mensajeExportacion = '';
    try {
      const filas = vistaPrevia?.filas ?? await obtenerTodosLosRegistros();
      if (!montada) return;
      if (!filas.length) throw new Error('No hay resultados para preparar el PDF.');
      const encabezados = vistaPrevia?.columnas ?? columnasDe(filas);

      if (abrirVistaPrevia) {
        vistaPrevia = { filas, columnas: encabezados };
        return;
      }

      vistaPrevia = null;
      datosImpresion = filas;
      columnasImpresion = encabezados;
      await tick();
      if (!montada) return;
      window.addEventListener('afterprint', limpiarImpresion, { once: true });
      window.print();
      mensajeExportacion = 'El reporte está listo para imprimir o guardar como PDF.';
    } catch (e) {
      window.removeEventListener('afterprint', limpiarImpresion);
      limpiarImpresion();
      errorExportacion = e.message;
    } finally {
      exportando = false;
    }
  }
</script>
<svelte:head><title>Reportes | Inventario TI</title></svelte:head>
<Catalogo>
<div class="reportes">
  <div class="no-imprimir">
    <Header titulo="Reportes" subtitulo="Consultas de solo lectura según los permisos de tu rol." />
  </div>
  {#if $sesion.estado === 'cargando'}<p class="carga" role="status">Recuperando sesión...</p>
  {:else if $sesion.estado === 'error'}<p role="alert" class="error">{$sesion.error}</p>
  {:else if $sesion.usuario && !permitido}<p class="error" role="alert">403: Reportes requiere rol admin o auditor.</p>
  {:else if permitido}
    <form class="editor no-imprimir" on:submit|preventDefault={consultar}>
      <h2>Parámetros de consulta</h2>
      <fieldset disabled={cargando || exportando}>
        <div class="campos">
          <div>
            <label for="reporte">Reporte</label>
            <div class="selector-reporte">
              <select id="reporte" bind:value={tipo} on:change={cambiar}>
                {#each reportes as [clave, etiqueta] (clave)}<option value={clave}>{etiqueta}</option>{/each}
              </select>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
            </div>
          </div>
          {#if tipo === 'historial'}<div><label for="activo">UUID del activo</label><input id="activo" bind:value={activoId} required pattern={'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'} /></div>{/if}
          {#each camposPorTipo[tipo] as [clave, etiqueta, formato] (clave)}<div>{#if formato === 'checkbox'}<label class="casilla"><input type="checkbox" bind:checked={filtros[clave]} />{etiqueta}</label>{:else}<label for={clave}>{etiqueta}</label><input id={clave} bind:value={filtros[clave]} pattern={clave.endsWith('_id') ? '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}' : undefined} />{/if}</div>{/each}
        </div>
        <button>Consultar reporte</button>
      </fieldset>
    </form>

    {#if error}<p role="alert" class="error">{error}</p><button class="secundario no-imprimir" on:click={cargar} disabled={cargando}>Reintentar reporte</button>{/if}
    {#if cargando}<CargaTabla mensaje="Cargando reporte..." />
    {:else if tipo === 'historial' && !consultado}
      <p class="vacio">Ingresa el UUID del activo para consultar su historial.</p>
    {:else if consultado && !error && !registros.length}<p class="vacio">No hay resultados para esta consulta.</p>
    {:else if !error && registros.length}
      <section class="listado resultados-reporte" aria-label="Resultados del reporte">
        <div class="acciones-exportacion no-imprimir">
          <div>
            <h2>{nombreReporte}</h2>
            <p role="status">{total} {total === 1 ? 'resultado' : 'resultados'} · CSV y PDF incluyen todos los resultados del filtro.</p>
          </div>
          <div class="acciones">
            <button class="secundario" disabled={exportando} on:click={exportarCSV}>{exportando ? 'Preparando…' : 'Exportar CSV'}</button>
            <button class="secundario" aria-haspopup="dialog" title="Revisar el reporte completo" bind:this={botonVistaPrevia} disabled={exportando || Boolean(datosImpresion)} on:click={() => prepararImpresion(true)}>Vista previa</button>
            <button class="secundario" title="Abre el diálogo de impresión del navegador" disabled={exportando || Boolean(datosImpresion)} on:click={() => prepararImpresion()}>Imprimir / guardar PDF</button>
          </div>
        </div>
        {#if errorExportacion}<p role="alert" class="error no-imprimir">{errorExportacion}</p>{/if}
        {#if mensajeExportacion}<p role="status" class="exito no-imprimir">{mensajeExportacion}</p>{/if}
        <div class="encabezado-impresion">
          <h1>{nombreReporte}</h1>
          <p>Inventario TI</p>
        </div>
        {@render tablaResultados(registrosTabla, columnasTabla, 'ayuda-tabla-reportes')}
        {#if aplicado?.tipo !== 'notificaciones'}
          <div class="paginacion no-imprimir">
            <span>{offset + 1}-{Math.min(offset + 20, total)} de {total}</span>
            <div class="acciones">
              <button class="secundario" disabled={offset === 0 || exportando} on:click={() => {offset -= 20; cargar();}}>Anterior</button>
              <button class="secundario" disabled={offset + 20 >= total || exportando} on:click={() => {offset += 20; cargar();}}>Siguiente</button>
            </div>
          </div>
        {/if}
      </section>
      <p class="pie-reporte no-imprimir">Para obtener el PDF, selecciona «Guardar como PDF» en el diálogo de impresión.</p>
    {/if}

    <Dialogo
      abierto={Boolean(vistaPrevia)}
      titulo="Vista previa de impresión"
      descripcion="Reporte completo en formato A4 horizontal. La paginación se aplica al imprimir."
      amplio
      cerrar={() => vistaPrevia = null}
      devolverFoco={() => botonVistaPrevia}
    >
      {#if vistaPrevia}
        <div class="acciones vista-acciones">
          <button type="button" on:click={() => prepararImpresion()}>Imprimir desde la vista previa</button>
        </div>
        <div class="hoja-previa">
          <h3>{nombreReporte}</h3>
          <p>Inventario TI · {vistaPrevia.filas.length} resultados</p>
          {@render tablaResultados(vistaPrevia.filas, vistaPrevia.columnas, 'ayuda-vista-previa')}
        </div>
      {/if}
    </Dialogo>
  {/if}
</div>
</Catalogo>

{#snippet tablaResultados(filas, encabezados, ayudaId)}
  {@const columnasVisibles = columnasReporte(encabezados)}
  <TablaCatalogo etiqueta="Resultados del reporte" {ayudaId}>
    <thead>
      <tr>
        {#each columnasVisibles as columna (columna.campo)}
          <th scope="col" class:numero={columna.numero} style:width={columna.ancho + '%'}>{columna.titulo}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each filas as registro, indice (indice)}
        <tr>
          {#each columnasVisibles as columna (columna.campo)}
            <td class:numero={columna.numero}>
              {#if columna.ids}
                {#each identificadoresReporte(columna.ids, registro) as identificador}
                  <div class="referencia">
                    {#if columna.ids.length > 1}<span class="tipo-id">{identificador.titulo}</span>{/if}
                    <span class="identificador" class:uuid={esUuid(identificador.valor)}>{identificador.valor}</span>
                  </div>
                {:else}
                  —
                {/each}
              {:else}
                {valorReporte(columna.campo, registro[columna.campo])}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </TablaCatalogo>
{/snippet}

<style>
  .reportes { min-width: 0; }
  .reportes .editor { margin: 0 0 14px; }
  .reportes .editor h2 { margin-bottom: 11px; font-size: 16px; }
  .reportes .campos { grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); align-items: end; gap: 10px; margin-bottom: 10px; }
  fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
  :global(html[data-theme='dark']) .reportes :is(input, select) { color-scheme: dark; }
  .selector-reporte { position: relative; height: 34px; }
  .selector-reporte::before {
    content: '';
    position: absolute;
    inset: 0;
    border: 1px solid var(--line-2);
    border-radius: 4px;
    background: var(--bg);
    pointer-events: none;
  }
  .selector-reporte select {
    position: absolute;
    inset: -5px 0;
    min-height: 44px;
    padding-right: 30px;
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    cursor: pointer;
  }
  .selector-reporte option { color: var(--ink); background: var(--panel); }
  .selector-reporte:has(select:hover:not(:disabled))::before { border-color: var(--muted); }
  .selector-reporte:has(select:focus-visible)::before { outline: 2px solid var(--focus); outline-offset: 2px; }
  .selector-reporte select:focus-visible { outline: 0; }
  .selector-reporte svg {
    position: absolute;
    inset: 50% 9px auto auto;
    width: 14px;
    height: 14px;
    transform: translateY(-50%);
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    pointer-events: none;
  }
  @media (forced-colors: active) {
    .selector-reporte::before { border-color: ButtonText; }
    .selector-reporte:has(select:focus-visible)::before { outline-color: Highlight; }
  }
  .resultados-reporte, .hoja-previa { --ancho-minimo-tabla: 56rem; }
  :is(.resultados-reporte, .hoja-previa) :global(table) { table-layout: fixed; }
  :is(.resultados-reporte, .hoja-previa) :global(th),
  :is(.resultados-reporte, .hoja-previa) :global(td) {
    white-space: normal;
    vertical-align: top;
    overflow-wrap: anywhere;
  }
  th.numero, td.numero { text-align: right; font-variant-numeric: tabular-nums; }
  .referencia + .referencia { margin-top: 4px; }
  .tipo-id { display: block; font-size: .9em; }
  .identificador { font: 400 9.5px/1.35 var(--mono); }
  .uuid { white-space: nowrap; }
  .reportes label.casilla { display: flex; align-items: center; gap: 8px; min-height: 44px; margin: 0; cursor: pointer; }
  .casilla input { width: 18px; height: 18px; min-height: 18px; flex: 0 0 18px; accent-color: var(--accent); }
  .acciones-exportacion {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 16px;
  }
  .acciones-exportacion h2, .hoja-previa h3 { margin: 0; font: 600 16px/1.2 var(--display); }
  .acciones-exportacion p, .pie-reporte { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
  .reportes .resultados-reporte { padding: 0; }
  .acciones-exportacion, .paginacion { padding: 10px 12px; }
  .resultados-reporte > :is(.exito, .error) { margin: 0 12px 10px; }
  .resultados-reporte :global(.tabla) { border-inline: 0; border-radius: 0; }
  .resultados-reporte :global(.ayuda-tabla) { padding-inline: 12px; }
  .reportes .paginacion { margin: 0; color: var(--muted); }
  .pie-reporte { margin-top: 9px; }
  .encabezado-impresion { display: none; }
  .vista-acciones { justify-content: flex-end; margin-bottom: 10px; }
  .hoja-previa {
    padding: 12px;
    background: #fff;
    color: #1a1c1e;
    border-radius: 4px;
    --panel: #fff;
    --muted: #353a40;
    --dim: #4c5157;
    --line: #d8dce0;
    --raised: #f0f2f4;
  }
  .hoja-previa :global(table) { font-size: 11px; line-height: 1.4; }
  .hoja-previa :global(th), .hoja-previa :global(td) { padding: 6px 5px; }
  .hoja-previa p { margin: 4px 0 10px; font-size: 12px; }
  @media (pointer: coarse) {
    .reportes :is(input:not([type='checkbox']), select, button) { min-height: 44px; }
  }
  @media print {
    @page { size: A4 landscape; margin: 12mm; }
    :global(.barra-lateral), :global(.barra-superior), :global(header), :global(footer), .no-imprimir, form,
    .reportes :global(.ayuda-tabla) { display: none !important; }
    :global(.aplicacion) { display: block !important; min-height: 0 !important; background: #fff !important; }
    :global(.cuerpo) { display: block !important; }
    :global(.cuerpo main), :global(main) { width: 100% !important; max-width: none !important; min-height: 0 !important; padding: 0 !important; margin: 0 !important; }
    .resultados-reporte { border: 0 !important; padding: 0 !important; color: #111; background: #fff; }
    .encabezado-impresion { display: block; margin-bottom: 5mm; }
    .encabezado-impresion h1 { margin: 0; font-size: 18pt; }
    .encabezado-impresion p { margin: 1mm 0 0; font-size: 10pt; }
    .reportes :global(.tabla) { background: #fff; }
    .reportes :global(.tabla) { overflow: visible !important; border: 0 !important; border-radius: 0; }
    .reportes :global(table) { width: 100%; min-width: 0; table-layout: fixed; font-size: 9pt; line-height: 1.3; }
    .reportes :global(thead) { display: table-header-group; }
    .reportes :global(tr) { break-inside: avoid; }
    .reportes :global(th), .reportes :global(td) { padding: 4pt 4.5pt; }
    .reportes :global(th) { background: #f0f2f4; color: #111; overflow-wrap: anywhere; }
    .reportes :global(td) { background: #fff; color: #222; border-color: #ccc; }
    .identificador { font-size: 7.5pt; }
    th { print-color-adjust: exact; }
  }
</style>
