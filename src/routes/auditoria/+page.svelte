<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import CargaTabla from '#lib/components/CargaTabla.svelte';
  import Dialogo from '#lib/components/Dialogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import { listarAuditoria, listarAcciones } from '#lib/services/api_auditoria.js';
  const sesion = getContext('sesion');
  const campos = [['entidad_tipo', 'Tipo de entidad', 'text'], ['entidad_id', 'UUID de entidad', 'text'], ['actor_id', 'UUID de actor', 'text'], ['desde', 'Desde (hora local)', 'datetime-local'], ['hasta', 'Hasta (hora local)', 'datetime-local']];
  let montada = false, inicializada = false, cargando = false, error = '', acciones = [], registros = [], filtros = { accion: '', entidad_tipo: '', entidad_id: '', actor_id: '', desde: '', hasta: '' }, aplicados = {}, offset = 0, total = 0, detalle = null;
  let disparadorDetalle, botonFiltro, bloqueJSON, avisoCopia = '';
  $: detalleJSON = detalle ? JSON.stringify(detalle, null, 2) : '';
  $: permitido = $sesion.usuario?.roles.some(r => ['admin', 'auditor'].includes(r));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && permitido && !inicializada) { inicializada = true; inicializar(); }
  onMount(() => { montada = true; });
  function describir(e) { return `${e.status === 403 ? '403: No tienes permiso para consultar auditoría. ' : ''}${e.message}`; }
  async function inicializar() { await cargar(); try { acciones = await listarAcciones(); } catch(e) { error = describir(e); } }
  async function cargar() {
    cargando = true; error = ''; detalle = null; registros = [];
    try { const pagina = await listarAuditoria({...aplicados, offset, limit: 20}); registros = pagina.items; total = pagina.total; }
    catch(e) { error = describir(e); } finally { cargando = false; }
  }
  function filtrar() { aplicados = {...filtros, desde: filtros.desde ? new Date(filtros.desde).toISOString() : '', hasta: filtros.hasta ? new Date(filtros.hasta).toISOString() : ''}; offset = 0; cargar(); }
  function abrirDetalle(evento, registro) {
    disparadorDetalle = evento.currentTarget;
    avisoCopia = '';
    detalle = registro;
  }

  async function copiarDetalle() {
    const registro = detalle;
    try {
      await navigator.clipboard.writeText(detalleJSON);
      if (detalle === registro) avisoCopia = 'JSON copiado al portapapeles.';
    } catch {
      if (detalle !== registro) return;
      bloqueJSON?.focus();
      const seleccion = window.getSelection();
      if (seleccion && bloqueJSON) {
        const rango = document.createRange();
        rango.selectNodeContents(bloqueJSON);
        seleccion.removeAllRanges();
        seleccion.addRange(rango);
      }
      avisoCopia = 'Copia el texto seleccionado con el menú del navegador o con Ctrl+C / ⌘C.';
    }
  }

  function fechaLegible(valor) { return valor ? new Date(valor).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : 'Sin fecha'; }
</script>
<svelte:head><title>Auditoría | Inventario TI</title></svelte:head>
<Catalogo>
<div class="auditoria">
  <Header titulo="Auditoría" subtitulo="Consulta de solo lectura. Las fechas del filtro se convierten a UTC." />
  {#if $sesion.estado === 'cargando'}<p class="carga" role="status">Recuperando sesión...</p>
  {:else if $sesion.estado === 'error'}<p role="alert" class="error">{$sesion.error}</p>
  {:else if $sesion.usuario && !permitido}<p role="alert" class="error">403: Auditoría requiere rol admin o auditor.</p>
  {:else if permitido}
    <form class="editor" on:submit|preventDefault={filtrar}>
      <h2>Filtros de consulta</h2>
      <fieldset disabled={cargando}>
        <div class="campos">
          <div><label for="accion">Acción</label><select id="accion" bind:value={filtros.accion}><option value="">Todas</option>{#each acciones as accion (accion)}<option value={accion}>{accion}</option>{/each}</select></div>
          {#each campos as [clave, etiqueta, tipo] (clave)}<div><label for={clave}>{etiqueta}</label><input id={clave} type={tipo} bind:value={filtros[clave]} pattern={clave.endsWith('_id') ? '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}' : undefined} /></div>{/each}
        </div>
        <button bind:this={botonFiltro}>Aplicar filtros</button>
      </fieldset>
    </form>

    {#if error}<p role="alert" class="error">{error}</p><button class="secundario" disabled={cargando} on:click={inicializar}>Reintentar consulta</button>{/if}
    {#if cargando}<CargaTabla mensaje="Cargando registros..." />
    {:else if !error && !registros.length}<p class="vacio">No hay registros para los filtros seleccionados.</p>
    {:else if !error}
      <section class="listado" aria-labelledby="titulo-registros">
        <div class="cabecera-listado">
          <h2 id="titulo-registros">Eventos registrados</h2>
          <span class="total">{total} {total === 1 ? 'registro' : 'registros'}</span>
        </div>
        <TablaCatalogo etiqueta="Registros de auditoría" ayudaId="ayuda-tabla-auditoria">
          <thead><tr><th scope="col">Fecha</th><th scope="col">Actor</th><th scope="col">Acción</th><th scope="col">Entidad</th><th scope="col">Detalle</th></tr></thead>
          <tbody>
            {#each registros as registro (registro.id)}
              <tr class:seleccionado={detalle?.id === registro.id}>
                <td><span class="fecha-evento">{fechaLegible(registro.creado_en)}</span><code class="identificador">{registro.creado_en}</code></td>
                <td><span>{registro.actor_correo || 'Sin correo'}</span>{#if registro.actor_id}<code class="identificador">{registro.actor_id}</code>{/if}</td>
                <td><span class="accion-badge">{registro.accion}</span></td>
                <td><strong>{registro.entidad_tipo}</strong><code class="identificador">{registro.entidad_id}</code></td>
                <td><button class="secundario" aria-haspopup="dialog" on:click={(evento) => abrirDetalle(evento, registro)} aria-label={`Ver detalle del registro ${registro.id}`}>Ver detalle</button></td>
              </tr>
            {/each}
          </tbody>
        </TablaCatalogo>
        <div class="paginacion">
          <span>{offset + 1}-{Math.min(offset + 20, total)} de {total}</span>
          <div class="acciones">
            <button class="secundario" disabled={offset === 0} on:click={() => {offset -= 20; cargar();}}>Anterior</button>
            <button class="secundario" disabled={offset + 20 >= total} on:click={() => {offset += 20; cargar();}}>Siguiente</button>
          </div>
        </div>
      </section>
    {/if}

    <Dialogo
      abierto={Boolean(detalle)}
      titulo="Detalle de auditoría"
      descripcion="Registro de solo lectura."
      variante="lateral"
      cerrar={() => detalle = null}
      devolverFoco={() => disparadorDetalle?.isConnected ? disparadorDetalle : botonFiltro}
    >
      {#if detalle}
        <dl class="metadatos">
          <div><dt>Fecha</dt><dd>{fechaLegible(detalle.creado_en)}</dd></div>
          <div><dt>Actor</dt><dd>{detalle.actor_correo || 'Sin correo'}</dd></div>
          <div><dt>Acción</dt><dd>{detalle.accion}</dd></div>
          <div><dt>Entidad</dt><dd>{detalle.entidad_tipo}</dd></div>
          <div><dt>Registro</dt><dd><code>{detalle.id}</code></dd></div>
        </dl>
        <section class="detalle-json" aria-labelledby="titulo-json">
          <div class="cabecera-listado">
            <h3 id="titulo-json">JSON del evento</h3>
            <button type="button" class="secundario" on:click={copiarDetalle}>Copiar JSON</button>
          </div>
          {#if avisoCopia}<p class="ayuda" role="status">{avisoCopia}</p>{/if}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex (El JSON desplazable se debe poder enfocar y seleccionar.) -->
          <pre bind:this={bloqueJSON} tabindex="0" aria-labelledby="titulo-json">{detalleJSON}</pre>
        </section>
      {/if}
    </Dialogo>
  {/if}
</div>
</Catalogo>
<style>
  .auditoria { min-width: 0; }
  :global(html[data-theme='dark']) .auditoria :is(input, select) { color-scheme: dark; }
  .auditoria .editor { margin: 0 0 14px; }
  .auditoria .editor h2 { margin-bottom: 11px; font-size: 16px; }
  fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
  .auditoria .campos { grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr)); gap: 10px; margin-bottom: 10px; }
  .auditoria .listado { padding: 0; --ancho-minimo-tabla: 43rem; }
  .cabecera-listado {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
  }
  .listado .cabecera-listado, .paginacion { padding: 10px 12px; }
  .listado :global(.tabla) { border-inline: 0; border-radius: 0; }
  .listado :global(.ayuda-tabla) { padding-inline: 12px; }
  .auditoria .paginacion { margin: 0; color: var(--muted); }
  h2, h3 { margin: 0; color: var(--ink); font: 600 15px/1.2 var(--display); }
  .total, .identificador { color: var(--muted); font: 400 11px/1.4 var(--mono); }
  .fecha-evento { display: block; color: var(--ink); }
  .identificador { display: block; margin-top: 2px; padding: 0; background: transparent; overflow-wrap: anywhere; }
  .accion-badge {
    display: inline-block;
    padding: 2px 6px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    background: var(--raised);
    color: var(--ink);
    font: 400 11px/1.4 var(--mono);
    overflow-wrap: anywhere;
  }
  tr.seleccionado { background: var(--raised); }
  .metadatos { display: grid; gap: 0; margin: 0 0 16px; }
  .metadatos div { display: grid; grid-template-columns: minmax(4rem, 23%) minmax(0, 1fr); gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
  dt { color: var(--muted); }
  dd { margin: 0; overflow-wrap: anywhere; }
  dd code { padding: 0; color: var(--ink); background: transparent; font: 400 12px var(--mono); }
  .detalle-json .ayuda { margin: 8px 0 0; }
  pre {
    margin: 10px 0 0;
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--bg);
    color: var(--ink);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font: 400 12px/1.5 var(--mono);
    user-select: text;
  }
  @media (pointer: coarse) {
    .auditoria :is(input, select, button) { min-height: 44px; }
  }
</style>
