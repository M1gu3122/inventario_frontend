<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import { listarActivos, obtenerActivo, crearActivo, actualizarActivo } from '#lib/services/api_activos.js';
  import { obtenerTodosCategorias } from '#lib/services/api_categorias.js';
  import { obtenerTodosUbicaciones } from '#lib/services/api_ubicaciones.js';
  import { obtenerTodosAreas } from '#lib/services/api_areas.js';
  import { obtenerTodosSedes } from '#lib/services/api_sedes.js';

  import { obtenerTodosEmpleados } from '#lib/services/api_empleados.js';
  import { listarMovimientos, registrarMovimiento } from '#lib/services/api_movimientos.js';

  const sesion = getContext('sesion');
  let drawer;
  let elementoDisparadorDrawer = null;
  let columnas = { categoria: true, ubicacion: true, estado: true };
  const estados = [
    { valor: 'disponible', etiqueta: 'Disponible' },
    { valor: 'asignado', etiqueta: 'Asignado' },
    { valor: 'en mantenimiento', etiqueta: 'En mantenimiento' },
    { valor: 'en traslado', etiqueta: 'En traslado' },
    { valor: 'de baja', etiqueta: 'De baja' }
  ];
  let seleccionado = null;
  let movimientos = [];
  let empleados = [];
  let paginaHistorial = 0;
  let totalHistorial = 0;
  let cargandoHistorial = false;
  let enviandoMovimiento = false;
  let errorCiclo = '';
  let exitoCiclo = '';
  let accion = '';
  let datosMovimiento = {};
  let referenciaAbierta = null;
  $: operador = encargado || Boolean($sesion.usuario?.roles.includes('tecnico'));
  $: if (drawer) {
    if (seleccionado && !drawer.open) drawer.showModal();
    else if (!seleccionado && drawer.open) drawer.close();
  }
  $: empleadosElegibles = empleados.filter((empleado) => empleado.activo && empleado.ubicacion_id === seleccionado?.ubicacion_id);
  $: accionesDisponibles = !operador || !seleccionado ? [] : seleccionado.estado === 'disponible'
    ? ['asignaciones', 'traslados', 'mantenimientos', ...(encargado ? ['bajas'] : [])]
    : seleccionado.estado === 'asignado' ? ['devoluciones', 'mantenimientos']
    : referenciaAbierta && seleccionado.estado === 'en traslado' ? ['confirmacion']
    : referenciaAbierta && seleccionado.estado === 'en mantenimiento' ? ['cierre'] : [];
  const etiquetasAccion = { asignaciones: 'Asignar', devoluciones: 'Devolver', traslados: 'Solicitar traslado', confirmacion: 'Confirmar traslado', mantenimientos: 'Abrir mantenimiento', cierre: 'Cerrar mantenimiento', bajas: 'Dar de baja' };

  function describirErrorCiclo(error) {
    const mensajes = { 401: 'Sesión vencida. Inicia sesión de nuevo.', 403: 'No tienes permiso para esta operación.', 409: 'Conflicto: el activo cambió o la operación no es válida. Consulta su estado actualizado.', 422: 'Revisa los datos del formulario.' };
    if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' });
    return [mensajes[error.status], error.message].filter(Boolean).join(' ');
  }

  async function consultarHistorial() {
    cargandoHistorial = true;
    errorCiclo = '';
    try {
      const pagina = await listarMovimientos(seleccionado.id, paginaHistorial, 10);
      movimientos = pagina.items;
      totalHistorial = pagina.total;
    } catch (error) {
      movimientos = [];
      errorCiclo = describirErrorCiclo(error);
    } finally { cargandoHistorial = false; }
  }

  async function abrirCiclo(id, disparador = null) {
    if (cargandoHistorial || enviandoMovimiento) return;
    if (disparador) elementoDisparadorDrawer = disparador;
    cargandoHistorial = true;
    errorCiclo = '';
    exitoCiclo = '';
    accion = '';
    seleccionado = null;
    movimientos = [];
    totalHistorial = 0;
    referenciaAbierta = null;
    try {
      seleccionado = await obtenerActivo(id);
      paginaHistorial = 0;
      const pagina = await listarMovimientos(id, 0, 10);
      movimientos = pagina.items;
      totalHistorial = pagina.total;
      const ultimo = movimientos[0];
      if (seleccionado.estado === 'en traslado' && ultimo?.estado_nuevo === 'en traslado') referenciaAbierta = ultimo.traslado_id;
      if (seleccionado.estado === 'en mantenimiento' && ultimo?.estado_nuevo === 'en mantenimiento') referenciaAbierta = ultimo.mantenimiento_id;
    } catch (error) { errorCiclo = describirErrorCiclo(error); }
    finally { cargandoHistorial = false; }
  }

  async function elegirAccion(valor) {
    accion = valor;
    datosMovimiento = { tipo: 'preventivo', costo: '0' };
    errorCiclo = '';
    exitoCiclo = '';
    if (valor === 'asignaciones') {
      cargandoHistorial = true;
      try { empleados = await obtenerTodosEmpleados(); }
      catch (error) { errorCiclo = describirErrorCiclo(error); accion = ''; }
      finally { cargandoHistorial = false; }
    }
  }

  async function enviarMovimiento(evento) {
    evento.preventDefault();
    if (enviandoMovimiento || !accionesDisponibles.includes(accion)) return;
    enviandoMovimiento = true;
    errorCiclo = '';
    exitoCiclo = '';
    try {
      let datos = { observacion: datosMovimiento.observacion?.trim() };
      if (accion === 'asignaciones') datos.empleado_id = datosMovimiento.empleado_id;
      if (accion === 'traslados') datos.ubicacion_destino_id = datosMovimiento.ubicacion_destino_id;
      if (accion === 'bajas') datos = { motivo: datosMovimiento.motivo.trim(), fecha_baja: datosMovimiento.fecha_baja };
      if (accion === 'cierre') datos.fecha_cierre = new Date(datosMovimiento.fecha_cierre).toISOString();
      if (accion === 'mantenimientos') {
        if (!datosMovimiento.proveedor?.trim() && !datosMovimiento.tecnico?.trim()) throw new Error('Indica proveedor o técnico.');
        datos = { ...datos, tipo: datosMovimiento.tipo, descripcion: datosMovimiento.descripcion.trim(), fecha_inicio: new Date(datosMovimiento.fecha_inicio).toISOString(), proveedor: datosMovimiento.proveedor?.trim() || null, tecnico: datosMovimiento.tecnico?.trim() || null, costo: datosMovimiento.costo, proximo_mantenimiento: datosMovimiento.proximo_mantenimiento || null, referencia_documental: datosMovimiento.referencia_documental?.trim() || null };
      }
      await registrarMovimiento(seleccionado.id, accion, datos, referenciaAbierta);
      accion = '';
      seleccionado = await obtenerActivo(seleccionado.id);
      paginaHistorial = 0;
      const pagina = await listarMovimientos(seleccionado.id, 0, 10);
      movimientos = pagina.items;
      totalHistorial = pagina.total;
      referenciaAbierta = seleccionado.estado === 'en traslado' ? movimientos[0]?.traslado_id : seleccionado.estado === 'en mantenimiento' ? movimientos[0]?.mantenimiento_id : null;
      await cargar();
      exitoCiclo = 'Operación confirmada por el servidor.';
    } catch (error) {
      errorCiclo = describirErrorCiclo(error);
      if (error.status === 409) {
        try {
          seleccionado = await obtenerActivo(seleccionado.id);
          paginaHistorial = 0;
          const pagina = await listarMovimientos(seleccionado.id, 0, 10);
          movimientos = pagina.items;
          totalHistorial = pagina.total;
          referenciaAbierta = seleccionado.estado === 'en traslado' ? movimientos[0]?.traslado_id : seleccionado.estado === 'en mantenimiento' ? movimientos[0]?.mantenimiento_id : null;
          if (!accionesDisponibles.includes(accion)) accion = '';
          await cargar();
        } catch (errorRefresco) { errorCiclo += ` ${describirErrorCiclo(errorRefresco)}`; }
      }
    }
    finally { enviandoMovimiento = false; }
  }

  async function paginarHistorial(paso) {
    paginaHistorial = Math.max(0, paginaHistorial + paso * 10);
    await consultarHistorial();
  }

  let montada = false;
  let inicializada = false;
  let activos = [];
  let categorias = [];
  let ubicaciones = [];
  let areas = [];
  let sedes = [];
  let cargando = true;
  let cargandoCatalogos = true;
  let guardando = false;
  let errorOperacion = '';
  let mensaje = '';
  let filtroCategoria = '';
  let filtroEstado = '';
  let filtroCategoriaAplicado = '';
  let filtroEstadoAplicado = '';
  let offset = 0;
  let total = 0;
  const limite = 20;
  let idEditando = null;
  let codigoInterno = '';
  let categoriaId = '';
  let ubicacionId = '';
  let marca = '';
  let modelo = '';
  let serial = '';
  let codigoExterno = '';
  let proveedor = '';
  let numeroFactura = '';
  let valorCompra = '';
  let fechaAdquisicion = '';
  let observaciones = '';
  let atributos = {};
  $: encargado = Boolean($sesion.usuario?.roles.includes('encargado'));
  $: categoriaSeleccionada = categorias.find((registro) => registro.id === categoriaId);
  $: esquemaCampos = categoriaSeleccionada?.esquema_campos || {};
  $: camposDinamicos = Object.entries(esquemaCampos);
  $: atributosHistoricos = Object.entries(atributos).filter(([clave]) => !(clave in esquemaCampos));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && !inicializada) {
    inicializada = true;
    cargarInicial();
  }
  onMount(() => { montada = true; });

  function informarError(error) {
    errorOperacion = error.message;
    if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' });
  }

  function nombreCategoria(id) {
    const categoria = categorias.find((registro) => registro.id === id);
    return categoria ? `${categoria.codigo} · ${categoria.nombre}` : 'Categoría no disponible';
  }

  function nombreUbicacion(id) {
    const ubicacion = ubicaciones.find((registro) => registro.id === id);
    const area = areas.find((registro) => registro.id === ubicacion?.area_id);
    const sede = sedes.find((registro) => registro.id === area?.sede_id);
    return ubicacion
      ? `${sede?.nombre || 'Sede no disponible'} / ${area?.nombre || 'Área no disponible'} / ${ubicacion.nombre}`
      : 'Ubicación no disponible';
  }

  function limpiarFormulario() {
    idEditando = null;
    codigoInterno = '';
    categoriaId = '';
    ubicacionId = '';
    marca = '';
    modelo = '';
    serial = '';
    codigoExterno = '';
    proveedor = '';
    numeroFactura = '';
    valorCompra = '';
    fechaAdquisicion = '';
    observaciones = '';
    atributos = {};
  }

  function cambiarCategoria(evento) {
    categoriaId = evento.currentTarget.value;
    atributos = {};
  }

  async function cargarInicial() {
    cargandoCatalogos = true;
    try {
      [categorias, ubicaciones, areas, sedes] = await Promise.all([
        obtenerTodosCategorias(),
        obtenerTodosUbicaciones(),
        obtenerTodosAreas(),
        obtenerTodosSedes()
      ]);
      await cargar();
    } catch (error) {
      informarError(error);
      cargando = false;
    } finally {
      cargandoCatalogos = false;
    }
  }

  async function cargar() {
    cargando = true;
    errorOperacion = '';
    try {
      const pagina = await listarActivos({
        categoria: filtroCategoria,
        estado: filtroEstado,
        offset,
        limit: limite
      });
      activos = pagina.items;
      total = pagina.total;
    } catch (error) {
      informarError(error);
    } finally {
      cargando = false;
    }
  }

  async function prepararEdicion(id) {
    guardando = true;
    errorOperacion = '';
    mensaje = '';
    try {
      const activo = await obtenerActivo(id);
      idEditando = activo.id;
      codigoInterno = activo.codigo_interno;
      categoriaId = activo.categoria_id;
      ubicacionId = activo.ubicacion_id;
      marca = activo.marca;
      modelo = activo.modelo;
      serial = activo.serial;
      codigoExterno = activo.codigo_externo || '';
      proveedor = activo.proveedor || '';
      numeroFactura = activo.numero_factura || '';
      valorCompra = activo.valor_compra || '';
      fechaAdquisicion = activo.fecha_adquisicion || '';
      observaciones = activo.observaciones || '';
      atributos = { ...activo.atributos };
    } catch (error) {
      informarError(error);
    } finally {
      guardando = false;
    }
  }

  function datosFormulario() {
    const datos = {
      ubicacion_id: ubicacionId,
      marca: marca.trim(),
      modelo: modelo.trim(),
      serial: serial.trim().toUpperCase(),
      codigo_externo: codigoExterno.trim() || null,
      proveedor: proveedor.trim() || null,
      numero_factura: numeroFactura.trim() || null,
      valor_compra: valorCompra.trim() || null,
      fecha_adquisicion: fechaAdquisicion || null,
      observaciones: observaciones.trim() || null,
      atributos: { ...atributos }
    };
    for (const [clave] of camposDinamicos) {
      if (datos.atributos[clave] === '') datos.atributos[clave] = null;
    }
    if (idEditando === null) datos.categoria_id = categoriaId;
    return datos;
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    guardando = true;
    errorOperacion = '';
    mensaje = '';
    try {
      const datos = datosFormulario();
      if (idEditando === null) await crearActivo(datos);
      else await actualizarActivo(idEditando, datos);
      mensaje = idEditando === null ? 'Activo registrado correctamente.' : 'Activo actualizado correctamente.';
      limpiarFormulario();
      await cargar();
    } catch (error) {
      informarError(error);
    } finally {
      guardando = false;
    }
  }

  async function filtrar(evento) {
    evento.preventDefault();
    offset = 0;
    filtroCategoriaAplicado = filtroCategoria;
    filtroEstadoAplicado = filtroEstado;
    await cargar();
  }

  async function quitarFiltro(clave) {
    if (clave === 'categoria') filtroCategoria = filtroCategoriaAplicado = '';
    if (clave === 'estado') filtroEstado = filtroEstadoAplicado = '';
    offset = 0;
    await cargar();
  }

  async function cambiarPagina(paso) {
    offset = Math.max(0, offset + paso * limite);
    await cargar();
  }

  function mostrarAtributo(valor) {
    return typeof valor === 'string' ? valor : JSON.stringify(valor);
  }
</script>

<svelte:head>
  <title>Activos · Inventario TI</title>
  <meta name="description" content="Consulta y administra los activos tecnológicos del inventario." />
</svelte:head>

<Catalogo>
  <div class="pagina-activos">
  <Header titulo="Activos" subtitulo="Consulta los activos registrados y revisa su ubicación y estado." />
  {#if $sesion.estado === 'error'}<p class="error" role="alert">{$sesion.error}</p>{/if}
  {#if $sesion.estado === 'autenticada'}
    <section class="listado consulta" aria-label="Consulta de activos">
    <div class="listado-heading"><div><h2 id="titulo-consulta">Listado</h2><span>{total} registros · {activos.length} en esta página</span></div>
      <details class="column-picker"><summary>Columnas</summary><fieldset><legend>Columnas visibles</legend>
        <label><input type="checkbox" bind:checked={columnas.categoria} /> Categoría</label>
        <label><input type="checkbox" bind:checked={columnas.ubicacion} /> Ubicación</label>
        <label><input type="checkbox" bind:checked={columnas.estado} /> Estado</label>
      </fieldset></details>
    </div>
    <form class="barra" on:submit={filtrar}>
      <div>
        <label for="filtro-categoria">Filtrar categoría</label>
        <select id="filtro-categoria" bind:value={filtroCategoria}>
          <option value="">Todas las categorías</option>
          {#each categorias as categoria (categoria.id)}
            <option value={categoria.id}>{categoria.codigo} · {categoria.nombre}</option>
          {/each}
        </select>
      </div>
      <div>
        <label for="filtro-estado">Filtrar estado</label>
        <select id="filtro-estado" bind:value={filtroEstado}>
          <option value="">Todos los estados</option>
          {#each estados as estado (estado.valor)}
            <option value={estado.valor}>{estado.etiqueta}</option>
          {/each}
        </select>
      </div>
      <button type="submit" disabled={cargando || guardando}>Consultar</button>
    </form>
    {#if filtroCategoriaAplicado || filtroEstadoAplicado}<div class="filter-chips" aria-label="Filtros activos">
      {#if filtroCategoriaAplicado}<button type="button" class="filter-chip" on:click={() => quitarFiltro('categoria')}>{nombreCategoria(filtroCategoriaAplicado)} <span aria-hidden="true">×</span><span class="solo-lectores">Quitar filtro de categoría</span></button>{/if}
      {#if filtroEstadoAplicado}<button type="button" class="filter-chip" on:click={() => quitarFiltro('estado')}>{estados.find(({ valor }) => valor === filtroEstadoAplicado)?.etiqueta} <span aria-hidden="true">×</span><span class="solo-lectores">Quitar filtro de estado</span></button>{/if}
    </div>{/if}

    {#if errorOperacion}<p class="error" role="alert">{errorOperacion}</p>{/if}
    {#if mensaje}<p class="exito" role="status">{mensaje}</p>{/if}
    {#if !operador}<p class="solo-lectura">Consulta de solo lectura. El encargado de inventario administra los registros.</p>{/if}

    {#if cargandoCatalogos}
      <p class="carga" role="status">Cargando categorías y ubicaciones…</p>
    {:else if cargando}
      <p class="carga" role="status">Cargando activos…</p>
    {:else if !errorOperacion && activos.length === 0}
      <div class="vacio" role="status"><strong>No hay activos para esta consulta.</strong><p>Prueba con otra categoría o estado.</p>{encargado ? ' Puedes registrar uno en el formulario.' : ''}</div>
    {:else if activos.length}
      <TablaCatalogo etiqueta="Listado de activos" ayudaId="ayuda-tabla">
          <caption class="solo-lectores">Activos registrados: identificación, categoría, ubicación y estado actual</caption>
          <colgroup><col class="ancho-codigo" /><col class="ancho-identidad" /><col class="ancho-acciones" />
            {#if columnas.categoria}<col />{/if}{#if columnas.ubicacion}<col />{/if}{#if columnas.estado}<col />{/if}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Código interno</th><th scope="col">Activo</th><th scope="col">Acciones</th>
              {#if columnas.categoria}<th scope="col">Categoría</th>{/if}{#if columnas.ubicacion}<th scope="col">Ubicación</th>{/if}{#if columnas.estado}<th scope="col">Estado</th>{/if}
            </tr>
          </thead>
          <tbody>
            {#each activos as activo (activo.id)}
              <tr>
                <td class="columna-codigo"><code>{activo.codigo_interno}</code></td>
                <td class="columna-identidad"><strong>{activo.marca} {activo.modelo}</strong><span class="serial">Serial: <code>{activo.serial}</code></span></td>
                <td>
                  <div class="acciones acciones-fila">
                    <button class="secundario" disabled={cargandoHistorial || enviandoMovimiento} on:click={(evento) => abrirCiclo(activo.id, evento.currentTarget)} aria-label={`Ciclo de vida ${activo.codigo_interno}`}>Ciclo de vida</button>
                    {#if encargado}
                      <button class="secundario" on:click={() => prepararEdicion(activo.id)} disabled={guardando} aria-label={`Editar ${activo.codigo_interno}`}>Editar</button>
                    {/if}
                  </div>
                </td>
                {#if columnas.categoria}<td>{nombreCategoria(activo.categoria_id)}</td>{/if}
                {#if columnas.ubicacion}<td>{nombreUbicacion(activo.ubicacion_id)}</td>{/if}
                {#if columnas.estado}<td><span class="estado" class:inactivo={activo.estado === 'de baja'} data-estado={activo.estado}>{activo.estado}</span></td>{/if}
              </tr>
            {/each}
          </tbody>
      </TablaCatalogo>
    {/if}

    <nav class="paginacion" aria-label="Páginas del listado de activos">
      <span aria-live="polite">{total} activos · Página {Math.floor(offset / limite) + 1}</span>
      <div class="acciones">
        <button class="secundario" disabled={!offset || cargando} on:click={() => cambiarPagina(-1)}>Anterior</button>
        <button class="secundario" disabled={offset + limite >= total || cargando} on:click={() => cambiarPagina(1)}>Siguiente</button>
      </div>
    </nav>
    </section>

    {#if cargandoHistorial && !seleccionado}<p class="carga" role="status">Cargando ciclo de vida…</p>{/if}
    {#if errorCiclo && !seleccionado}<p class="error" role="alert">{errorCiclo}</p>{/if}
    <dialog class="drawer-activo" bind:this={drawer} aria-labelledby="titulo-ciclo" on:cancel|preventDefault={() => { seleccionado = null; accion = ''; }} on:close={() => elementoDisparadorDrawer?.focus({ preventScroll: true })}>
    {#if seleccionado}
      <header class="drawer-heading"><div><span class="drawer-kicker">Ficha de activo</span><h2 id="titulo-ciclo">Ciclo de vida · {seleccionado.codigo_interno}</h2><p>{seleccionado.marca} {seleccionado.modelo}</p></div><button type="button" class="secundario cerrar-drawer" aria-label="Cerrar detalle del activo" on:click={() => { seleccionado = null; accion = ''; }}>Cerrar</button></header>
      <div class="drawer-body" aria-busy={cargandoHistorial || enviandoMovimiento}>
        <section class="drawer-summary" aria-label="Datos del activo">
          <div><span>Estado</span><strong>Estado: <span class="estado" class:inactivo={seleccionado.estado === 'de baja'} data-estado={seleccionado.estado}>{seleccionado.estado}</span></strong></div>
          <div><span>Categoría</span><strong>{nombreCategoria(seleccionado.categoria_id)}</strong></div>
          <div><span>Ubicación</span><strong>Ubicación confirmada: {nombreUbicacion(seleccionado.ubicacion_id)}</strong></div>
          <div><span>Serial</span><code>{seleccionado.serial}</code></div>
        </section>
        <div class="ciclo">
        <section class="bloque-ciclo" aria-labelledby="titulo-situacion-activo">
          <h3 id="titulo-situacion-activo">Situación actual</h3>
          <p class="ayuda contexto-ciclo">Para cambiar la ubicación de un empleado: devuelve sus activos, cambia su ubicación sin asignaciones activas, traslada y confirma cada activo disponible y vuelve a asignarlo. Un traslado abierto conserva el origen; el cierre de mantenimiento restaura el estado previo.</p>
        </section>
        {#if errorCiclo || exitoCiclo}
          <div class="mensajes-ciclo">
            {#if errorCiclo}<p class="error" role="alert">{errorCiclo}</p>{/if}
            {#if exitoCiclo}<p class="exito" role="status">{exitoCiclo}</p>{/if}
          </div>
        {/if}
        {#if accionesDisponibles.length || accion}
        <section class="bloque-ciclo" aria-labelledby="titulo-operaciones-activo">
          <h3 id="titulo-operaciones-activo">Operaciones permitidas</h3>
          <div class="acciones acciones-ciclo">
            {#each accionesDisponibles as valor}
              <button type="button" class="secundario" disabled={enviandoMovimiento || cargandoHistorial} on:click={() => elegirAccion(valor)}>{etiquetasAccion[valor]}</button>
            {/each}
          </div>
          {#if accion}
            <form class="formulario-ciclo" on:submit={enviarMovimiento}>
              <h4>{etiquetasAccion[accion]}</h4>
              <fieldset disabled={enviandoMovimiento || cargandoHistorial}>
                {#if accion === 'asignaciones'}
                  <label for="empleado-movimiento">Empleado activo en la misma ubicación confirmada</label>
                  <select id="empleado-movimiento" bind:value={datosMovimiento.empleado_id} required><option value="">Selecciona un empleado</option>{#each empleadosElegibles as empleado}<option value={empleado.id}>{empleado.nombre_completo}</option>{/each}</select>
                  {#if !empleadosElegibles.length}<p class="ayuda">No hay empleados activos en esta ubicación. No se realiza reubicación implícita.</p>{/if}
                {:else if accion === 'traslados'}
                  <label for="destino-movimiento">Ubicación de destino</label><select id="destino-movimiento" bind:value={datosMovimiento.ubicacion_destino_id} required><option value="">Selecciona destino</option>{#each ubicaciones.filter((ubicacion) => ubicacion.activa && ubicacion.id !== seleccionado.ubicacion_id) as ubicacion}<option value={ubicacion.id}>{nombreUbicacion(ubicacion.id)}</option>{/each}</select>
                {:else if accion === 'mantenimientos'}
                  <label for="tipo-mantenimiento">Tipo de mantenimiento</label><select id="tipo-mantenimiento" bind:value={datosMovimiento.tipo}><option value="preventivo">Preventivo</option><option value="correctivo">Correctivo</option></select>
                  <label for="descripcion-mantenimiento">Descripción del mantenimiento</label><textarea id="descripcion-mantenimiento" bind:value={datosMovimiento.descripcion} required maxlength="4000"></textarea>
                  <label for="inicio-mantenimiento">Fecha de inicio (hora local)</label><input id="inicio-mantenimiento" type="datetime-local" bind:value={datosMovimiento.fecha_inicio} required />
                  <label for="proveedor-mantenimiento">Proveedor de mantenimiento</label><input id="proveedor-mantenimiento" bind:value={datosMovimiento.proveedor} maxlength="255" />
                  <label for="tecnico-mantenimiento">Técnico de mantenimiento</label><input id="tecnico-mantenimiento" bind:value={datosMovimiento.tecnico} maxlength="255" />
                  <p class="ayuda">Indica al menos proveedor o técnico. Las horas locales se envían con zona horaria.</p>
                  <label for="costo-mantenimiento">Costo</label><input id="costo-mantenimiento" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" bind:value={datosMovimiento.costo} required />
                  <label for="proximo-mantenimiento">Próximo mantenimiento (opcional)</label><input id="proximo-mantenimiento" type="date" bind:value={datosMovimiento.proximo_mantenimiento} />
                  <label for="referencia-mantenimiento">Referencia documental (opcional)</label><input id="referencia-mantenimiento" bind:value={datosMovimiento.referencia_documental} maxlength="4000" />
                {:else if accion === 'cierre'}
                  <label for="cierre-mantenimiento">Fecha de cierre (hora local)</label><input id="cierre-mantenimiento" type="datetime-local" bind:value={datosMovimiento.fecha_cierre} required />
                {:else if accion === 'bajas'}
                  <label for="motivo-baja">Motivo de baja</label><textarea id="motivo-baja" bind:value={datosMovimiento.motivo} required maxlength="4000"></textarea>
                  <label for="fecha-baja">Fecha de baja</label><input id="fecha-baja" type="date" bind:value={datosMovimiento.fecha_baja} required />
                  <label class="confirmacion-baja"><input type="checkbox" required /> Confirmo explícitamente dar de baja este activo</label>
                {/if}
                {#if accion !== 'bajas'}<label for="observacion-movimiento">Observación del movimiento</label><textarea id="observacion-movimiento" bind:value={datosMovimiento.observacion} required maxlength="4000"></textarea>{/if}
                <div class="acciones"><button type="submit">{enviandoMovimiento ? 'Enviando…' : 'Confirmar operación'}</button><button type="button" class="secundario" on:click={() => accion = ''}>Cancelar operación</button></div>
              </fieldset>
            </form>
          {/if}
        </section>
        {/if}
        {#if operador && ['en traslado', 'en mantenimiento'].includes(seleccionado.estado) && !referenciaAbierta && !cargandoHistorial}<p class="ayuda">No se pudo identificar la referencia abierta. Vuelve a consultar el activo.</p>{/if}
        <section class="bloque-ciclo" aria-labelledby="titulo-historial-activo">
          <h3 id="titulo-historial-activo">Historial del activo</h3>
          {#if cargandoHistorial}<p class="carga" role="status">Cargando historial…</p>
          {:else if !errorCiclo && !movimientos.length}<p class="vacio" role="status">Este activo no tiene movimientos registrados.</p>
          {:else}
            <p class="ayuda orden-historial">Del movimiento más reciente al más antiguo.</p>
            <ol class="historial">{#each movimientos as movimiento (movimiento.id)}<li>
              <div class="cabecera-movimiento">
                <strong>{movimiento.tipo} · {movimiento.estado_anterior} → {movimiento.estado_nuevo}</strong>
                <time datetime={movimiento.ocurrido_en}>{new Date(movimiento.ocurrido_en).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })}</time>
              </div>
              <p>{movimiento.observacion}</p>
              <p>Origen: {movimiento.ubicacion_origen_id ? nombreUbicacion(movimiento.ubicacion_origen_id) : 'No aplica'}<br />Destino: {movimiento.ubicacion_destino_id ? nombreUbicacion(movimiento.ubicacion_destino_id) : 'No aplica'}</p>
            </li>{/each}</ol>
          {/if}
          <nav class="paginacion" aria-label="Páginas del historial"><span>{totalHistorial} movimientos · Página {Math.floor(paginaHistorial / 10) + 1}</span><div class="acciones"><button class="secundario" disabled={!paginaHistorial || cargandoHistorial || enviandoMovimiento} on:click={() => paginarHistorial(-1)}>Movimientos anteriores</button><button class="secundario" disabled={paginaHistorial + 10 >= totalHistorial || cargandoHistorial || enviandoMovimiento} on:click={() => paginarHistorial(1)}>Más movimientos</button></div></nav>
          <button class="secundario actualizar-ciclo" disabled={enviandoMovimiento || cargandoHistorial} on:click={() => abrirCiclo(seleccionado.id)}>Actualizar ciclo de vida</button>
        </section>
        </div>
      </div>
    {/if}
    </dialog>

    {#if encargado && !cargandoCatalogos}
      <form class="editor" on:submit={guardar} aria-busy={guardando} aria-labelledby="titulo-editor" aria-describedby="ayuda-editor">
        <h2 id="titulo-editor">{idEditando === null ? 'Registrar activo' : `Editar activo · ${codigoInterno}`}</h2>
        <p class="ayuda" id="ayuda-editor">El código interno se genera automáticamente. El código y la categoría quedan fijados al registrar. El estado inicial es disponible y se gestiona fuera de este formulario.</p>
        <p class="nota-obligatorios">Categoría, ubicación, marca, modelo y serial son obligatorios.</p>
        <div class="secciones-editor">
          <section class="seccion-editor" aria-labelledby="titulo-identificacion-activo">
            <h3 id="titulo-identificacion-activo" class="separador-campos">Identificación y ubicación</h3>
            <div class="campos">
            <div>
                <label for="categoria-activo">Categoría</label>
                {#if idEditando === null}
                  <select id="categoria-activo" value={categoriaId} on:change={cambiarCategoria} required>
                    <option value="">Selecciona una categoría</option>
                    {#each categorias as categoria (categoria.id)}
                      <option value={categoria.id}>{categoria.codigo} · {categoria.nombre}{categoria.activa ? '' : ' (inactiva)'}</option>
                    {/each}
                  </select>
                {:else}
                  <input id="categoria-activo" value={nombreCategoria(categoriaId)} disabled />
                {/if}
              </div>
              <div>
                <label for="ubicacion-activo">Ubicación</label>
                <select id="ubicacion-activo" bind:value={ubicacionId} required>
                  <option value="">Selecciona una ubicación</option>
                  {#each ubicaciones as ubicacion (ubicacion.id)}
                    <option value={ubicacion.id}>{nombreUbicacion(ubicacion.id)}{ubicacion.activa ? '' : ' (inactiva)'}</option>
                  {/each}
                </select>
              </div>
              <div><label for="marca-activo">Marca</label><input id="marca-activo" bind:value={marca} required maxlength="255" /></div>
              <div><label for="modelo-activo">Modelo</label><input id="modelo-activo" bind:value={modelo} required maxlength="255" /></div>
              <div><label for="serial-activo">Serial</label><input id="serial-activo" bind:value={serial} required maxlength="255" autocomplete="off" aria-describedby="ayuda-serial" /><p class="ayuda" id="ayuda-serial">Debe ser único. Al guardar se eliminan los espacios de los extremos y se convierte a mayúsculas.</p></div>
              <div><label for="codigo-externo">Código externo (opcional)</label><input id="codigo-externo" bind:value={codigoExterno} maxlength="255" /></div>
            </div>
          </section>
          <section class="seccion-editor" aria-labelledby="titulo-compra-activo">
            <h3 id="titulo-compra-activo" class="separador-campos">Compra y documentación <span>Opcional</span></h3>
            <div class="campos">
              <div><label for="proveedor-activo">Proveedor (opcional)</label><input id="proveedor-activo" bind:value={proveedor} maxlength="255" /></div>
              <div><label for="factura-activo">Número de factura (opcional)</label><input id="factura-activo" bind:value={numeroFactura} maxlength="255" /></div>
              <div>
                <label for="valor-compra">Valor de compra (opcional)</label>
                <input id="valor-compra" type="text" inputmode="decimal" bind:value={valorCompra} pattern="[0-9]{1,12}([.][0-9]{1,2})?" maxlength="15" aria-describedby="ayuda-valor" /><p class="ayuda" id="ayuda-valor">Usa punto para los decimales, sin separadores de miles. Ejemplo: 1500000.00</p>
              </div>
              <div><label for="fecha-adquisicion">Fecha de adquisición (opcional)</label><input id="fecha-adquisicion" type="date" bind:value={fechaAdquisicion} /></div>
              <div class="amplio"><label for="observaciones-activo">Observaciones (opcional)</label><textarea id="observaciones-activo" bind:value={observaciones} maxlength="4000" rows="3"></textarea></div>
            </div>
          </section>

          {#if camposDinamicos.length}
            <fieldset class="campos-dinamicos">
              <legend>Datos de la categoría</legend>
              {#each camposDinamicos as [clave, definicion] (clave)}
                <div>
                  <label for={`atributo-${clave}`}>{clave}{definicion.requerido ? ' · Obligatorio' : ''}</label>
                  {#if definicion.tipo === 'booleano'}
                    <select id={`atributo-${clave}`} bind:value={atributos[clave]} required={definicion.requerido}>
                      <option value="">Selecciona una opción</option><option value={true}>Sí</option><option value={false}>No</option>
                    </select>
                  {:else}
                    <input
                      id={`atributo-${clave}`}
                      type={definicion.tipo === 'numero' ? 'number' : definicion.tipo === 'fecha' ? 'date' : 'text'}
                      step={definicion.tipo === 'numero' ? 'any' : undefined}
                      bind:value={atributos[clave]}
                      required={definicion.requerido}
                    />
                  {/if}
                </div>
              {/each}
            </fieldset>
          {/if}

          {#if atributosHistoricos.length}
            <section class="atributos-historicos" aria-labelledby="titulo-atributos-historicos">
              <h3 id="titulo-atributos-historicos">Otros datos conservados</h3>
              <p class="ayuda">Estos atributos no están definidos en el esquema actual y se preservarán al guardar.</p>
              {#each atributosHistoricos as [clave, valor] (clave)}
                <p><code>{clave}</code>: {mostrarAtributo(valor)}</p>
              {/each}
            </section>
          {/if}
        </div>
        <div class="acciones acciones-editor">
          <button type="submit" disabled={guardando || cargando}>{guardando ? 'Guardando…' : idEditando === null ? 'Registrar activo' : 'Guardar cambios'}</button>
          {#if idEditando !== null}<button type="button" class="secundario" on:click={limpiarFormulario} disabled={guardando}>Cancelar edición</button>{/if}
        </div>
      </form>
    {/if}
  {:else if $sesion.estado === 'cargando'}
    <p class="carga" role="status">Recuperando sesión…</p>
  {/if}
  </div>
</Catalogo>

<style>
  .ciclo { overflow-wrap: anywhere; }
  .bloque-ciclo { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--color-borde); }
  .bloque-ciclo h3 { margin: 0 0 12px; font-size: 17px; font-weight: 700; }
  .ciclo .contexto-ciclo { margin: 12px 0; }
  .mensajes-ciclo { margin-top: 14px; }
  .formulario-ciclo h4 { margin: 16px 0 8px; font-size: 16px; font-weight: 700; }
  .formulario-ciclo fieldset {
    min-width: 0;
    padding: clamp(12px, 1.8vw, 18px);
    border: 1px solid var(--color-borde);
    border-radius: 8px;
    background: var(--color-lienzo);
  }
  .formulario-ciclo label:not(:first-child) { margin-top: 14px; }
  .formulario-ciclo .acciones { margin-top: 20px; }
  .formulario-ciclo .confirmacion-baja {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 8px 12px;
    border: 1px solid #edcbd0;
    border-radius: 7px;
    color: #8d2633;
    background: #fff1f2;
  }
  .confirmacion-baja input { width: 22px; min-height: 22px; flex: 0 0 22px; }
  .historial { display: grid; gap: 8px; padding: 0; }
  .ciclo .orden-historial { margin: 0 0 8px; }
  .historial li { padding: 12px 14px; border: 1px solid var(--color-borde); border-radius: 8px; }
  .cabecera-movimiento { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
  .cabecera-movimiento time { color: var(--color-texto-secundario); font-size: 14px; }
  .historial p { margin-top: 6px; }
  .actualizar-ciclo { margin-top: 14px; }

  .pagina-activos { min-width: 0; }
  .consulta { --ancho-minimo-tabla: 48rem; }
  .consulta h2 { margin: 0 0 16px; font-size: 20px; font-weight: 700; }
  .consulta .barra { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
  .pagina-activos input, .pagina-activos select, .pagina-activos textarea { box-sizing: border-box; min-width: 0; max-width: 100%; }
  .pagina-activos input:disabled { background: var(--color-lienzo); color: var(--color-texto-secundario); opacity: 1; }
  .pagina-activos button:disabled { cursor: not-allowed; }
  .pagina-activos :is(button, input, select, textarea):focus-visible { outline: 3px solid #168579; outline-offset: 3px; }
  .error { border: 1px solid #e5b7be; }
  .exito { border: 1px solid #a7cdbd; }
  .solo-lectura { color: var(--color-texto-secundario); font-size: 14px; margin: 0 0 14px; line-height: 1.6; }
  .columna-codigo { width: 8.75rem; }
  .columna-identidad { min-width: 9rem; }
  .serial { display: block; color: var(--color-texto-secundario); font-size: 13px; margin-top: 4px; }
  code {
    padding: 2px 4px;
    border-radius: 4px;
    color: var(--color-primario);
    background: var(--fondo-suave);
    font-family: ui-monospace, Consolas, monospace;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .serial code { padding: 0; color: inherit; background: transparent; font-size: inherit; }
  td { vertical-align: middle; max-width: 280px; }
  .estado { white-space: nowrap; }
  .estado[data-estado='asignado'] { color: #214d7d; background: #e7effa; }
  .estado[data-estado='en mantenimiento'] { color: #714119; background: #fbf0dc; }
  .estado[data-estado='en traslado'] { color: #553d70; background: #eee9f6; }
  .vacio strong { color: var(--color-texto); display: block; font-size: 16px; }
  .vacio p { margin: 8px 0; }
  .editor h2 { margin-bottom: 12px; overflow-wrap: anywhere; }
  .nota-obligatorios { color: var(--color-texto-secundario); font-size: 14px; margin: 8px 0 16px; }
  .secciones-editor { display: grid; gap: 14px; margin-bottom: 20px; }
  .seccion-editor, .atributos-historicos { border: 1px solid var(--color-borde); border-radius: 8px; padding: 12px 14px; }
  .seccion-editor .campos { margin-bottom: 0; }
  .separador-campos { border-bottom: 1px solid var(--color-borde); padding-bottom: 8px; font-size: 16px; font-weight: 700; margin: 0 0 12px; }
  .separador-campos span { font-size: 14px; color: var(--color-texto-secundario); font-weight: 400; margin-left: 8px; }
  .campos > div { min-width: 0; }
  .campos-dinamicos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; min-width: 0; border: 1px solid var(--color-borde); background: var(--color-lienzo); border-radius: 8px; padding: 14px; }
  .campos-dinamicos legend { font-size: 15px; font-weight: 700; padding: 0 6px; }
  .atributos-historicos h3 { font-size: 15px; margin: 0 0 8px; }
  .atributos-historicos p { overflow-wrap: anywhere; }
  .acciones-editor { padding-top: 16px; border-top: 1px solid var(--color-borde); }
  .solo-lectores { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .pagina-activos { color:var(--ink); }
  :global(.aplicacion .cuerpo footer) { border-color:var(--line); color:var(--muted); }
  .pagina-activos :global(h1) { margin:0 0 5px; color:var(--ink); font:600 27px/1.1 var(--display); letter-spacing:-.025em; }
  .pagina-activos :global(.descripcion) { max-width:70ch; margin:0 0 22px; color:var(--muted); font-size:13px; line-height:1.45; }
  :global(.aplicacion .pagina-activos .descripcion) { color:var(--muted); }
  .pagina-activos :global(.catalogo .listado), .pagina-activos :global(.catalogo .editor) { padding:15px; border:1px solid var(--line); border-radius:5px; background:var(--panel); }
  .listado-heading { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:13px; }
  .listado-heading h2 { margin:0; color:var(--ink); font:600 17px/1.2 var(--display); }
  .listado-heading span { display:block; margin-top:4px; color:var(--dim-text); font:11px var(--mono); }
  .pagina-activos :global(.consulta .barra) { display:grid; grid-template-columns:minmax(170px,1fr) minmax(170px,1fr) auto; align-items:end; gap:9px; margin-bottom:12px; }
  .pagina-activos :global(label) { margin-bottom:5px; color:var(--muted); font-size:11px; font-weight:500; }
  .pagina-activos :global(input), .pagina-activos :global(select), .pagina-activos :global(textarea) { min-height:34px; padding:6px 9px; border:1px solid var(--line-2); border-radius:4px; background:var(--raised); color:var(--ink); font:12px var(--body); }
  .pagina-activos :global(button) { min-height:34px; padding:0 11px; border:1px solid var(--accent); border-radius:4px; background:var(--accent); color:var(--accent-ink); font:600 12px var(--body); }
  .pagina-activos :global(button:hover:not(:disabled)) { filter:brightness(.95); }
  .pagina-activos :global(button.secundario) { border-color:var(--line-2); background:var(--raised); color:var(--ink); }
  .pagina-activos :global(button.secundario:hover:not(:disabled)) { border-color:var(--muted); background:var(--panel); }
  .pagina-activos :global(:is(button,input,select,textarea,summary):focus-visible) { outline:2px solid var(--focus); outline-offset:2px; }
  .column-picker { position:relative; }
  .column-picker summary { min-height:32px; display:flex; align-items:center; padding:0 10px; border:1px solid var(--line-2); border-radius:4px; color:var(--muted); background:var(--raised); font-size:11px; cursor:pointer; list-style:none; }
  .column-picker summary::-webkit-details-marker { display:none; }
  .column-picker fieldset { position:absolute; z-index:4; top:calc(100% + 5px); right:0; min-width:160px; margin:0; padding:10px; border:1px solid var(--line-2); border-radius:5px; background:var(--panel); box-shadow:0 8px 24px rgb(0 0 0 / 24%); }
  .column-picker legend { padding:0 4px; color:var(--dim-text); font:10px var(--mono); text-transform:uppercase; }
  .pagina-activos .column-picker label { display:flex; align-items:center; gap:8px; min-height:30px; margin:0; color:var(--ink); font-size:12px; }
  .pagina-activos .column-picker input { width:14px; min-height:14px; margin:0; accent-color:var(--accent); }
  .filter-chips { display:flex; flex-wrap:wrap; gap:6px; margin:0 0 12px; }
  .pagina-activos :global(button.filter-chip) { min-height:24px; display:inline-flex; align-items:center; gap:8px; padding:0 8px; border-color:color-mix(in srgb,var(--accent) 35%,var(--line)); background:color-mix(in srgb,var(--accent) 8%,var(--panel)); color:var(--ink); font:11px var(--body); }
  .pagina-activos :global(.tabla) { border:1px solid var(--line); border-radius:4px; background:var(--panel); }
  .pagina-activos :global(table) { min-width:46rem; font-size:12px; }
  .pagina-activos :global(th), .pagina-activos :global(td) { padding:8px 10px; text-align:left; overflow-wrap:anywhere; }
  .pagina-activos :global(th) { background:var(--raised); color:var(--dim-text); font:10px var(--mono); letter-spacing:.035em; text-transform:uppercase; white-space:nowrap; }
  .pagina-activos :global(td) { border-top:1px solid var(--line); color:var(--muted); }
  .pagina-activos :global(tbody tr:hover) { background:color-mix(in srgb,var(--raised) 60%,var(--panel)); }
  .pagina-activos :global(.columna-identidad strong) { color:var(--ink); font-weight:550; }
  .pagina-activos :global(.serial) { margin-top:3px; color:var(--dim-text); font:10px var(--mono); }
  .pagina-activos :global(code) { padding:0; border:0; background:transparent; color:var(--ink); font:11px var(--mono); }
  .pagina-activos :global(.estado) { padding:3px 7px; border-radius:3px; font:10px var(--mono); white-space:nowrap; }
  .pagina-activos :global(.estado[data-estado='disponible']) { color:var(--ok); background:color-mix(in srgb,var(--ok) 12%,transparent); }
  .pagina-activos :global(.estado[data-estado='asignado']) { color:var(--info); background:color-mix(in srgb,var(--info) 12%,transparent); }
  .pagina-activos :global(.estado[data-estado='en mantenimiento']) { color:var(--warn); background:color-mix(in srgb,var(--warn) 12%,transparent); }
  .pagina-activos :global(.estado[data-estado='en traslado']) { color:var(--move); background:color-mix(in srgb,var(--move) 12%,transparent); }
  .pagina-activos :global(.estado[data-estado='de baja']) { color:var(--dim-text); background:var(--raised); }
  .pagina-activos :global(.paginacion) { margin-top:11px; color:var(--dim-text); font:11px var(--mono); }
  .pagina-activos :global(.paginacion .acciones) { gap:6px; }
  .pagina-activos :global(.vacio), .pagina-activos :global(.carga) { padding:22px; border:1px dashed var(--line-2); border-radius:4px; background:var(--bg); color:var(--muted); font-size:12px; }
  .pagina-activos :global(.solo-lectura) { color:var(--dim-text); font-size:11px; }
  .pagina-activos :global(.error) { border-color:color-mix(in srgb,var(--bad) 40%,var(--line)); background:color-mix(in srgb,var(--bad) 8%,var(--panel)); color:var(--bad); }
  .pagina-activos :global(.exito) { border-color:color-mix(in srgb,var(--ok) 40%,var(--line)); background:color-mix(in srgb,var(--ok) 8%,var(--panel)); color:var(--ok); }
  .drawer-activo { position:fixed; inset:0 0 0 auto; width:min(480px,100vw); height:100dvh; max-width:none; max-height:none; margin:0; padding:0; overflow:hidden; border:0; border-left:1px solid var(--line-2); background:var(--panel); color:var(--ink); }
  .drawer-activo[open] { display:flex; flex-direction:column; animation:drawer-in .18s ease-out; }
  .drawer-activo::backdrop { background:rgb(0 0 0 / 52%); }
  .drawer-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; padding:15px 17px; border-bottom:1px solid var(--line); }
  .drawer-heading h2 { margin:3px 0 2px; color:var(--ink); font:600 19px/1.15 var(--display); }
  .drawer-heading p { margin:0; color:var(--muted); font-size:12px; }
  .drawer-kicker { color:var(--dim-text); font:10px var(--mono); letter-spacing:.06em; text-transform:uppercase; }
  .drawer-heading .cerrar-drawer { flex:none; }
  .drawer-body { overflow:auto; overscroll-behavior:contain; padding:14px 17px 24px; }
  .drawer-summary { display:grid; grid-template-columns:1fr 1fr; border:1px solid var(--line); border-radius:4px; background:var(--raised); }
  .drawer-summary > div { min-width:0; display:grid; align-content:start; gap:6px; padding:10px; }
  .drawer-summary > div:nth-child(even) { border-left:1px solid var(--line); }
  .drawer-summary > div:nth-child(n+3) { border-top:1px solid var(--line); }
  .drawer-summary > div > span { color:var(--dim-text); font:10px var(--mono); text-transform:uppercase; }
  .drawer-summary strong { color:var(--ink); font-size:12px; font-weight:500; }
  .drawer-summary code { overflow-wrap:anywhere; }
  .drawer-body .ciclo { margin-top:4px; }
  .drawer-body .bloque-ciclo { margin-top:14px; padding-top:12px; border-top:1px solid var(--line); }
  .drawer-body .bloque-ciclo h3 { margin:0 0 9px; color:var(--dim-text); font:10px var(--mono); letter-spacing:.05em; text-transform:uppercase; }
  .drawer-body .contexto-ciclo { color:var(--muted); font-size:11px; }
  .drawer-body .historial { list-style:none; }
  .drawer-body .historial li { border-color:var(--line); border-radius:4px; background:var(--raised); }
  .drawer-body .historial p { color:var(--muted); font-size:11px; }
  .drawer-body .cabecera-movimiento strong { color:var(--ink); font-size:12px; }
  .drawer-body .cabecera-movimiento time { color:var(--dim-text); font:10px var(--mono); }
  .drawer-body .formulario-ciclo fieldset { border-color:var(--line); background:var(--raised); }
  .drawer-body .confirmacion-baja { border-color:color-mix(in srgb,var(--bad) 40%,var(--line)); background:color-mix(in srgb,var(--bad) 8%,var(--panel)); color:var(--bad); }
  @keyframes drawer-in { from { transform:translateX(24px); opacity:.7; } to { transform:translateX(0); opacity:1; } }
  @media (max-width: 700px) {
    .consulta .barra { grid-template-columns: minmax(0, 1fr); }
    .consulta :global(table) { table-layout: fixed; }
    .consulta :is(td, th) { padding-inline: 6px; }
    .consulta th { white-space: normal; }
    .ancho-codigo { width: 7rem; }
    .ancho-identidad { width: 5.5rem; }
    .ancho-acciones { width: 6.25rem; }
    .columna-codigo code { padding-inline: 2px; font-size: 12.5px; }
    .consulta .acciones-fila { flex-direction: column; }
    .consulta .acciones-fila button { width: 100%; padding-inline: 4px; }
    .pagina-activos .campos, .campos-dinamicos { grid-template-columns: minmax(0, 1fr); }
    .campos-dinamicos { padding: 12px; }
    .paginacion { align-items: stretch; }
    .paginacion > span, .paginacion .acciones { width: 100%; }
    .paginacion button { flex: 1; }
    .acciones-editor { flex-direction: column; }
    .pagina-activos input, .pagina-activos select, .pagina-activos textarea { font-size: 16px; }
    .pagina-activos :global(.consulta .barra) { grid-template-columns:minmax(0,1fr) minmax(0,1fr); }
    .pagina-activos :global(.consulta .barra > button) { grid-column:1/-1; }
    .pagina-activos :global(.catalogo .listado) { padding:12px; }
    .listado-heading { align-items:flex-start; }
    .consulta :global(table) { min-width:38rem; }
    .ancho-acciones { width:7rem; }
    .pagina-activos :global(.acciones-fila) { flex-direction:row; }
    .pagina-activos :global(.acciones-fila button) { width:auto; padding-inline:7px; white-space:nowrap; }
    .drawer-activo { width:100vw; border-left:0; }
  }
  @media(prefers-reduced-motion:reduce) { .drawer-activo[open] { animation:none; } }
</style>
