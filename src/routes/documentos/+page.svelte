<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import Dialogo from '#lib/components/Dialogo.svelte';
  import {
    consultarConfiguracionDocumental,
    listarDocumentos,
    obtenerDocumento,
    registrarReferencia,
    reprocesarDocumento
  } from '#lib/services/api_documentos.js';

  const sesion = getContext('sesion');
  const limite = 20;
  const UMBRAL_CONFIANZA_OCR = 0.85;
  const tipos = [
    ['factura', 'Factura'],
    ['orden_compra', 'Orden de compra'],
    ['acta', 'Acta de entrega o devolución'],
    ['certificado_garantia', 'Certificado de garantía']
  ];
  const estados = [
    ['pendiente', 'Pendiente'],
    ['procesando', 'Procesando'],
    ['procesado', 'Procesado'],
    ['error', 'Error']
  ];
  const etiquetasEstado = Object.fromEntries(estados);
  const etiquetasEstadoPropuesta = {
    pendiente: 'Pendiente',
    en_revision: 'En revisión',
    aprobada: 'Aprobada',
    rechazada: 'Rechazada',
    duplicada: 'Duplicada'
  };
  const etiquetasTipo = Object.fromEntries(tipos);

  let montada = false;
  let inicializada = false;
  let permitido = false;
  let esAdmin = false;
  let cargando = false;
  let cargandoDetalle = false;
  let reprocesando = false;
  let errorLista = '';
  let errorDetalle = '';
  let mensaje = '';
  let detalleAbierto = false;
  let disparadorDetalle;
  let registroAbierto = false;
  let disparadorRegistro;
  let botonRegistro;
  let documentos = [];
  let detalle = null;
  let filtroEstado = '';
  let filtroTipo = '';
  let filtrosAplicados = {};
  let offset = 0;
  let total = 0;
  let configuracion = null;
  let cargandoConfiguracion = false;
  let registrando = false;
  let errorRegistro = '';
  let fuenteRegistro = '';
  let claveRegistro = '';
  let tipoRegistro = 'factura';

  $: permitido = Boolean($sesion.usuario?.roles.some((rol) => ['admin', 'encargado'].includes(rol)));
  $: esAdmin = Boolean($sesion.usuario?.roles.includes('admin'));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && permitido && !inicializada) {
    inicializada = true;
    cargarLista();
  }
  onMount(() => { montada = true; });

  function describirError(error) {
    if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' });
    const contexto = {
      401: 'La sesión venció.',
      403: 'Tu rol no permite consultar documentos.',
      404: 'El documento ya no está disponible.',
      409: 'El documento cambió de estado. Actualiza la consulta antes de reintentar.'
    };
    return [contexto[error.status], error.message].filter(Boolean).join(' ');
  }

  async function cargarLista() {
    cargando = true;
    errorLista = '';
    try {
      const pagina = await listarDocumentos({ ...filtrosAplicados, offset, limit: limite });
      documentos = pagina.items;
      total = pagina.total;
      offset = pagina.offset;
      if (detalle && !documentos.some((documento) => documento.id === detalle.id)) {
        detalle = null;
        detalleAbierto = false;
      }
    } catch (error) {
      errorLista = describirError(error);
      documentos = [];
    } finally {
      cargando = false;
    }
  }

  async function filtrar() {
    mensaje = '';
    filtrosAplicados = { estado: filtroEstado, tipo: filtroTipo };
    offset = 0;
    detalle = null;
    detalleAbierto = false;
    await cargarLista();
  }

  async function paginar(paso) {
    mensaje = '';
    offset = Math.max(0, offset + paso * limite);
    detalle = null;
    detalleAbierto = false;
    await cargarLista();
  }

  async function abrirDetalle(evento, id) {
    disparadorDetalle = evento?.currentTarget || evento;
    detalleAbierto = true;
    cargandoDetalle = true;
    errorDetalle = '';
    mensaje = '';
    try {
      detalle = await obtenerDocumento(id);
    } catch (error) {
      errorDetalle = describirError(error);
    } finally {
      cargandoDetalle = false;
    }
  }

  function cerrarDetalle() {
    if (reprocesando) return;
    detalleAbierto = false;
    detalle = null;
    errorDetalle = '';
  }

  async function reprocesar() {
    if (!detalle || !esAdmin || reprocesando) return;
    reprocesando = true;
    errorDetalle = '';
    mensaje = '';
    try {
      detalle = await reprocesarDocumento(detalle.id);
      mensaje = 'El documento volvió a la cola para su reproceso.';
      await cargarLista();
      detalle = await obtenerDocumento(detalle.id);
    } catch (error) {
      errorDetalle = describirError(error);
    } finally {
      reprocesando = false;
    }
  }

  async function cargarConfiguracion() {
    if (configuracion || cargandoConfiguracion) return;
    cargandoConfiguracion = true;
    errorRegistro = '';
    try {
      configuracion = await consultarConfiguracionDocumental();
      fuenteRegistro = configuracion.sharepoint ? 'sharepoint' : configuracion.local ? 'local' : '';
    } catch (error) {
      errorRegistro = describirError(error);
    } finally {
      cargandoConfiguracion = false;
    }
  }

  async function abrirRegistro(evento) {
    disparadorRegistro = evento.currentTarget;
    errorRegistro = '';
    registroAbierto = true;
    await cargarConfiguracion();
  }

  function cerrarRegistro() {
    if (registrando) return;
    registroAbierto = false;
  }

  async function registrar() {
    if (registrando || !claveRegistro.trim()) return;
    registrando = true;
    errorRegistro = '';
    mensaje = '';
    try {
      const registro = await registrarReferencia({
        fuente: fuenteRegistro,
        clave: claveRegistro.trim(),
        tipo: tipoRegistro
      });
      claveRegistro = '';
      filtroTipo = '';
      filtroEstado = '';
      filtrosAplicados = {};
      offset = 0;
      detalle = null;
      await cargarLista();
      mensaje = registro.creado ? 'Referencia registrada y añadida a la cola.' : 'La referencia ya estaba registrada.';
      registroAbierto = false;
    } catch (error) {
      errorRegistro = describirError(error);
    } finally {
      registrando = false;
    }
  }

  function fecha(valor) {
    return valor ? new Date(valor).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : 'Sin registro';
  }

  function mostrar(valor) {
    if (valor === null || valor === undefined || valor === '') return 'Sin dato extraído';
    if (typeof valor === 'object') return JSON.stringify(valor);
    if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
    return String(valor);
  }
</script>

<svelte:head>
  <title>Documentos | Inventario TI</title>
  <meta name="description" content="Consulta referencias documentales y resultados de revisión OCR." />
</svelte:head>

<Catalogo>
<div class="documentos">
  <Header titulo="Documentos" subtitulo="Consulta referencias documentales y los datos extraídos por OCR. Abre el original desde su ficha cuando haya un enlace." />

  {#if $sesion.estado === 'cargando'}
    <p class="carga" role="status">Recuperando sesión…</p>
  {:else if $sesion.estado === 'error'}
    <p class="alerta error" role="alert">{$sesion.error}</p>
  {:else if $sesion.usuario && !permitido}
    <p class="alerta error" role="alert">403: La consulta de documentos requiere rol admin o encargado.</p>
  {:else if permitido}
    {#if esAdmin}
      <div class="cabecera-modulo">
        <p class="nota-registro">Registra una referencia autorizada; el OCR procesa el original en su fuente.</p>
        <button bind:this={botonRegistro} on:click={abrirRegistro}>Registrar referencia</button>
      </div>
      <Dialogo abierto={registroAbierto} titulo="Registrar referencia documental" descripcion="El documento original se conserva en la fuente configurada y entra a la cola de OCR." ocupado={registrando} cerrar={cerrarRegistro} devolverFoco={() => disparadorRegistro?.isConnected ? disparadorRegistro : botonRegistro}>
        {#if cargandoConfiguracion}<p class="carga" role="status">Consultando configuración documental…</p>{/if}
        {#if configuracion}
          <div class="estado-proveedores" aria-label="Estado de los proveedores documentales">
            <span>Microsoft Graph <strong>{configuracion.sharepoint ? 'Configurado' : 'Sin configurar'}</strong></span>
            <span>Azure OCR <strong>{configuracion.azure ? 'Configurado' : 'Sin configurar'}</strong></span>
            <span>PaddleOCR <strong>{configuracion.paddle ? 'Habilitado' : 'Deshabilitado'}</strong></span>
          </div>
          {#if !configuracion.azure && !configuracion.paddle}
            <p class="nota-registro">Las referencias nuevas quedarán pendientes hasta habilitar un proveedor OCR.</p>
          {/if}
          {#if configuracion.sharepoint || configuracion.local}
            <form class="formulario-registro" on:submit|preventDefault={registrar}>
              <div>
                <label for="fuente-registro">Fuente</label>
                <select id="fuente-registro" bind:value={fuenteRegistro} disabled={registrando}>
                  {#if configuracion.sharepoint}<option value="sharepoint">SharePoint</option>{/if}
                  {#if configuracion.local}<option value="local">Carpeta local</option>{/if}
                </select>
              </div>
              <div>
                <label for="clave-registro">{fuenteRegistro === 'local' ? 'Ruta relativa' : 'Identificador del archivo'}</label>
                <input id="clave-registro" bind:value={claveRegistro} required maxlength="1024" disabled={registrando} />
              </div>
              <div>
                <label for="tipo-registro">Tipo</label>
                <select id="tipo-registro" bind:value={tipoRegistro} disabled={registrando}>
                  {#each tipos as [valor, etiqueta] (valor)}<option value={valor}>{etiqueta}</option>{/each}
                </select>
              </div>
              <button disabled={registrando || !claveRegistro.trim()}>{registrando ? 'Registrando…' : 'Registrar referencia'}</button>
            </form>
          {:else}
            <p>No hay una fuente documental disponible para registrar referencias.</p>
          {/if}
        {/if}
        {#if errorRegistro}<p class="alerta error" role="alert">{errorRegistro}</p>{/if}
      </Dialogo>
    {/if}
    <section class="listado" aria-labelledby="titulo-referencias">
    <div class="cabecera-listado">
      <h2 id="titulo-referencias">Referencias documentales</h2>
      <span class="total">{total} {total === 1 ? 'referencia' : 'referencias'}</span>
    </div>
    <form class="filtros" on:submit|preventDefault={filtrar}>
      <div class="campo">
        <label for="filtro-tipo">Tipo de documento</label>
        <select id="filtro-tipo" bind:value={filtroTipo} disabled={cargando}>
          <option value="">Todos los tipos</option>
          {#each tipos as [valor, etiqueta] (valor)}<option value={valor}>{etiqueta}</option>{/each}
        </select>
      </div>
      <div class="campo">
        <label for="filtro-estado">Estado OCR</label>
        <select id="filtro-estado" bind:value={filtroEstado} disabled={cargando}>
          <option value="">Todos los estados</option>
          {#each estados as [valor, etiqueta] (valor)}<option value={valor}>{etiqueta}</option>{/each}
        </select>
      </div>
      <button disabled={cargando}>{cargando ? 'Consultando…' : 'Aplicar filtros'}</button>
    </form>

    {#if mensaje && !detalleAbierto}<p class="alerta exito" role="status">{mensaje}</p>{/if}
    {#if errorLista}
      <p class="alerta error" role="alert">{errorLista}</p>
      <button class="secundario" disabled={cargando} on:click={cargarLista}>Reintentar consulta</button>
    {:else if cargando}
      <p class="carga" role="status">Consultando referencias documentales</p>
    {:else if !documentos.length}
      <div class="vacio">
        <h2>No hay documentos para mostrar</h2>
        <p>Prueba con otros filtros. La consulta muestra las referencias documentales registradas.</p>
      </div>
    {:else}
      <TablaCatalogo etiqueta="Documentos registrados" ayudaId="ayuda-tabla-documentos">
          <colgroup><col class="columna-documento" /><col class="columna-accion" /><col class="columna-tipo" /><col class="columna-referencia" /><col class="columna-estado" /><col class="columna-vinculo" /><col class="columna-actualizado" /><col class="columna-fuente" /></colgroup>
          <thead><tr><th scope="col">Documento · ID</th><th scope="col">Acción</th><th scope="col">Tipo</th><th scope="col">Referencia</th><th scope="col">Estado OCR</th><th scope="col">Propuesta asociada</th><th scope="col">Actualizado</th><th scope="col">Fuente</th></tr></thead>
          <tbody>
            {#each documentos as documento (documento.id)}
              <tr class:seleccionado={detalle?.id === documento.id}>
                <td><strong>{documento.nombre}</strong><span class="subdato identificador">{documento.id}</span>{#if documento.error}<span class="subdato error-inline">{documento.error}</span>{/if}</td>
                <td><button class="secundario accion-fila" aria-label={`Ver detalle de ${documento.nombre}`} on:click={(evento) => abrirDetalle(evento, documento.id)}>Detalle</button></td>
                <td>{etiquetasTipo[documento.tipo] || documento.tipo}</td>
                <td><span class="identificador">{documento.clave_fuente || 'Sin referencia'}</span></td>
                <td><span class={`estado estado-${documento.estado}`} data-estado={documento.estado}>{etiquetasEstado[documento.estado] || documento.estado}</span></td>
                <td>{#if documento.propuestas?.length}<span class="identificador">{documento.propuestas.map((propuesta) => propuesta.id).join(', ')}</span>{:else}<span class="sin-vinculo">Sin propuesta</span>{/if}</td>
                <td>{fecha(documento.actualizado_en)}</td>
                <td>{documento.fuente === 'sharepoint' ? 'SharePoint' : 'Local'}</td>
              </tr>
            {/each}
          </tbody>
      </TablaCatalogo>
      <div class="paginacion">
        <span>{offset + 1}–{Math.min(offset + documentos.length, total)} de {total}</span>
        <div class="acciones">
          <button class="secundario" disabled={offset === 0 || cargando} on:click={() => paginar(-1)}>Anterior</button>
          <button class="secundario" disabled={offset + limite >= total || cargando} on:click={() => paginar(1)}>Siguiente</button>
        </div>
      </div>
    {/if}
    </section>

    <Dialogo abierto={detalleAbierto} titulo={detalle?.nombre || 'Detalle del documento'} descripcion="Referencia, procesamiento OCR y propuestas asociadas." variante="lateral" ocupado={reprocesando} cerrar={cerrarDetalle} devolverFoco={() => disparadorDetalle?.isConnected ? disparadorDetalle : undefined}>
      {#if mensaje && detalleAbierto}<p class="alerta exito" role="status">{mensaje}</p>{/if}
      {#if cargandoDetalle}<p class="carga" role="status">Cargando detalle documental…</p>{/if}
      {#if errorDetalle}<p class="alerta error" role="alert">{errorDetalle}</p><button class="secundario" disabled={cargandoDetalle} on:click={() => detalle && abrirDetalle(disparadorDetalle, detalle.id)}>Reintentar detalle</button>{/if}
      {#if detalle}
      <div class="detalle">
        <div class="detalle-cabecera">
          <div><p class="identificador">{detalle.id}</p></div>
          {#if esAdmin && detalle.estado === 'error'}
            <button disabled={reprocesando} on:click={reprocesar}>{reprocesando ? 'Encolando…' : 'Reprocesar OCR'}</button>
          {/if}
        </div>
        <div class="metadatos">
          <div><span>Tipo</span><strong>{etiquetasTipo[detalle.tipo] || detalle.tipo}</strong></div>
          <div><span>Estado OCR</span><strong><span class={`estado estado-${detalle.estado}`}>{etiquetasEstado[detalle.estado] || detalle.estado}</span></strong></div>
          <div><span>Origen</span><strong>{detalle.fuente === 'sharepoint' ? 'SharePoint' : 'Fuente local'}</strong></div>
          <div><span>Referencia en origen</span><code>{detalle.clave_fuente || 'Sin referencia'}</code></div>
          <div><span>Tamaño</span><strong>{(detalle.tamanio_bytes / 1024).toFixed(1)} KB</strong></div>
          <div><span>Intentos OCR</span><strong>{detalle.intentos}</strong></div>
          <div><span>Páginas</span><strong>{detalle.paginas ?? 'Pendiente'}</strong></div>
          <div><span>Última actualización</span><strong>{fecha(detalle.actualizado_en)}</strong></div>
          <div><span>SHA-256</span><code>{detalle.sha256}</code></div>
        </div>
        {#if detalle.enlace}<a class="enlace-fuente" href={detalle.enlace} target="_blank" rel="noreferrer">Abrir original en SharePoint <span aria-hidden="true">↗</span></a>{/if}
        {#if detalle.error}<p class="alerta error" role="status"><strong>Último fallo:</strong> {detalle.error}</p>{/if}

        {#if Object.keys(detalle.campos_documento || {}).length}
          <section class="bloque-detalle"><h3>Datos detectados del documento</h3><dl>{#each Object.entries(detalle.campos_documento) as [campo, valor] (campo)}<div><dt>{campo.replaceAll('_', ' ')}</dt><dd>{mostrar(valor)}</dd></div>{/each}</dl></section>
        {/if}
        <section class="bloque-detalle propuestas">
          <div class="bloque-cabecera"><div><h3>Activos candidatos</h3><p>Los resultados OCR son propuestas; una persona debe revisarlos antes de crear activos.</p></div><strong>{detalle.propuestas.length}</strong></div>
          {#if detalle.propuestas.length}
            <div class="lista-propuestas">
              {#each detalle.propuestas as propuesta (propuesta.id)}
                <article>
                  <div class="propuesta-top">
                    <div class="estado-propuesta-grupo">
                      <span class="etiqueta-propuesta">Estado de propuesta</span>
                      <span class="estado-propuesta" data-estado={propuesta.estado}>{etiquetasEstadoPropuesta[propuesta.estado] || propuesta.estado.replaceAll('_', ' ')}</span>
                    </div>
                    <span>{propuesta.id}</span>
                  </div>
                  <dl>{#each Object.entries(propuesta.datos) as [campo, valor] (campo)}
                    {@const sinDato = valor === null || valor === undefined || valor === ''}
                    <div><dt>{campo.replaceAll('_', ' ')}</dt><dd class:sin-dato={sinDato}>{mostrar(valor)}</dd></div>
                  {/each}</dl>
                  {#if propuesta.activo_creado_id || propuesta.activo_vinculado_id}
                    <p class="activo-asociado">{propuesta.activo_creado_id ? 'Activo creado' : 'Activo vinculado'} <code>{propuesta.activo_creado_id || propuesta.activo_vinculado_id}</code></p>
                  {/if}
                  {#if Object.keys(propuesta.confianzas_campos || {}).length}
                    <div class="confianzas">
                      <h4>Confianza por campo</h4>
                      {#each Object.entries(propuesta.confianzas_campos) as [campo, confianza] (campo)}
                        <div class:confianza-baja={confianza < UMBRAL_CONFIANZA_OCR}>
                          <span>{campo.replaceAll('_', ' ')}</span>
                          <meter min="0" max="1" low={UMBRAL_CONFIANZA_OCR} high={UMBRAL_CONFIANZA_OCR} optimum={1} value={confianza} aria-label={`Confianza de ${campo}: ${(confianza * 100).toFixed(0)} por ciento`}></meter>
                          <strong>{(confianza * 100).toFixed(0)}%</strong>
                        </div>
                      {/each}
                    </div>
                  {/if}
                  <a href="/propuestas">Abrir bandeja de revisión</a>
                </article>
              {/each}
            </div>
          {:else}<p class="vacio-pequeno">Todavía no hay propuestas asociadas.</p>{/if}
        </section>
      </div>
      {/if}
    </Dialogo>
  {/if}
</div>
</Catalogo>

<style>
  .documentos { min-width: 0; }
  .registro {
    margin-bottom: 16px;
    border: 1px solid var(--color-borde);
    border-radius: 10px;
    background: var(--color-superficie);
  }
  .formulario-registro, .filtros {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: end;
    gap: 12px;
  }
  .formulario-registro { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr) auto; }
  .filtros { margin-bottom: 16px; }
  .filtros button, .formulario-registro button { justify-self: start; }
  .cabecera-listado, .detalle-cabecera, .bloque-cabecera, .propuesta-top {
    display: flex;
    justify-content: space-between;
    align-items: start;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin-bottom: 14px;
  }
  .cabecera-listado h2 { margin: 0; font-size: 20px; font-weight: 700; overflow-wrap: anywhere; }
  .total, .subdato, .identificador, .bloque-cabecera p, .vacio-pequeno {
    color: var(--color-texto-secundario);
    font-size: 14px;
  }
  .total { font-variant-numeric: tabular-nums; }
  .alerta, .carga { margin-block: 12px; }
  .vacio h2 { margin: 0 0 4px; color: var(--color-texto); font-size: 17px; font-weight: 700; }
  .subdato { display: block; margin-top: 3px; overflow-wrap: anywhere; }
  .identificador, code, .propuesta-top > span:last-child { font-family: ui-monospace, Consolas, monospace; font-size: 13px; overflow-wrap: anywhere; }
  .columna-documento { width: 35%; }
  .accion-fila { white-space: nowrap; }
  tbody tr.seleccionado { background: var(--fondo-suave); }
  .estado { white-space: nowrap; }
  .estado.estado-error { background: #fff1f2; color: #8d2633; }
  .estado.estado-procesando { background: #fbf0dc; color: #714119; }
  .estado.estado-pendiente { background: #edf0f2; color: #475a63; }
  .estado-propuesta-grupo { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  .etiqueta-propuesta { color: var(--color-texto-secundario); font-size: 13px; font-weight: 600; }
  .estado-propuesta {
    display: inline-block;
    padding: 3px 8px;
    border: 1px solid #b9c8c2;
    border-radius: 6px;
    background: #edf0ee;
    color: #3d524c;
    font-size: 13px;
    font-weight: 650;
    white-space: nowrap;
  }
  .estado-propuesta[data-estado='en_revision'] { border-color: #b8cde7; background: #e7effa; color: #214d7d; }
  .estado-propuesta[data-estado='aprobada'] { border-color: #a9d1c2; background: #e1eee8; color: var(--color-navegacion); }
  .estado-propuesta[data-estado='duplicada'] { border-color: #e4c38e; background: #fbf0dc; color: #714119; }
  .estado-propuesta[data-estado='rechazada'] { border-color: #eabac0; background: #fff1f2; color: #8d2633; }
  .sin-dato { color: #714119; font-style: italic; }
  .detalle-cabecera > div { min-width: 0; }
  .metadatos, dl {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1px;
    overflow: hidden;
    margin: 0;
    border: 1px solid var(--color-borde);
    border-radius: 8px;
    background: var(--color-borde);
  }
  dl { grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); }
  .metadatos div, dl div { min-width: 0; padding: 12px; background: var(--color-lienzo); }
  .metadatos div > span, dt { display: block; color: var(--color-texto-secundario); font-size: 14px; }
  .metadatos strong, dd { display: block; margin-top: 4px; font-size: 14px; overflow-wrap: anywhere; }
  .metadatos code {
    display: block;
    margin-top: 4px;
    padding: 0;
    background: transparent;
    white-space: normal;
  }
  .enlace-fuente, .lista-propuestas article > a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    color: var(--color-primario);
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  .bloque-detalle { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--color-borde); }
  .bloque-detalle h3 { margin: 0 0 8px; font-size: 17px; font-weight: 700; }
  .bloque-cabecera strong { color: var(--color-primario); font-size: 22px; font-variant-numeric: tabular-nums; }
  .lista-propuestas { display: grid; gap: 12px; }
  .lista-propuestas article { padding: 12px 14px; border: 1px solid var(--color-borde); border-radius: 8px; }
  .confianzas { margin-top: 16px; }
  .confianzas h4 { margin-bottom: 8px; font-size: 15px; font-weight: 700; }
  .confianzas > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) 3rem;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  meter {
    width: 100%;
    height: 10px;
    border-radius: 999px;
    overflow: hidden;
    background: #e5ebe8;
    accent-color: var(--color-primario);
  }
  meter::-webkit-meter-bar { background: #e5ebe8; border-radius: 999px; border: 0; }
  meter::-webkit-meter-optimum-value { background: var(--color-primario); border-radius: 999px; }
  meter::-webkit-meter-suboptimum-value,
  meter::-webkit-meter-even-less-good-value { background: #b45309; border-radius: 999px; }
  meter::-moz-meter-bar { background: var(--color-primario); }
  .confianzas .confianza-baja strong { color: #8a3f0b; }
  .confianzas .confianza-baja meter { accent-color: #b45309; }
  .confianzas .confianza-baja meter::-webkit-meter-optimum-value,
  .confianzas .confianza-baja meter::-webkit-meter-suboptimum-value,
  .confianzas .confianza-baja meter::-webkit-meter-even-less-good-value { background: #b45309; }
  .confianzas .confianza-baja meter::-moz-meter-bar { background: #b45309; }
  @media (max-width: 960px) {
    .formulario-registro, .metadatos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 700px) {
    .documentos :global(.tabla table) { table-layout: fixed; }
    .columna-documento { width: 10rem; }
    .columna-detalle { width: 8rem; }
    .filtros { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 480px) {
    .formulario-registro, .metadatos, dl { grid-template-columns: minmax(0, 1fr); }
  }
  .cabecera-modulo {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: 16px;
    margin-bottom: 18px;
  }
  .cabecera-modulo :global(header) { margin: 0; }
  .nota-registro {
    margin: 0;
    color: var(--muted);
    font-size: 12px;
  }
  .estado-proveedores { display: grid; gap: 7px; margin-bottom: 14px; }
  .estado-proveedores > span {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 7px 9px;
    border: 1px solid var(--line);
    border-radius: 4px;
    color: var(--muted);
    font-size: 11px;
  }
  .estado-proveedores strong { color: var(--ink); font-weight: 500; }
  .documentos .listado { display: grid; gap: 12px; }
  .cabecera-listado, .detalle-cabecera, .bloque-cabecera, .propuesta-top {
    margin-bottom: 10px;
  }
  .cabecera-listado h2 {
    color: var(--ink);
    font: 600 15px/1.25 var(--display);
  }
  .total, .subdato, .identificador, .bloque-cabecera p, .vacio-pequeno {
    color: var(--dim-text);
    font-size: 11px;
  }
  .identificador, code, .propuesta-top > span:last-child {
    font-family: var(--mono);
    font-size: 10px;
  }
  .identificador { overflow-wrap: anywhere; }
  .columna-documento { width: 10rem; }
  .columna-accion { width: 6rem; }
  .columna-tipo { width: 9rem; }
  .columna-referencia { width: 14rem; }
  .columna-vinculo { width: 10rem; }
  .documentos :global(.tabla) { width: 100%; min-width: 0; --ancho-minimo-tabla: 70rem; }
  .documentos :global(.tabla table) { table-layout: fixed; }
  .documentos :global(.tabla td) { vertical-align: middle; }
  .subdato { display: block; margin-top: 3px; overflow-wrap: anywhere; }
  .error-inline { color: var(--bad); }
  .sin-vinculo { color: var(--dim-text); font-size: 11px; }
  .estado.estado-error, .estado[data-estado='error'] {
    color: var(--bad);
    background: color-mix(in srgb, var(--bad) 12%, var(--panel));
  }
  .estado.estado-procesando, .estado[data-estado='procesando'] {
    color: var(--warn);
    background: color-mix(in srgb, var(--warn) 12%, var(--panel));
  }
  .estado.estado-pendiente, .estado[data-estado='pendiente'] {
    color: var(--info);
    background: color-mix(in srgb, var(--info) 11%, var(--panel));
  }
  .estado.estado-procesado, .estado[data-estado='procesado'] {
    color: var(--ok);
    background: color-mix(in srgb, var(--ok) 11%, var(--panel));
  }
  .detalle { display: grid; gap: 14px; }
  .metadatos, .documentos dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    overflow: hidden;
    margin: 0;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--line);
  }
  .metadatos > div, .documentos dl > div {
    min-width: 0;
    padding: 8px;
    background: var(--raised);
  }
  .metadatos div > span, .documentos dt {
    display: block;
    color: var(--dim-text);
    font: 500 9px/1.3 var(--mono);
    letter-spacing: .04em;
    text-transform: uppercase;
  }
  .metadatos strong, .documentos dd {
    display: block;
    margin: 4px 0 0;
    color: var(--ink);
    font-size: 11px;
    overflow-wrap: anywhere;
  }
  .metadatos code { display: block; margin-top: 4px; color: var(--muted); white-space: normal; }
  .enlace-fuente, .lista-propuestas article > a {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 36px;
    color: var(--accent-text);
    font-size: 12px;
    font-weight: 500;
    text-underline-offset: 3px;
    overflow-wrap: anywhere;
  }
  .bloque-detalle { margin: 0; padding-top: 13px; border-top: 1px solid var(--line); }
  .bloque-detalle h3 { margin: 0 0 8px; color: var(--ink); font: 600 13px/1.3 var(--display); }
  .bloque-cabecera strong { color: var(--accent-text); font: 500 11px var(--mono); }
  .lista-propuestas { display: grid; gap: 8px; }
  .lista-propuestas article { padding: 10px; border: 1px solid var(--line); border-radius: 4px; background: var(--panel); }
  .lista-propuestas .propuesta-top { align-items: center; }
  .estado-propuesta-grupo { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 7px; }
  .etiqueta-propuesta { color: var(--dim-text); font: 500 9px var(--mono); text-transform: uppercase; }
  .estado-propuesta {
    display: inline-flex;
    padding: 2px 6px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    color: var(--muted);
    background: var(--raised);
    font-size: 10px;
    white-space: nowrap;
  }
  .estado-propuesta[data-estado='en_revision'] { color: var(--info); border-color: color-mix(in srgb, var(--info) 45%, var(--line)); background: color-mix(in srgb, var(--info) 10%, var(--panel)); }
  .estado-propuesta[data-estado='aprobada'] { color: var(--ok); border-color: color-mix(in srgb, var(--ok) 45%, var(--line)); background: color-mix(in srgb, var(--ok) 10%, var(--panel)); }
  .estado-propuesta[data-estado='duplicada'] { color: var(--warn); border-color: color-mix(in srgb, var(--warn) 45%, var(--line)); background: color-mix(in srgb, var(--warn) 10%, var(--panel)); }
  .estado-propuesta[data-estado='rechazada'] { color: var(--bad); border-color: color-mix(in srgb, var(--bad) 45%, var(--line)); background: color-mix(in srgb, var(--bad) 10%, var(--panel)); }
  .sin-dato { color: var(--warn); font-style: italic; }
  .activo-asociado { margin: 8px 0 0; color: var(--ok); font-size: 11px; }
  .activo-asociado code { color: var(--ink); font: 400 10px var(--mono); }
  .confianzas { margin-top: 10px; }
  .confianzas h4 { margin: 0 0 6px; color: var(--muted); font: 500 10px var(--mono); text-transform: uppercase; }
  .confianzas > div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) 2.6rem; align-items: center; gap: 6px; margin-bottom: 5px; color: var(--muted); font-size: 10px; overflow-wrap: anywhere; }
  .confianzas meter { width: 100%; height: 8px; accent-color: var(--ok); }
  .confianzas meter::-webkit-meter-bar { border: 0; border-radius: 2px; background: var(--raised); }
  .confianzas meter::-webkit-meter-optimum-value { border-radius: 2px; background: var(--ok); }
  .confianzas meter::-webkit-meter-suboptimum-value, .confianzas meter::-webkit-meter-even-less-good-value { border-radius: 2px; background: var(--warn); }
  .confianzas strong { color: var(--ink); font: 500 10px var(--mono); text-align: right; }
  .confianzas .confianza-baja strong { color: var(--warn); }
  :global(.dialogo-posicion.lateral .dialogo-superficie) { width: min(100%, 46rem); }
  @media (max-width: 700px) {
    .cabecera-modulo { align-items: start; flex-direction: column; }
    .documentos :global(.tabla) { width: 100%; min-width: 0; --ancho-minimo-tabla: 70rem; }
    .documentos :global(.tabla th:nth-child(3)), .documentos :global(.tabla td:nth-child(3)),
    .documentos :global(.tabla th:nth-child(4)), .documentos :global(.tabla td:nth-child(4)),
    .documentos :global(.tabla th:nth-child(6)), .documentos :global(.tabla td:nth-child(6)),
    .documentos :global(.tabla th:nth-child(7)), .documentos :global(.tabla td:nth-child(7)),
    .documentos :global(.tabla th:nth-child(8)), .documentos :global(.tabla td:nth-child(8)) { display: none; }
  }
  @media (max-width: 480px) {
    .metadatos, .documentos dl { grid-template-columns: minmax(0, 1fr); }
  }
</style>
