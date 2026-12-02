<script>
  import { tick } from 'svelte';
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import Dialogo from '#lib/components/Dialogo.svelte';
  import Avisos from '#lib/components/Avisos.svelte';
  import { createToaster } from '@skeletonlabs/skeleton-svelte';
  import Header from '#lib/components/Header.svelte';
  import { listarEmpleados, obtenerEmpleados, crearEmpleados, actualizarEmpleados } from '#lib/services/api_empleados.js';
  import { obtenerTodosUbicaciones } from '#lib/services/api_ubicaciones.js';
  import { obtenerTodosAreas } from '#lib/services/api_areas.js';
  import { obtenerTodosSedes } from '#lib/services/api_sedes.js';

  const sesion = getContext('sesion');
  let montada = false;
  let inicializada = false;
  let registros = [];
  let ubicaciones = [];
  let areas = [];
  let sedes = [];
  let cargando = true;
  let guardando = false;
  let errorOperacion = '';
  let formularioAbierto = false;
  let cargandoEdicion = false;
  let errorFormulario = '';
  let botonRegistro;
  let disparadorFormulario;
  let campoNombre;
  const avisos = createToaster({ placement: 'bottom-end', max: 1, duration: 8000 });
  let busqueda = '';
  let filtroActivo = '';
  let offset = 0;
  let total = 0;
  const limite = 20;
  let idEditando = null;
  let documento = '';
  let nombreCompleto = '';
  let ubicacionId = '';
  let cargo = '';
  let correo = '';
  let activo = true;
  $: administrador = Boolean($sesion.usuario?.roles.includes('admin'));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && !inicializada) { inicializada = true; cargarInicial(); }
  onMount(() => { montada = true; });

  function informarError(error) {
    errorOperacion = error.message;
    if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' });
  }
  function nombreUbicacion(id) {
    const ubicacion = ubicaciones.find((registro) => registro.id === id);
    const area = areas.find((registro) => registro.id === ubicacion?.area_id);
    const sede = sedes.find((registro) => registro.id === area?.sede_id);
    return ubicacion ? `${sede?.nombre || ''} / ${area?.nombre || ''} / ${ubicacion.nombre}` : 'Ubicación no disponible';
  }
  function nombreAreaUbicacion(id) {
    const ubicacion = ubicaciones.find((registro) => registro.id === id);
    return areas.find((registro) => registro.id === ubicacion?.area_id)?.nombre || 'Área no disponible';
  }
  function ubicacionDisponible(registro) {
    const area = areas.find((elemento) => elemento.id === registro.area_id);
    return registro.activa && area?.activa && sedes.find((elemento) => elemento.id === area.sede_id)?.activa;
  }
  async function cargarInicial() {
    try {
      [ubicaciones, areas, sedes] = await Promise.all([obtenerTodosUbicaciones(), obtenerTodosAreas(), obtenerTodosSedes()]);
      await cargar();
    } catch (error) { informarError(error); cargando = false; }
  }
  async function cargar() {
    cargando = true;
    errorOperacion = '';
    try {
      const pagina = await listarEmpleados({ offset, limit: limite, q: busqueda.trim(), activo: filtroActivo });
      registros = pagina.items; total = pagina.total;
    } catch (error) { informarError(error); }
    finally { cargando = false; }
  }
  function limpiarFormulario() {
    idEditando = null; documento = ''; nombreCompleto = ''; ubicacionId = ''; cargo = ''; correo = ''; activo = true;
  }
  function abrirFormulario(disparador) {
    disparadorFormulario = disparador;
    limpiarFormulario();
    errorFormulario = '';
    formularioAbierto = true;
  }
  function cerrarFormulario() {
    if (!guardando && !cargandoEdicion) formularioAbierto = false;
  }
  async function prepararEdicion(evento, id) {
    if (guardando || cargandoEdicion) return;
    errorOperacion = ''; errorFormulario = '';
    abrirFormulario(evento.currentTarget);
    cargandoEdicion = true;
    try {
      const registro = await obtenerEmpleados(id);
      idEditando = registro.id; documento = registro.documento; nombreCompleto = registro.nombre_completo;
      ubicacionId = registro.ubicacion_id; cargo = registro.cargo; correo = registro.correo || ''; activo = registro.activo;
      await tick(); campoNombre?.focus({ preventScroll: true });
    } catch (error) { informarError(error); formularioAbierto = false; }
    finally { cargandoEdicion = false; }
  }
  async function guardar(evento) {
    evento.preventDefault();
    if (guardando || cargandoEdicion) return;
    guardando = true; errorFormulario = '';
    const datos = { documento: documento.trim(), nombre_completo: nombreCompleto.trim(), ubicacion_id: ubicacionId, cargo: cargo.trim(), correo: correo.trim() || null };
    try {
      if (idEditando) await actualizarEmpleados(idEditando, { ...datos, activo });
      else await crearEmpleados(datos);
      limpiarFormulario(); await cargar(); formularioAbierto = false;
      avisos.success({ title: 'Empleado guardado. Se conserva su historial.' });
    } catch (error) { errorFormulario = error.message; if (error.status === 401) informarError(error); }
    finally { guardando = false; }
  }
  async function filtrar(evento) { evento.preventDefault(); offset = 0; await cargar(); }
  async function cambiarPagina(paso) { offset = Math.max(0, offset + paso * limite); await cargar(); }
</script>

<svelte:head><title>Empleados · Inventario TI</title></svelte:head>
<Catalogo>
  <div class="cabecera-modulo">
    <Header titulo="Empleados" subtitulo="Personas que pueden recibir activos. Este catálogo es independiente de las cuentas de acceso al sistema." />
    {#if administrador}<button bind:this={botonRegistro} type="button" on:click={(evento) => abrirFormulario(evento.currentTarget)}>Nuevo empleado</button>{/if}
  </div>
  {#if $sesion.estado === 'error'}<p class="error" role="alert">{$sesion.error}</p>{/if}
  {#if $sesion.estado === 'autenticada'}
    <section class="listado" aria-labelledby="titulo-empleados">
      <div class="cabecera-listado"><h2 id="titulo-empleados">Empleados registrados</h2><span class="total">{total} empleados</span></div>
      <form class="barra" on:submit={filtrar}>
        <div><label for="buscar-empleado">Buscar empleado</label><input id="buscar-empleado" type="search" bind:value={busqueda} placeholder="Nombre o documento" /></div>
        <div><label for="estado-empleado">Estado</label><select id="estado-empleado" bind:value={filtroActivo}><option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option></select></div>
        <button type="submit" disabled={cargando || guardando}>Consultar</button>
      </form>
      {#if errorOperacion}<p class="error" role="alert">{errorOperacion}</p>{/if}
      {#if cargando}<p class="carga" role="status">Cargando empleados…</p>
      {:else if !errorOperacion && registros.length === 0}<div class="vacio">No hay empleados para esta consulta.{administrador ? ' Registra uno con el formulario.' : ''}</div>
      {:else if registros.length}
        <div class="tabla-empleados"><TablaCatalogo etiqueta="Listado de empleados"><thead><tr><th scope="col">Empleado</th><th scope="col">Documento</th><th scope="col">Área</th><th scope="col">Cargo</th><th scope="col">Correo</th><th scope="col">Ubicación</th><th scope="col">Estado</th>{#if administrador}<th scope="col">Acciones</th>{/if}</tr></thead><tbody>
          {#each registros as registro (registro.id)}<tr><td><strong>{registro.nombre_completo}</strong></td><td><code class="codigo">{registro.documento}</code></td><td>{nombreAreaUbicacion(registro.ubicacion_id)}</td><td>{registro.cargo}</td><td>{registro.correo || 'Sin correo'}</td><td>{nombreUbicacion(registro.ubicacion_id)}</td><td><span class="estado" class:inactivo={!registro.activo}>{registro.activo ? 'Activo' : 'Inactivo'}</span></td>{#if administrador}<td><button class="secundario" disabled={guardando || cargandoEdicion} on:click={(evento) => prepararEdicion(evento, registro.id)} aria-label={`Editar ${registro.nombre_completo}`}>Editar</button></td>{/if}</tr>{/each}
        </tbody></TablaCatalogo></div>
      {/if}
      <div class="paginacion"><span>{total} empleados · Página {Math.floor(offset / limite) + 1}</span><div class="acciones"><button class="secundario" disabled={offset === 0 || cargando} on:click={() => cambiarPagina(-1)}>Anterior</button><button class="secundario" disabled={offset + limite >= total || cargando} on:click={() => cambiarPagina(1)}>Siguiente</button></div></div>
    </section>
    {#if administrador}
      <Dialogo abierto={formularioAbierto} titulo={cargandoEdicion ? 'Cargando empleado' : idEditando ? 'Editar empleado' : 'Registrar empleado'} descripcion="Mantén los datos del catálogo de empleados. No crea una cuenta de acceso al sistema." ocupado={guardando || cargandoEdicion} cerrar={cerrarFormulario} enfocar={() => campoNombre} devolverFoco={() => disparadorFormulario?.isConnected ? disparadorFormulario : botonRegistro}>
        {#if formularioAbierto}
          {#if cargandoEdicion}<p class="carga" role="status">Cargando datos del empleado…</p>{:else}<form on:submit={guardar} aria-busy={guardando}>
            {#if errorFormulario}<p class="error" role="alert">{errorFormulario}</p>{/if}
            <fieldset disabled={guardando || cargando}>
              <div class="campos">
                <div><label for="nombre-empleado">Nombre completo</label><input id="nombre-empleado" bind:this={campoNombre} bind:value={nombreCompleto} required maxlength="255" /></div>
                <div><label for="documento-empleado">Documento</label><input id="documento-empleado" bind:value={documento} required maxlength="255" /></div>
                <div><label for="ubicacion-empleado">Ubicación</label><select id="ubicacion-empleado" bind:value={ubicacionId} required><option value="">Selecciona una ubicación</option>{#each ubicaciones.filter((registro) => ubicacionDisponible(registro) || registro.id === ubicacionId) as registro (registro.id)}<option value={registro.id}>{nombreUbicacion(registro.id)}{registro.activa ? '' : ' (inactiva)'}</option>{/each}</select></div>
                <div><label for="cargo-empleado">Cargo</label><input id="cargo-empleado" bind:value={cargo} required maxlength="255" /></div>
                <div><label for="correo-empleado">Correo electrónico (opcional)</label><input id="correo-empleado" type="email" bind:value={correo} maxlength="254" /></div>
                {#if idEditando}<div><label for="activo-empleado">Estado del empleado</label><select id="activo-empleado" bind:value={activo}><option value={true}>Activo</option><option value={false}>Inactivo</option></select></div>{/if}
              </div>
              <div class="acciones"><button type="submit">{guardando ? 'Guardando…' : 'Guardar empleado'}</button><button type="button" class="secundario" on:click={cerrarFormulario}>Cancelar</button></div>
            </fieldset>
          </form>{/if}
        {/if}
      </Dialogo>
      <Avisos {avisos} />
    {/if}
  {:else if $sesion.estado === 'cargando'}<p class="carga" role="status">Recuperando sesión…</p>{/if}
</Catalogo>

<style>
  .cabecera-modulo { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin-bottom: 18px; }
  .cabecera-modulo :global(header) { margin: 0; }
  .cabecera-listado { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
  .cabecera-listado h2 { margin: 0; color: var(--ink); font: 600 15px/1.2 var(--display); }
  .total { color: var(--dim-text); font: 400 11px var(--mono); }
  .tabla-empleados :global(.tabla) { --ancho-minimo-tabla: 68rem; }
  fieldset { min-width: 0; padding: 0; border: 0; }
  @media (max-width: 540px) {
    .cabecera-modulo { align-items: start; flex-direction: column; }
    .tabla-empleados :global(.tabla) { --ancho-minimo-tabla: 61rem; }
  }
</style>
