<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import { listarGarantias, obtenerGarantia, guardarGarantia } from '#lib/services/api_garantias.js';
  import { listarActivos } from '#lib/services/api_activos.js';
  import { listarDocumentos } from '#lib/services/api_documentos.js';

  const sesion = getContext('sesion');
  const vacia = () => ({ activo_id: '', proveedor: '', vigencia_inicio: '', vigencia_fin: '', condiciones: '', documento_id: '' });
  function fechaLocal(fecha) {
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  }
  let montada = false;
  let inicializada = false;
  let offset = 0;
  let total = 0;
  let garantias = [];
  let activos = [];
  let documentos = [];
  let totalActivos = 0;
  let offsetActivos = 0;
  let datos = vacia();
  let idEdicion = '';
  let editando = false;
  let soloPorVencer = false;
  let cargando = false;
  let ocupada = false;
  let error = '';
  let errorActivos = '';
  let mensaje = '';

  $: gestionar = Boolean($sesion.usuario?.roles.includes('encargado'));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && !inicializada) { inicializada = true; iniciar(); }
  onMount(() => { montada = true; });

  async function iniciar() {
    await cargar();
    if (gestionar) await cargarActivos();
  }

  async function cargarActivos() {
    errorActivos = '';
    try {
      const pagina = await listarActivos({ offset: offsetActivos, limit: 100 });
      activos = pagina.items; totalActivos = pagina.total;
    } catch (e) { errorActivos = e.message; }
    try {
      const paginaDocumentos = await listarDocumentos({ tipo: 'certificado_garantia', offset: 0, limit: 100 });
      documentos = paginaDocumentos.items;
    } catch { documentos = []; }
  }

  async function cargar() {
    cargando = true; error = '';
    try {
      const limite = new Date();
      limite.setDate(limite.getDate() + 30);
      const pagina = await listarGarantias({ offset, limit: 20, ...(soloPorVencer ? { vigencia_desde: fechaLocal(new Date()), vigencia_hasta: fechaLocal(limite) } : {}) });
      garantias = pagina.items; total = pagina.total;
    } catch (e) { error = e.message; garantias = []; }
    finally { cargando = false; }
  }

  async function editar(item) {
    ocupada = true; error = ''; mensaje = '';
    try {
      const actual = await obtenerGarantia(item.id);
      datos = { activo_id: actual.activo_id, proveedor: actual.proveedor, vigencia_inicio: actual.vigencia_inicio, vigencia_fin: actual.vigencia_fin, condiciones: actual.condiciones || '', documento_id: actual.documento_id || '' };
      idEdicion = actual.id; editando = true;
    } catch (e) { error = e.message; }
    finally { ocupada = false; }
  }

  async function guardar() {
    if (ocupada) return;
    ocupada = true; error = ''; mensaje = '';
    const payload = { ...datos, proveedor: datos.proveedor.trim(), condiciones: datos.condiciones.trim() || null, documento_id: datos.documento_id.trim() || null };
    if (!idEdicion && !payload.activo_id) { error = 'Selecciona un activo.'; ocupada = false; return; }
    delete payload.activo_id;
    try {
      await guardarGarantia(idEdicion, idEdicion ? payload : { ...payload, activo_id: datos.activo_id });
      editando = false; datos = vacia(); await cargar(); mensaje = 'Garantía guardada.';
    } catch (e) { error = e.message; }
    finally { ocupada = false; }
  }
</script>

<svelte:head><title>Garantías | Inventario TI</title></svelte:head>

<Catalogo>
<div class="garantias">
  <div class="cabecera-garantias">
    <Header titulo="Garantías" subtitulo="Vigencias y documentos de respaldo asociados a cada activo." />
    {#if $sesion.usuario && gestionar}<button disabled={ocupada} on:click={() => { datos = vacia(); idEdicion = ''; editando = true; mensaje = ''; }}>Registrar garantía</button>{/if}
  </div>

  {#if $sesion.estado === 'cargando'}<p class="carga" role="status">Recuperando sesión…</p>
  {:else if $sesion.estado === 'error'}<p role="alert" class="error">{$sesion.error}</p>
  {:else if $sesion.usuario}
    <section class="listado" aria-labelledby="titulo-garantias">
      <div class="resumen-garantias">
        <div>
          <h2 id="titulo-garantias">Garantías registradas</h2>
          <p class="ayuda">Una vista por activo. Conserva cada garantía y sus cambios en el historial.</p>
        </div>
        <button class="secundario" disabled={cargando || ocupada} aria-pressed={soloPorVencer} on:click={() => { soloPorVencer = !soloPorVencer; offset = 0; cargar(); }}>{soloPorVencer ? 'Ver todas' : 'Vencen en 30 días'}</button>
      </div>
      {#if error}<p role="alert" class="error">{error}</p>{/if}
      {#if mensaje}<p role="status" class="exito">{mensaje}</p>{/if}
      {#if cargando}<p class="carga" role="status">Cargando garantías…</p>
      {:else if !error && !garantias.length}
        <div class="vacio">
          <h3>{soloPorVencer ? 'Sin vencimientos próximos' : 'Aún no hay garantías registradas'}</h3>
          <p>{soloPorVencer ? 'No hay garantías que venzan durante los próximos 30 días.' : 'Cuando registres una garantía, su vigencia y referencia aparecerán aquí.'}</p>
          {#if gestionar && !soloPorVencer}<button on:click={() => { datos = vacia(); idEdicion = ''; editando = true; }}>Registrar primera garantía</button>{/if}
        </div>
      {:else if !error}
        <TablaCatalogo etiqueta="Listado de garantías" ayudaId="ayuda-tabla-garantias">
          <thead><tr><th scope="col">Activo</th><th scope="col">Proveedor</th><th scope="col">Vigencia</th><th scope="col">Documento</th>{#if gestionar}<th scope="col">Acción</th>{/if}</tr></thead>
          <tbody>
            {#each garantias as garantia (garantia.id)}
              {@const activo = activos.find(a => a.id === garantia.activo_id)}
              {@const dias = Math.ceil((new Date(`${garantia.vigencia_fin}T00:00:00`) - new Date(new Date().toDateString())) / 86400000)}
              {@const estadoVigencia = dias < 0 ? 'vencida' : dias <= 30 ? 'por-vencer' : 'vigente'}
              <tr>
                <td><strong>{activo?.codigo_interno || 'Activo'}</strong><span class="secundario-texto">{[activo?.marca, activo?.modelo].filter(Boolean).join(' ')}{activo?.marca || activo?.modelo ? ' · ' : ''}{activo?.serial || garantia.activo_id}</span></td>
                <td><strong>{garantia.proveedor}</strong><span class="secundario-texto">{garantia.condiciones || 'Sin condiciones registradas'}</span></td>
                <td>
                  <span class="rango-fechas">{garantia.vigencia_inicio} — {garantia.vigencia_fin}</span>
                  <span class={`estado estado-${estadoVigencia}`}>{dias < 0 ? 'Vencida' : dias === 0 ? 'Vence hoy' : `${dias} días restantes`}</span>
                </td>
                <td><span class="doc-ref">{garantia.documento_id ? `Referencia ${garantia.documento_id}` : 'Sin documento'}</span></td>
                {#if gestionar}<td><button class="secundario" disabled={ocupada} on:click={() => editar(garantia)}>Editar</button></td>{/if}
              </tr>
            {/each}
          </tbody>
        </TablaCatalogo>
        <div class="paginacion">
          <span>{offset + 1}–{Math.min(offset + 20, total)} de {total}</span>
          <div class="acciones">
            <button class="secundario" disabled={offset === 0 || ocupada} on:click={() => { offset -= 20; cargar(); }}>Anterior</button>
            <button class="secundario" disabled={offset + 20 >= total || ocupada} on:click={() => { offset += 20; cargar(); }}>Siguiente</button>
          </div>
        </div>
      {/if}
    </section>

    {#if editando && gestionar}
      <form class="editor" on:submit|preventDefault={guardar}>
        <div>
          <h2>{idEdicion ? 'Editar garantía' : 'Nueva garantía'}</h2>
          <p class="ayuda">El activo asociado se mantiene fijo para conservar la trazabilidad.</p>
        </div>
        <fieldset disabled={ocupada}>
          <div class="campos">
            {#if !idEdicion}
              <div class="amplio">
                <label for="activo">Activo</label>
                {#if errorActivos}<p role="alert" class="error">{errorActivos}</p>
                {:else}
                  <select id="activo" bind:value={datos.activo_id} required><option value="">Selecciona un activo</option>{#each activos as activo (activo.id)}<option value={activo.id}>{activo.codigo_interno} · {activo.marca} {activo.modelo} · {activo.serial}</option>{/each}</select>
                  <div class="paginacion activos-paginacion">
                    <button type="button" class="secundario" disabled={offsetActivos === 0 || ocupada} on:click={async () => { offsetActivos -= 100; await cargarActivos(); }}>Activos anteriores</button>
                    <span>{Math.min(offsetActivos + activos.length, totalActivos)} de {totalActivos}</span>
                    <button type="button" class="secundario" disabled={offsetActivos + 100 >= totalActivos || ocupada} on:click={async () => { offsetActivos += 100; await cargarActivos(); }}>Más activos</button>
                  </div>
                  {#if !activos.length}<p class="ayuda">No hay activos registrados.</p>{/if}
                {/if}
              </div>
            {/if}
            <div><label for="proveedor">Proveedor</label><input id="proveedor" bind:value={datos.proveedor} required maxlength="255" /></div>
            <div><label for="documento">Certificado de garantía asociado (opcional)</label><select id="documento" bind:value={datos.documento_id}><option value="">Sin documento asociado</option>{#each documentos as documento (documento.id)}<option value={documento.id}>{documento.nombre} · {documento.estado}</option>{/each}</select><span class="ayuda">Solo referencia documentos ya registrados; este formulario no carga archivos.</span></div>
            <div><label for="inicio">Vigencia desde</label><input id="inicio" type="date" bind:value={datos.vigencia_inicio} required /></div>
            <div><label for="fin">Vigencia hasta</label><input id="fin" type="date" min={datos.vigencia_inicio} bind:value={datos.vigencia_fin} required /></div>
            <div class="amplio"><label for="condiciones">Condiciones</label><textarea id="condiciones" bind:value={datos.condiciones} maxlength="4000" rows="4"></textarea></div>
          </div>
          <div class="acciones"><button disabled={ocupada}>{ocupada ? 'Guardando…' : 'Guardar garantía'}</button><button type="button" class="secundario" disabled={ocupada} on:click={() => editando = false}>Cancelar</button></div>
        </fieldset>
      </form>
    {/if}
  {/if}
</div>
</Catalogo>

<style>
  .garantias { min-width: 0; }
  .garantias :global(.listado), .garantias :global(.editor) {
    min-width: 0;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: var(--panel);
  }
  .garantias :global(.editor) { margin-top: 14px; }
  .cabecera-garantias {
    display: flex;
    justify-content: space-between;
    align-items: end;
    flex-wrap: wrap;
    gap: 12px 20px;
    margin-bottom: 16px;
  }
  .cabecera-garantias :global(header) { margin-block-end: 0; }
  .resumen-garantias {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 16px;
    margin-bottom: 12px;
  }
  .resumen-garantias h2 { margin: 0; color: var(--ink); font: 600 15px/1.25 var(--display); }
  .resumen-garantias .ayuda { margin: 4px 0 0; color: var(--muted); font-size: 11px; }
  .secundario-texto { display: block; margin-top: 4px; color: var(--dim-text); font-size: 11px; overflow-wrap: anywhere; }
  .rango-fechas { display: block; margin-bottom: 5px; color: var(--muted); font: 400 11px var(--mono); font-variant-numeric: tabular-nums; }
  span.estado.estado-vencida { color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, var(--panel)); }
  span.estado.estado-por-vencer { color: var(--warn); background: color-mix(in srgb, var(--warn) 12%, var(--panel)); }
  span.estado.estado-vigente { color: var(--ok); background: color-mix(in srgb, var(--ok) 12%, var(--panel)); }
  .doc-ref { color: var(--muted); font: 400 10px var(--mono); overflow-wrap: anywhere; }
  .vacio { padding: 26px 16px; text-align: center; }
  .vacio h3 { margin: 0 0 6px; color: var(--ink); font: 600 15px/1.3 var(--display); }
  .vacio p { margin: 0 0 14px; color: var(--muted); font-size: 12px; }
  fieldset { min-width: 0; padding: 0; border: 0; }
  .campos > div { min-width: 0; }
  .campos textarea { resize: vertical; }
  .garantias :global(.editor h2) { margin: 0 0 4px; color: var(--ink); font: 600 16px/1.3 var(--display); }
  .garantias .ayuda { color: var(--muted); font-size: 11px; }
  .activos-paginacion { margin-top: 8px; }
  .garantias :global(.tabla) { min-width: 0; }
  @media (max-width: 700px) {
    .cabecera-garantias, .resumen-garantias { align-items: flex-start; }
    .garantias :global(.listado), .garantias :global(.editor) { padding: 12px; }
  }
  @media (max-width: 480px) {
    .cabecera-garantias, .resumen-garantias { flex-direction: column; }
  }
</style>
