<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import { listarPropuestas, obtenerPropuesta, crearPropuesta, actualizarPropuesta, listarDuplicados, revisarPropuesta, aprobarPropuesta, aprobarLote, rechazarPropuesta, marcarDuplicada, vincularPropuesta } from '#lib/services/api_propuestas.js';
  import { obtenerTodosCategorias } from '#lib/services/api_categorias.js';
  import { obtenerTodosUbicaciones } from '#lib/services/api_ubicaciones.js';
  import { obtenerActivo } from '#lib/services/api_activos.js';

  const sesion = getContext('sesion');
  const limite = 20;
  const UMBRAL_CONFIANZA_OCR = 0.85;
  const estados = { pendiente: 'Pendiente', en_revision: 'En revisión', aprobada: 'Aprobada', rechazada: 'Rechazada', duplicada: 'Duplicada' };
  const campos = [
    ['marca', 'Marca', 'texto'], ['modelo', 'Modelo', 'texto'], ['serial', 'Serial · revisión crítica', 'texto'],
    ['codigo_interno', 'Código interno de referencia', 'texto'], ['codigo_externo', 'Código externo', 'texto'],
    ['proveedor', 'Proveedor', 'texto'], ['numero_factura', 'Número de factura · revisión crítica', 'texto'],
    ['valor_compra', 'Valor de compra (COP) · revisión crítica', 'numero'], ['fecha_adquisicion', 'Fecha de adquisición', 'fecha'], ['observaciones', 'Observaciones', 'texto']
  ];
  let montada = false;
  let inicializada = false;
  let cargando = true;
  let cargandoCatalogos = true;
  let ocupada = false;
  let errorLista = '';
  let errorOperacion = '';
  let mensaje = '';
  let propuestas = [];
  let categorias = [];
  let ubicaciones = [];
  let filtroEstado = '';
  let offset = 0;
  let total = 0;
  let seleccionLote = [];
  let forzarLote = false;
  let justificacionLote = '';
  let detalle = null;
  let formularioAbierto = false;
  let categoriaId = '';
  let datos = {};
  let atributos = {};
  let camposRevision = [];
  let decision = 'aprobar';
  let forzar = false;
  let justificacion = '';
  let motivo = '';
  let duplicados = [];
  let totalDuplicados = 0;
  let offsetDuplicados = 0;
  let cargandoDuplicados = false;
  let errorDuplicados = '';
  let activoCandidato = null;
  let idCandidato = '';
  let errorCandidato = '';
  let detalleVigente = false;

  $: encargado = Boolean($sesion.usuario?.roles.includes('encargado'));
  $: terminal = detalle && ['aprobada', 'rechazada'].includes(detalle.estado);
  $: esquema = categorias.find((categoria) => categoria.id === categoriaId)?.esquema_campos || {};
  $: historicos = Object.entries(atributos).filter(([clave]) => !(clave in esquema));
  $: valoresRevision = detalle ? [
    ['categoria_id', 'Categoría', nombreCategoria(detalle.categoria_id)],
    ['ubicacion_id', 'Ubicación', nombreUbicacion(detalle.datos.ubicacion_id)],
    ...campos.map(([clave, etiqueta]) => [clave, etiqueta, detalle.datos[clave]]),
    ...Object.entries(detalle.datos.atributos || {}).map(([clave, valor]) => [`atributos.${clave}`, `Atributo: ${clave}`, valor])
  ] : [];
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && encargado && !inicializada) {
    inicializada = true;
    inicializar();
  }
  onMount(() => { montada = true; });

  function describirError(error) {
    if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' });
    const contexto = { 401: 'Sesión vencida.', 403: 'Esta operación requiere el rol encargado.', 409: 'Conflicto: comprueba el estado y las revisiones actuales; la API no aceptó la operación.', 422: 'Datos no válidos: revisa categoría, campos requeridos, tipos y justificaciones.' };
    return [contexto[error.status], error.message].filter(Boolean).join(' ');
  }
  function nombreCategoria(id) { return categorias.find((registro) => registro.id === id)?.nombre || id || 'Sin categoría'; }
  function nombreUbicacion(id) { return ubicaciones.find((registro) => registro.id === id)?.nombre || id || 'Sin ubicación'; }
  function mostrar(valor) { return valor === null || valor === undefined || valor === '' ? 'Sin valor (null)' : typeof valor === 'object' ? JSON.stringify(valor) : typeof valor === 'boolean' ? valor ? 'Sí' : 'No' : String(valor); }
  function mostrarDinero(valor) {
    if (valor === null || valor === undefined || valor === '') return 'Sin valor';
    const numero = Number(valor);
    return Number.isFinite(numero) ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(numero) : String(valor);
  }
  function fecha(valor) { return valor ? new Date(valor).toLocaleString('es-CO') : 'Sin registro'; }

  async function inicializar() {
    cargandoCatalogos = true;
    errorOperacion = '';
    try {
      [categorias, ubicaciones] = await Promise.all([obtenerTodosCategorias(), obtenerTodosUbicaciones()]);
      await cargarLista();
    } catch (error) { errorOperacion = describirError(error); cargando = false; }
    finally { cargandoCatalogos = false; }
  }
  async function cargarLista() {
    cargando = true;
    errorLista = '';
    try {
      const pagina = await listarPropuestas({ estado: filtroEstado, offset, limit: limite });
      propuestas = pagina.items;
      total = pagina.total;
      offset = pagina.offset;
      seleccionLote = seleccionLote.filter((id) => propuestas.some((propuesta) => propuesta.id === id && propuesta.estado === 'en_revision'));
    } catch (error) { errorLista = describirError(error); }
    finally { cargando = false; }
  }
  async function paginar(paso) {
    offset = Math.max(0, offset + paso * limite);
    seleccionLote = [];
    await cargarLista();
  }
  async function filtrar() { offset = 0; seleccionLote = []; await cargarLista(); }
  function nuevo() {
    detalle = null;
    detalleVigente = false;
    formularioAbierto = true;
    categoriaId = '';
    datos = {};
    atributos = {};
    camposRevision = [];
    errorOperacion = '';
    mensaje = '';
  }
  function editar() {
    categoriaId = detalle.categoria_id || '';
    datos = { ...detalle.datos };
    atributos = { ...detalle.datos.atributos };
    formularioAbierto = true;
    camposRevision = [];
    errorOperacion = '';
    mensaje = '';
  }
  async function abrir(id) {
    if (ocupada) return;
    ocupada = true;
    errorOperacion = '';
    mensaje = '';
    formularioAbierto = false;
    detalle = null;
    detalleVigente = false;
    duplicados = [];
    camposRevision = [];
    activoCandidato = null;
    idCandidato = '';
    errorCandidato = '';
    decision = 'aprobar';
    forzar = false;
    justificacion = '';
    motivo = '';
    try { detalle = await obtenerPropuesta(id); detalleVigente = true; offsetDuplicados = 0; await cargarDuplicados(); }
    catch (error) { errorOperacion = describirError(error); }
    finally { ocupada = false; }
  }
  async function cargarDuplicados() {
    cargandoDuplicados = true;
    errorDuplicados = '';
    try {
      const pagina = await listarDuplicados(detalle.id, offsetDuplicados, limite);
      duplicados = pagina.items;
      totalDuplicados = pagina.total;
    } catch (error) { errorDuplicados = describirError(error); }
    finally { cargandoDuplicados = false; }
  }
  async function paginarDuplicados(paso) {
    offsetDuplicados = Math.max(0, offsetDuplicados + paso * limite);
    await cargarDuplicados();
  }
  async function elegirCandidato(id) {
    ocupada = true;
    errorCandidato = '';
    activoCandidato = null;
    idCandidato = '';
    try { activoCandidato = await obtenerActivo(id); idCandidato = id; }
    catch (error) { errorCandidato = describirError(error); }
    finally { ocupada = false; }
  }
  async function refrescar(id) {
    detalleVigente = false;
    camposRevision = [];
    activoCandidato = null;
    idCandidato = '';
    await cargarLista();
    if (id) {
      detalle = await obtenerPropuesta(id);
      detalleVigente = true;
      offsetDuplicados = 0;
      await cargarDuplicados();
    }
    if (errorLista || errorDuplicados) throw new Error('La escritura fue aceptada, pero no se pudo refrescar toda la información. Reintenta la consulta.');
  }
  async function guardar() {
    if (ocupada) return;
    ocupada = true;
    errorOperacion = '';
    mensaje = '';
    try {
      const cuerpoDatos = Object.fromEntries(['ubicacion_id', ...campos.map(([clave]) => clave)].map((clave) => [clave, typeof datos[clave] === 'string' ? datos[clave].trim() || null : datos[clave] ?? null]));
      cuerpoDatos.atributos = Object.fromEntries(Object.entries(atributos).map(([clave, valor]) => [clave, valor === '' || valor === undefined ? null : valor]));
      const cuerpo = { categoria_id: categoriaId || null, datos: cuerpoDatos };
      const respuesta = detalle ? await actualizarPropuesta(detalle.id, cuerpo) : await crearPropuesta(cuerpo);
      formularioAbierto = false;
      await refrescar(respuesta.id);
      mensaje = 'Borrador guardado y consultado desde el servidor. Revisa explícitamente los valores actuales antes de decidir.';
    } catch (error) { errorOperacion = describirError(error); }
    finally { ocupada = false; }
  }
  async function revisar() {
    if (ocupada || !detalleVigente || !camposRevision.length) return;
    ocupada = true;
    errorOperacion = '';
    mensaje = '';
    try {
      await revisarPropuesta(detalle.id, camposRevision);
      await refrescar(detalle.id);
      mensaje = 'Revisión registrada. Se muestran las revisiones vigentes del servidor.';
    } catch (error) { errorOperacion = describirError(error); }
    finally { ocupada = false; }
  }
  async function decidir() {
    if (ocupada || !detalleVigente) return;
    ocupada = true;
    errorOperacion = '';
    mensaje = '';
    try {
      if (decision === 'aprobar') await aprobarPropuesta(detalle.id, { forzar, ...(forzar ? { justificacion: justificacion.trim() } : {}) });
      if (decision === 'rechazar') await rechazarPropuesta(detalle.id, motivo.trim());
      if (decision === 'duplicada') await marcarDuplicada(detalle.id, justificacion.trim());
      if (decision === 'vincular') await vincularPropuesta(detalle.id, idCandidato, justificacion.trim());
      await refrescar(detalle.id);
      justificacion = ''; motivo = ''; forzar = false;
      mensaje = 'Decisión confirmada por el servidor.';
    } catch (error) {
      errorOperacion = describirError(error);
      if (error.status === 409) {
        try { await refrescar(detalle.id); }
        catch (errorRefresco) { errorOperacion += ` ${describirError(errorRefresco)}`; }
      }
    } finally { ocupada = false; }
  }
  async function aprobarSeleccion() {
    if (ocupada || !seleccionLote.length) return;
    ocupada = true;
    errorOperacion = '';
    mensaje = '';
    try {
      const respuesta = await aprobarLote(seleccionLote, { forzar: forzarLote, ...(forzarLote ? { justificacion: justificacionLote.trim() } : {}) });
      seleccionLote = [];
      forzarLote = false;
      justificacionLote = '';
      await refrescar(detalle?.id);
      mensaje = `Lote aprobado de forma atómica. Identificador: ${respuesta.lote_aprobacion_id}.`;
    } catch (error) {
      errorOperacion = describirError(error);
      if (error.status === 409) {
        try { await refrescar(detalle?.id); }
        catch (errorRefresco) { errorOperacion += ` ${describirError(errorRefresco)}`; }
      }
    } finally { ocupada = false; }
  }
</script>

<svelte:head><title>Propuestas · Inventario TI</title><meta name="description" content="Captura manual, revisión humana y decisiones sobre propuestas de activos." /></svelte:head>

<Catalogo>
<div class="propuestas">
  <Header titulo="Propuestas" subtitulo="Revisa propuestas extraídas por OCR y borradores manuales antes de incorporarlos al inventario." />
  {#if $sesion.estado === 'cargando'}<p class="carga" role="status">Comprobando sesión…</p>
  {:else if $sesion.estado === 'error'}<p class="error" role="alert">{$sesion.error}</p>
  {:else if $sesion.estado === 'autenticada' && !encargado}<p class="error" role="alert">Esta sección está disponible únicamente para el rol encargado.</p>
  {:else if encargado}
    {#if errorOperacion}<p class="error" role="alert">{errorOperacion}</p>{/if}
    {#if mensaje}<p class="exito" role="status">{mensaje}</p>{/if}
    {#if ocupada}<p class="carga" role="status">Procesando solicitud…</p>{/if}
    {#if cargandoCatalogos}<p class="carga" role="status">Cargando categorías y ubicaciones…</p>
    {:else}
      <div class="acciones"><button on:click={nuevo} disabled={ocupada || cargando}>Nuevo borrador</button><button class="secundario" on:click={inicializar} disabled={ocupada || cargando}>Actualizar consulta y catálogos</button></div>
      <section class="listado" aria-labelledby="bandeja">
        <h2 id="bandeja">Bandeja de propuestas</h2>
        <form class="acciones filtros" on:submit|preventDefault={filtrar}><div><label for="estado">Estado</label><select id="estado" bind:value={filtroEstado}><option value="">Todos</option>{#each Object.entries(estados) as [valor, etiqueta]}<option value={valor}>{etiqueta}</option>{/each}</select></div><button disabled={ocupada || cargando}>Consultar</button></form>
        {#if cargando}<p class="carga" role="status">Cargando propuestas…</p>
        {:else if errorLista}<p class="error" role="alert">{errorLista}</p><button class="secundario" on:click={cargarLista} disabled={ocupada}>Reintentar bandeja</button>
        {:else if propuestas.length === 0}<p class="vacio" role="status">No hay propuestas para esta consulta.</p>
        {:else}
          <TablaCatalogo etiqueta="Listado de propuestas" ayudaId="ayuda-bandeja-propuestas">
            <colgroup><col class="columna-lote" /><col class="columna-equipo" /><col class="columna-proveedor" /><col span="4" /></colgroup>
            <thead><tr><th scope="col">Lote</th><th scope="col">Propuesta · equipo</th><th scope="col">Proveedor · factura</th><th scope="col">Serial</th><th scope="col">Valor</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
            <tbody>{#each propuestas as propuesta (propuesta.id)}
              <tr>
                <td><label class="check check-lote"><input type="checkbox" value={propuesta.id} bind:group={seleccionLote} disabled={ocupada || propuesta.estado !== 'en_revision'} /><span>Lote:</span><code class="identificador id-lote">{propuesta.id}</code></label><span class="origen" class:origen-ocr={propuesta.origen === 'ocr'}>{propuesta.origen === 'ocr' ? 'OCR' : 'Captura manual'}</span>{#if propuesta.origen === 'ocr' && propuesta.documento?.nombre}<span class="subdato">{propuesta.documento.nombre}</span>{/if}</td>
                <td><strong>{nombreCategoria(propuesta.categoria_id)}</strong><span class="subdato">{propuesta.datos.marca || 'Sin marca'} · {propuesta.datos.modelo || 'Sin modelo'}</span></td>
                <td>{propuesta.datos.proveedor || 'Sin proveedor'}<span class="subdato identificador">{propuesta.datos.numero_factura || 'Sin factura'}</span></td>
                <td><code class="identificador">{propuesta.datos.serial || 'Sin valor'}</code></td>
                <td class="valor-tabla">{mostrarDinero(propuesta.datos.valor_compra)}</td>
                <td><span class="estado" data-estado={propuesta.estado}>{estados[propuesta.estado] || propuesta.estado}</span></td>
                <td><button class="secundario" disabled={ocupada} on:click={() => abrir(propuesta.id)} aria-label={`Ver detalle de la propuesta ${propuesta.id}`}>Revisar</button></td>
              </tr>
            {/each}</tbody>
          </TablaCatalogo>
        {/if}
        <div class="acciones paginacion"><button class="secundario" disabled={ocupada || cargando || offset === 0} on:click={() => paginar(-1)}>Anterior</button><span>{total} propuestas · {offset + 1 > total ? 0 : offset + 1}–{Math.min(offset + limite, total)}</span><button class="secundario" disabled={ocupada || cargando || offset + limite >= total} on:click={() => paginar(1)}>Siguiente</button></div>
        <form class="lote" on:submit|preventDefault={aprobarSeleccion}>
          <div class="lote-cabecera">
            <h3>Aprobar selección ({seleccionLote.length})</h3>
            <span class="lote-conteo" class:con-seleccion={seleccionLote.length > 0}>{seleccionLote.length === 0 ? 'Sin selección' : `${seleccionLote.length} seleccionada${seleccionLote.length === 1 ? '' : 's'}`}</span>
          </div>
          <p class="lote-nota">Selecciona propuestas en revisión de esta página. El servidor valida todas y aprueba el lote en una sola transacción; si alguna falla, ninguna se aprueba.</p>
          <label class="check"><input type="checkbox" bind:checked={forzarLote} disabled={ocupada} />Forzar aprobación del lote con justificación</label>
          {#if forzarLote}
            <div class="lote-forzado" role="region" aria-label="Advertencia y justificación de aprobación forzada">
              <p class="aviso-titulo"><strong>Advertencia de aprobación forzada</strong></p>
              <p class="aviso-texto">El forzado no omite las unicidades obligatorias ni las revisiones.</p>
              <label for="justificacion-lote">Justificación del forzado de lote</label>
              <textarea id="justificacion-lote" bind:value={justificacionLote} required maxlength="4000" disabled={ocupada}></textarea>
            </div>
          {/if}
          <div class="lote-confirmacion">
            {#if seleccionLote.length > 0}
              {#if forzarLote && !justificacionLote.trim()}
                <p class="lote-resumen">{seleccionLote.length} {seleccionLote.length === 1 ? 'propuesta seleccionada' : 'propuestas seleccionadas'}. Ingresa la justificación obligatoria para habilitar la aprobación forzada.</p>
              {:else}
                <p class="lote-resumen">{seleccionLote.length} {seleccionLote.length === 1 ? 'propuesta lista' : 'propuestas listas'} para confirmación en lote{forzarLote ? ' (con aprobación forzada)' : ''}.</p>
              {/if}
            {/if}
            <button disabled={ocupada || cargando || !seleccionLote.length || formularioAbierto || (forzarLote && !justificacionLote.trim())}>Aprobar lote seleccionado</button>
          </div>
        </form>
      </section>
      {#if formularioAbierto}
        <section class="editor" aria-labelledby="titulo-formulario"><h2 id="titulo-formulario">{detalle ? 'Editar borrador' : 'Nuevo borrador manual'}</h2><p>Puedes guardar datos incompletos. Los requeridos se validan al aprobar. Cambiar un valor invalida su revisión; cambiar categoría invalida las revisiones de atributos.</p>
          <form on:submit|preventDefault={guardar}><fieldset disabled={ocupada}><legend>Datos del borrador</legend><div class="campos">
            <div><label for="categoria">Categoría · necesaria para aprobar</label><select id="categoria" bind:value={categoriaId}><option value="">Sin categoría</option>{#if categoriaId && !categorias.some((categoria) => categoria.id === categoriaId)}<option value={categoriaId}>{categoriaId} (no disponible)</option>{/if}{#each categorias as categoria (categoria.id)}<option value={categoria.id}>{categoria.codigo} · {categoria.nombre}{!categoria.activa ? ' (inactiva)' : ''}</option>{/each}</select></div>
            <div><label for="ubicacion">Ubicación · necesaria para aprobar</label><select id="ubicacion" bind:value={datos.ubicacion_id}><option value={null}>Sin ubicación</option>{#if datos.ubicacion_id && !ubicaciones.some((ubicacion) => ubicacion.id === datos.ubicacion_id)}<option value={datos.ubicacion_id}>{datos.ubicacion_id} (no disponible)</option>{/if}{#each ubicaciones as ubicacion (ubicacion.id)}<option value={ubicacion.id}>{ubicacion.codigo} · {ubicacion.nombre}{!ubicacion.activa ? ' (inactiva)' : ''}</option>{/each}</select></div>
            {#each campos as [clave, etiqueta, tipo] (clave)}<div class:ancho={clave === 'observaciones'}><label for={`dato-${clave}`}>{etiqueta}{['marca', 'modelo'].includes(clave) ? ' · necesaria para aprobar' : ''}</label>
              {#if clave === 'observaciones'}<textarea id={`dato-${clave}`} bind:value={datos[clave]} maxlength="4000"></textarea>
              {:else if tipo === 'numero'}<input id={`dato-${clave}`} type="number" min="0" step="0.01" bind:value={datos[clave]} />
              {:else if tipo === 'fecha'}<input id={`dato-${clave}`} type="date" bind:value={datos[clave]} />
              {:else}<input id={`dato-${clave}`} bind:value={datos[clave]} maxlength="255" />{/if}
              {#if clave === 'codigo_interno'}<small>Referencia para detectar duplicados. El código del activo lo genera el servidor.</small>{/if}
            </div>{/each}
          </div></fieldset>
          <fieldset disabled={ocupada}><legend>Atributos de categoría</legend>{#if !categoriaId}<p>Elige una categoría para ver su esquema.</p>{/if}<div class="campos">
            {#each Object.entries(esquema) as [clave, definicion] (clave)}<div><label for={`atributo-${clave}`}>{clave}{definicion.requerido ? ' · requerido al aprobar' : ' · opcional'}</label>
              {#if definicion.tipo === 'booleano'}<select id={`atributo-${clave}`} bind:value={atributos[clave]}><option value={null}>Sin valor</option><option value={true}>Sí</option><option value={false}>No</option></select>
              {:else if definicion.tipo === 'numero'}<input id={`atributo-${clave}`} type="number" step="any" bind:value={atributos[clave]} />
              {:else if definicion.tipo === 'fecha'}<input id={`atributo-${clave}`} type="date" bind:value={atributos[clave]} />
              {:else}<input id={`atributo-${clave}`} bind:value={atributos[clave]} />{/if}
            </div>{/each}
          </div>{#if historicos.length}<p>Atributos fuera del esquema actual: se conservarán al guardar.</p><dl>{#each historicos as [clave, valor] (clave)}<div><dt>{clave}</dt><dd>{mostrar(valor)}</dd></div>{/each}</dl>{/if}</fieldset>
          <div class="acciones"><button disabled={ocupada}>Guardar borrador</button><button type="button" class="secundario" disabled={ocupada} on:click={() => { formularioAbierto = false; }}>Cancelar edición</button></div></form>
        </section>
      {/if}
      {#if detalle && !formularioAbierto}
        <section class="editor" aria-labelledby="detalle">
          <div class="cabecera-detalle">
            <div><h2 id="detalle">Detalle de propuesta</h2><span class="identificador">{detalle.id}</span> <span class="estado" data-estado={detalle.estado}>{estados[detalle.estado]}</span></div>
            <div class="acciones">{#if !terminal && detalleVigente}<button class="secundario" on:click={editar} disabled={ocupada}>Editar borrador</button>{/if}<button class="secundario" on:click={() => abrir(detalle.id)} disabled={ocupada}>Actualizar detalle</button></div>
          </div>
          {#if !detalleVigente}<p class="aviso" role="alert">No se pudo actualizar este detalle. Usa Actualizar detalle antes de revisar o decidir nuevamente.</p>{/if}<p>{terminal ? 'Decisión terminal: esta propuesta no admite edición ni nuevas decisiones.' : 'Selecciona explícitamente los campos cuyos valores actuales has comprobado.'}</p>
          <p class="aviso">Serial, número de factura y valor de compra requieren revisión incluso sin valor. La aprobación también exige categoría, ubicación, marca, modelo, serial y los atributos requeridos válidos.</p>
          {#if detalle.estado === 'duplicada'}<p class="aviso">Revisar campos reabre esta propuesta y limpia el vínculo y las revisiones anteriores. Se requiere una nueva revisión humana.</p>{/if}
          <div class="mesa-revision" class:con-ocr={detalle.origen === 'ocr'}>
          {#if detalle.origen === 'ocr'}
            <section class="panel-ocr" aria-label="Origen y confianza OCR">
              <div class="panel-ocr-cabecera"><strong>Propuesta extraída por OCR</strong>{#if detalle.documento?.enlace}<a href={detalle.documento.enlace} target="_blank" rel="noreferrer">Abrir {detalle.documento.nombre || 'documento original'} en SharePoint</a>{:else}<span>{detalle.documento?.nombre || 'Documento de origen'}</span>{/if}</div>
              <p>La confianza es una referencia del OCR, no una aprobación. Verifica cada campo antes de revisar la propuesta. El umbral de referencia es {Math.round(UMBRAL_CONFIANZA_OCR * 100)}%.</p>
              {#if Object.keys(detalle.confianzas_campos || {}).length}
                <div class="confianzas-propuesta"><h3>Confianza por campo</h3>{#each Object.entries(detalle.confianzas_campos) as [campo, confianza] (campo)}<div class:confianza-baja={confianza < UMBRAL_CONFIANZA_OCR} class:confianza-alta={confianza >= UMBRAL_CONFIANZA_OCR}><span>{campo.replaceAll('_', ' ')}</span><meter min="0" max="1" low={UMBRAL_CONFIANZA_OCR} high={UMBRAL_CONFIANZA_OCR} optimum={1} value={confianza} aria-label={`Confianza OCR de ${campo}: ${(confianza * 100).toFixed(0)} por ciento`}></meter><strong>{(confianza * 100).toFixed(0)}%</strong><small>{confianza < UMBRAL_CONFIANZA_OCR ? 'Debajo del umbral; verifica con cuidado' : 'Sobre el umbral; requiere revisión humana'}</small></div>{/each}</div>
              {:else}<p>No hay valores de confianza para estos campos.</p>{/if}
            </section>
          {/if}
          <form class="formulario-revision" aria-labelledby="titulo-campos-revision" on:submit|preventDefault={revisar}>
            <h3 id="titulo-campos-revision">Revisión de campos</h3>
            <ul class="revisiones">
              {#each valoresRevision as [clave, etiqueta, valor] (clave)}
                {@const sinValor = valor === null || valor === undefined || valor === ''}
                {@const critico = ['serial', 'numero_factura', 'valor_compra'].includes(clave)}
                <li class:campo-critico={critico}>
                  <div><label class="check"><input type="checkbox" value={clave} bind:group={camposRevision} disabled={ocupada || terminal || !detalleVigente} />{etiqueta}</label><p class="valor" class:sin-valor={sinValor}>{sinValor ? 'Sin valor' : mostrar(valor)}</p></div>
                  <div class="vigencia">{#if detalle.revision_campos[clave]}<strong>Revisión vigente</strong><span class="identificador">{detalle.revision_campos[clave].revisado_por}</span><span>{fecha(detalle.revision_campos[clave].revisado_en)}</span>{:else}<span>Sin revisión vigente</span>{/if}</div>
                </li>
              {/each}
            </ul>
            {#if !terminal && detalleVigente}<button disabled={ocupada || !camposRevision.length}>{detalle.estado === 'duplicada' ? 'Reabrir y revisar campos seleccionados' : 'Registrar revisión de campos seleccionados'}</button>{/if}
          </form>
          </div>
          <details><summary>Trazabilidad y decisiones registradas</summary><dl>{#each ['creado_por', 'creado_en', 'actualizado_en', 'revisado_por', 'revisado_en', 'activo_creado_id', 'candidato_duplicado_id', 'activo_vinculado_id', 'justificacion_vinculacion', 'forzado', 'justificacion_forzado', 'lote_aprobacion_id', 'motivo_rechazo'] as clave}<div><dt>{clave.replaceAll('_', ' ')}</dt><dd>{mostrar(detalle[clave])}</dd></div>{/each}</dl></details>
        </section>
        <section class="editor" aria-labelledby="duplicados"><h2 id="duplicados">Posibles duplicados</h2><p>Los candidatos indican tipo e identificador. Selecciona un activo para consultar sus datos antes de vincularlo.</p>
          {#if cargandoDuplicados}<p role="status">Consultando duplicados…</p>{:else if errorDuplicados}<p class="error" role="alert">{errorDuplicados}</p><button class="secundario" on:click={cargarDuplicados} disabled={ocupada}>Reintentar duplicados</button>{:else if !duplicados.length}<p>No se encontraron candidatos en esta consulta.</p>{:else}<ul class="candidatos">{#each duplicados as candidato (`${candidato.tipo}-${candidato.id}`)}<li><span>{candidato.tipo === 'activo' ? 'Activo' : 'Propuesta'}: {candidato.id}</span>{#if candidato.tipo === 'activo'}<button class="secundario" disabled={ocupada} on:click={() => elegirCandidato(candidato.id)}>Consultar activo candidato<span class="sr-only"> {candidato.id}</span></button>{/if}</li>{/each}</ul>{/if}
          <div class="acciones"><button class="secundario" on:click={() => paginarDuplicados(-1)} disabled={ocupada || cargandoDuplicados || offsetDuplicados === 0}>Duplicados anteriores</button><span>{totalDuplicados} candidatos · desde {totalDuplicados ? offsetDuplicados + 1 : 0}</span><button class="secundario" on:click={() => paginarDuplicados(1)} disabled={ocupada || cargandoDuplicados || offsetDuplicados + limite >= totalDuplicados}>Duplicados siguientes</button></div>
          {#if errorCandidato}<p class="error" role="alert">{errorCandidato}</p>{/if}
          {#if activoCandidato}<h3>Activo candidato seleccionado</h3><dl>{#each ['id', 'codigo_interno', 'marca', 'modelo', 'serial', 'estado'] as clave}<div><dt>{clave.replaceAll('_', ' ')}</dt><dd>{mostrar(activoCandidato[clave])}</dd></div>{/each}<div><dt>Ubicación</dt><dd>{nombreUbicacion(activoCandidato.ubicacion_id)}</dd></div></dl>{/if}
        </section>
        {#if !terminal && detalleVigente}<section class="editor" aria-labelledby="decision"><h2 id="decision">Decisión humana</h2><form on:submit|preventDefault={decidir}><fieldset disabled={ocupada}><legend>Operación sobre esta propuesta</legend><label for="accion">Decisión</label><select id="accion" bind:value={decision}><option value="aprobar">Aprobar y crear activo</option><option value="rechazar">Rechazar propuesta</option><option value="duplicada">Marcar como duplicada</option><option value="vincular">Vincular con activo candidato</option></select>
          {#if decision === 'aprobar'}<p>La aprobación crea un activo. La API valida los datos, la revisión explícita y los posibles duplicados.</p><label class="check"><input type="checkbox" bind:checked={forzar} />Forzar aprobación con justificación</label>{#if forzar}<p class="aviso">El forzado no omite las unicidades obligatorias ni las revisiones.</p>{/if}{/if}
          {#if decision === 'rechazar'}<label for="motivo">Motivo del rechazo</label><textarea id="motivo" bind:value={motivo} required maxlength="4000"></textarea>{/if}
          {#if decision === 'vincular'}<p>Vincular deja la propuesta como duplicada. No fusiona datos ni crea un activo.</p><p>Activo seleccionado: {idCandidato || 'Selecciona un activo en los posibles duplicados.'}</p>{/if}
          {#if ['duplicada', 'vincular'].includes(decision) || (decision === 'aprobar' && forzar)}<label for="justificacion">Justificación</label><textarea id="justificacion" bind:value={justificacion} required maxlength="4000"></textarea>{/if}
          <button disabled={ocupada || (decision === 'vincular' && !idCandidato) || (decision === 'rechazar' && !motivo.trim()) || ((['duplicada', 'vincular'].includes(decision) || (decision === 'aprobar' && forzar)) && !justificacion.trim())}>{({ aprobar: 'Confirmar aprobación individual', rechazar: 'Confirmar rechazo', duplicada: 'Confirmar duplicada', vincular: 'Confirmar vínculo con activo' })[decision]}</button>
        </fieldset></form></section>{/if}
      {/if}
    {/if}
  {/if}
</div>
</Catalogo>

<style>
  .propuestas { min-width: 0; }
  .propuestas h2 { margin: 0 0 14px; color: var(--color-texto); font-size: 20px; font-weight: 700; }
  .propuestas h3 { margin: 0 0 8px; font-size: 16px; font-weight: 700; }
  .propuestas p { margin: 8px 0 12px; }
  .propuestas small, .vigencia { color: var(--color-texto-secundario); font-size: 14px; }
  .propuestas .acciones { align-items: end; margin-block: 14px; }
  .filtros > div { width: min(100%, 16rem); }
  .filtros select { max-width: 100%; }
  .ancho { grid-column: 1 / -1; }
  textarea { min-height: 96px; resize: vertical; }
  fieldset { min-width: 0; border: 1px solid var(--color-borde); border-radius: 8px; padding: 14px; margin-block: 14px; }
  legend { padding-inline: 6px; font-weight: 650; }
  .propuestas label.check { display: flex; gap: 8px; align-items: center; min-height: 44px; cursor: pointer; margin: 0; }
  .check input { width: 22px; height: 22px; min-height: 22px; flex-shrink: 0; accent-color: var(--color-primario); }
  .revisiones, .candidatos { list-style: none; padding: 0; margin: 12px 0; }
  .revisiones li, .candidatos li { border-bottom: 1px solid var(--color-borde); }
  .revisiones li:last-child, .candidatos li:last-child { border-bottom: 0; }
  .origen {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 5px;
    background: var(--color-lienzo);
    color: var(--color-texto-secundario);
    font-weight: 650;
  }
  .origen.origen-ocr { color: #214d7d; background: #e7effa; }
  .estado[data-estado='pendiente'] { color: #526760; background: #edf0ee; }
  .estado[data-estado='en_revision'] { color: #214d7d; background: #e7effa; }
  .estado[data-estado='duplicada'] { color: #714119; background: #fbf0dc; }
  .estado[data-estado='rechazada'] { color: #8d2633; background: #fff1f2; }
  .lote {
    margin-top: 18px;
    padding: 16px;
    border: 1px solid var(--color-borde);
    border-radius: 10px;
    background: var(--color-lienzo);
  }
  .lote-cabecera {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 8px;
  }
  .lote-cabecera h3 { margin: 0; }
  .lote-conteo {
    display: inline-block;
    padding: 3px 9px;
    border: 1px solid var(--color-borde);
    border-radius: 999px;
    background: var(--color-superficie);
    color: var(--color-texto-secundario);
    font-size: 13px;
    font-weight: 600;
  }
  .lote-conteo.con-seleccion {
    border-color: #a9d1c2;
    background: #e1eee8;
    color: var(--color-navegacion);
  }
  .lote-nota {
    margin: 0 0 10px;
    padding: 10px 12px;
    border: 1px solid var(--color-borde);
    border-left: 3px solid var(--color-primario);
    border-radius: 8px;
    background: var(--color-superficie);
    color: var(--color-texto-secundario);
    font-size: 14px;
  }
  .lote-forzado {
    margin-top: 10px;
    padding: 12px 14px;
    border: 1px solid #e4c38e;
    border-left: 4px solid #b45309;
    border-radius: 8px;
    background: #fff8e8;
  }
  .lote-forzado .aviso-titulo { margin: 0 0 4px; color: #714119; font-size: 14px; }
  .lote-forzado .aviso-texto { margin: 0 0 10px; color: #714119; font-size: 14px; }
  .lote-confirmacion {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 16px;
    margin-top: 12px;
  }
  .lote-resumen { margin: 0; color: var(--color-texto); font-size: 14px; font-weight: 600; }
  .lote-confirmacion button { margin-top: 0; }
  fieldset > button { margin-top: 12px; }

  .cabecera-detalle {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 16px;
  }
  .cabecera-detalle > div { min-width: 0; }
  .cabecera-detalle h2 { margin-bottom: 4px; }
  .cabecera-detalle .acciones { margin: 0; }
  .mesa-revision { display: grid; gap: 16px; align-items: start; margin-top: 18px; }
  .mesa-revision.con-ocr { grid-template-columns: minmax(280px, 0.78fr) minmax(0, 1.52fr); }
  .panel-ocr, .formulario-revision {
    min-width: 0;
    padding: 14px;
    border: 1px solid var(--color-borde);
    border-radius: 8px;
  }
  .panel-ocr { position: sticky; top: 16px; background: var(--fondo-suave); }
  .panel-ocr p { margin: 8px 0; line-height: 1.55; }
  .panel-ocr-cabecera { display: grid; gap: 6px; overflow-wrap: anywhere; }
  .panel-ocr a { display: inline-flex; min-height: 44px; align-items: center; color: var(--color-primario); font-weight: 650; }
  .confianzas-propuesta { display: grid; gap: 10px; margin-top: 14px; }
  .confianzas-propuesta > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) 3rem;
    align-items: center;
    gap: 4px 8px;
    padding: 8px 10px;
    border: 1px solid var(--color-borde);
    border-radius: 8px;
    background: var(--color-superficie);
    overflow-wrap: anywhere;
  }
  .confianzas-propuesta > div.confianza-baja {
    border-color: #e4c38e;
    background: #fff8e8;
  }
  .confianzas-propuesta meter {
    width: 100%;
    height: 10px;
    border-radius: 999px;
    overflow: hidden;
    background: #e5ebe8;
    accent-color: var(--color-primario);
  }
  .confianzas-propuesta meter::-webkit-meter-bar { background: #e5ebe8; border-radius: 999px; border: 0; }
  .confianzas-propuesta meter::-webkit-meter-optimum-value { background: var(--color-primario); border-radius: 999px; }
  .confianzas-propuesta meter::-webkit-meter-suboptimum-value,
  .confianzas-propuesta meter::-webkit-meter-even-less-good-value { background: #b45309; border-radius: 999px; }
  .confianzas-propuesta meter::-moz-meter-bar { background: var(--color-primario); }
  .confianzas-propuesta strong { justify-self: end; font-variant-numeric: tabular-nums; }
  .confianzas-propuesta .confianza-alta strong { color: var(--color-primario); }
  .confianzas-propuesta small { grid-column: 1 / -1; }
  .confianzas-propuesta .confianza-baja strong { color: #8a3f0b; }
  .confianzas-propuesta .confianza-baja small { color: #714119; }
  .confianzas-propuesta .confianza-baja meter { accent-color: #b45309; }
  .confianzas-propuesta .confianza-baja meter::-webkit-meter-optimum-value,
  .confianzas-propuesta .confianza-baja meter::-webkit-meter-suboptimum-value,
  .confianzas-propuesta .confianza-baja meter::-webkit-meter-even-less-good-value { background: #b45309; }
  .confianzas-propuesta .confianza-baja meter::-moz-meter-bar { background: #b45309; }

  .formulario-revision .revisiones {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .revisiones li {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--color-borde);
    border-radius: 8px;
    background: var(--color-superficie);
  }
  .revisiones li:last-child { border-bottom: 1px solid var(--color-borde); }
  .revisiones li.campo-critico {
    border-left: 3px solid #b45309;
    background: #fffdf8;
  }
  .revisiones .valor { margin: 2px 0 0 30px; white-space: pre-wrap; }
  .sin-valor {
    display: inline-block;
    padding: 2px 8px;
    border: 1px solid #e2c89f;
    border-radius: 6px;
    background: #fff8e8;
    color: #714119;
    font-size: 13px;
    font-weight: 600;
  }
  .vigencia { display: grid; gap: 2px; padding-left: 30px; }
  .vigencia strong { color: var(--color-primario); }
  .candidatos li { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; justify-content: space-between; padding: 10px 0; }
  dl > div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--color-borde); }
  dt { color: var(--color-texto-secundario); font-weight: 600; overflow-wrap: anywhere; }
  dd { margin: 0; }
  details { margin-top: 14px; }
  summary { min-height: 44px; cursor: pointer; padding: 10px 0; color: var(--color-primario); font-weight: 650; }
  .aviso { padding: 12px 14px; border: 1px solid #e9d5b0; border-radius: 8px; color: #654b16; background: #fff8e8; }
  .identificador { font-family: ui-monospace, Consolas, monospace; font-size: 13px; }
  .identificador, dd, .vigencia, .candidatos, .valor, .exito, .error { overflow-wrap: anywhere; }

  .propuestas :focus-visible { outline: 3px solid #168579; outline-offset: 3px; }
  @media (max-width: 1100px) {
    .mesa-revision.con-ocr { grid-template-columns: minmax(0, 1fr); }
    .panel-ocr { position: static; }
  }
  @media (max-width: 780px) {
    .formulario-revision .revisiones { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 640px) {
    .vigencia { padding-left: 30px; }
    .revisiones .valor { margin-left: 30px; }
    .lote-confirmacion { align-items: stretch; }
    dl > div { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  }
  .propuestas { color: var(--ink); }
  .propuestas h2 { color: var(--ink); font: 600 15px/1.25 var(--display); }
  .propuestas h3 { color: var(--ink); font: 600 13px/1.3 var(--display); }
  .propuestas p { color: var(--muted); font-size: 12px; line-height: 1.5; }
  .propuestas small, .vigencia { color: var(--dim-text); font-size: 11px; }
  .propuestas .acciones { gap: 8px; }
  .propuestas .listado { display: grid; gap: 12px; }
  .propuestas .listado > h2 { margin: 0; }
  .filtros { display: flex; align-items: end; gap: 10px; margin: 0; }
  .filtros > div { width: min(100%, 14rem); }
  .propuestas :global(.tabla) { --ancho-minimo-tabla: 68rem; }
  .propuestas :global(.tabla table) { table-layout: fixed; }
  .propuestas :global(.tabla th), .propuestas :global(.tabla td) { vertical-align: middle; }
  .columna-lote { width: 13rem; }
  .columna-equipo { width: 17rem; }
  .columna-proveedor { width: 14rem; }
  .check-lote { display: grid; grid-template-columns: 16px minmax(0, 1fr); align-items: center; column-gap: 6px; row-gap: 2px; min-height: 30px; margin: 0 0 5px; color: var(--muted); font: 400 10px var(--mono); }
  .check-lote input { grid-column: 1; grid-row: 1 / 3; width: 16px; height: 16px; min-height: 16px; accent-color: var(--accent); }
  .check-lote .id-lote { grid-column: 2; white-space: normal; word-break: break-word; }
  .identificador { color: var(--muted); font: 400 10px var(--mono); overflow-wrap: anywhere; }
  .subdato { display: block; margin-top: 3px; color: var(--dim-text); font-size: 10px; overflow-wrap: anywhere; }
  .valor-tabla { color: var(--ink) !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .origen {
    display: inline-flex;
    padding: 2px 6px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    color: var(--muted);
    background: var(--raised);
    font: 500 9px var(--mono);
    letter-spacing: .03em;
    text-transform: uppercase;
  }
  .origen.origen-ocr { color: var(--info); border-color: color-mix(in srgb, var(--info) 45%, var(--line)); background: color-mix(in srgb, var(--info) 10%, var(--panel)); }
  .estado[data-estado='pendiente'] { color: var(--warn); background: color-mix(in srgb, var(--warn) 11%, var(--panel)); }
  .estado[data-estado='en_revision'] { color: var(--info); background: color-mix(in srgb, var(--info) 11%, var(--panel)); }
  .estado[data-estado='duplicada'] { color: var(--move); background: color-mix(in srgb, var(--move) 11%, var(--panel)); }
  .estado[data-estado='aprobada'] { color: var(--ok); background: color-mix(in srgb, var(--ok) 11%, var(--panel)); }
  .estado[data-estado='rechazada'] { color: var(--bad); background: color-mix(in srgb, var(--bad) 11%, var(--panel)); }
  .lote {
    margin-top: 0;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: var(--panel);
  }
  .lote-cabecera { margin-bottom: 8px; }
  .lote-cabecera h3 { margin: 0; }
  .lote-conteo { padding: 2px 7px; border-color: var(--line-2); border-radius: 3px; color: var(--muted); background: var(--raised); font: 400 10px var(--mono); }
  .lote-conteo.con-seleccion { border-color: var(--accent); color: var(--accent-text); background: color-mix(in srgb, var(--accent) 10%, var(--panel)); }
  .lote-nota { margin: 0 0 10px; padding: 9px 10px; border: 1px solid var(--line); border-radius: 4px; color: var(--muted); background: var(--raised); font-size: 11px; }
  .lote-forzado { border: 1px solid color-mix(in srgb, var(--warn) 45%, var(--line)); border-radius: 4px; background: color-mix(in srgb, var(--warn) 9%, var(--panel)); }
  .lote-forzado .aviso-titulo, .lote-forzado .aviso-texto { color: var(--warn); font-size: 11px; }
  .lote-resumen { color: var(--ink); font-size: 11px; }
  .cabecera-detalle { align-items: start; }
  .cabecera-detalle .acciones { margin: 0; }
  .mesa-revision { grid-template-columns: minmax(17rem, .78fr) minmax(0, 1.5fr); gap: 12px; margin-top: 14px; }
  .panel-ocr, .formulario-revision { padding: 12px; border: 1px solid var(--line); border-radius: 5px; background: var(--panel); }
  .panel-ocr { position: sticky; top: 12px; background: var(--raised); }
  .panel-ocr p { margin: 8px 0; }
  .panel-ocr-cabecera { color: var(--ink); font-size: 12px; }
  .panel-ocr a { min-height: 36px; color: var(--accent-text); font-size: 11px; }
  .confianzas-propuesta { gap: 6px; margin-top: 10px; }
  .confianzas-propuesta > div { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) 2.6rem; gap: 4px 7px; padding: 7px; border: 1px solid var(--line); border-radius: 4px; background: var(--panel); color: var(--muted); font-size: 10px; }
  .confianzas-propuesta > div.confianza-baja { border-color: color-mix(in srgb, var(--warn) 45%, var(--line)); background: color-mix(in srgb, var(--warn) 8%, var(--panel)); }
  .confianzas-propuesta meter { height: 8px; border-radius: 2px; background: var(--line); accent-color: var(--ok); }
  .confianzas-propuesta meter::-webkit-meter-bar { background: var(--line); }
  .confianzas-propuesta meter::-webkit-meter-optimum-value { background: var(--ok); }
  .confianzas-propuesta meter::-webkit-meter-suboptimum-value, .confianzas-propuesta meter::-webkit-meter-even-less-good-value { background: var(--warn); }
  .confianzas-propuesta .confianza-alta strong { color: var(--ok); }
  .confianzas-propuesta .confianza-baja strong, .confianzas-propuesta .confianza-baja small { color: var(--warn); }
  .formulario-revision .revisiones { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .revisiones li { gap: 7px; padding: 9px; border: 1px solid var(--line); border-radius: 4px; background: var(--raised); }
  .revisiones li.campo-critico { border: 1px solid color-mix(in srgb, var(--warn) 52%, var(--line)); background: color-mix(in srgb, var(--warn) 8%, var(--panel)); }
  .revisiones .valor { margin: 3px 0 0 25px; color: var(--ink); font-size: 11px; }
  .sin-valor { padding: 2px 5px; border: 1px solid color-mix(in srgb, var(--warn) 45%, var(--line)); border-radius: 3px; color: var(--warn); background: color-mix(in srgb, var(--warn) 9%, var(--panel)); font-size: 10px; }
  .vigencia { padding-left: 25px; font-size: 10px; }
  .vigencia strong { color: var(--ok); }
  .candidatos li { padding: 8px 0; border-color: var(--line); color: var(--muted); font-size: 11px; }
  .propuestas dl { gap: 1px; border-color: var(--line); border-radius: 4px; background: var(--line); }
  .propuestas dl > div { padding: 8px; border: 0; background: var(--raised); }
  .propuestas dt { color: var(--dim-text); font: 500 9px var(--mono); text-transform: uppercase; }
  .propuestas dd { margin: 4px 0 0; color: var(--ink); font-size: 11px; }
  .propuestas details { margin-top: 10px; border-top: 1px solid var(--line); }
  .propuestas summary { min-height: 34px; padding: 8px 0; color: var(--accent-text); font-size: 11px; }
  .aviso { padding: 9px 10px; border: 1px solid color-mix(in srgb, var(--warn) 45%, var(--line)); border-radius: 4px; color: var(--warn); background: color-mix(in srgb, var(--warn) 8%, var(--panel)); font-size: 11px; }
  .propuestas :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  @media (max-width: 1100px) {
    .mesa-revision.con-ocr { grid-template-columns: minmax(0, 1fr); }
    .panel-ocr { position: static; }
  }
  @media (max-width: 780px) { .formulario-revision .revisiones { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 640px) {
    .filtros { align-items: stretch; flex-direction: column; }
    .filtros > div { width: 100%; }
    .lote-confirmacion { align-items: stretch; }
    .propuestas dl > div { grid-template-columns: minmax(0, 1fr); gap: 4px; }
    .vigencia { padding-left: 25px; }
    .revisiones .valor { margin-left: 25px; }
  }
</style>
