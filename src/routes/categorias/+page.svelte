<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import Dialogo from '#lib/components/Dialogo.svelte';
  import Avisos from '#lib/components/Avisos.svelte';
  import { createToaster } from '@skeletonlabs/skeleton-svelte';
  import Header from '#lib/components/Header.svelte';
  import { listarCategorias, obtenerCategorias, crearCategorias, actualizarCategorias } from '#lib/services/api_categorias.js';
  const sesion = getContext('sesion');
  let montada = false;
  let inicializada = false;
  let registros = [];
  let cargando = true;
  let guardando = false;
  let errorOperacion = '';
  let errorFormulario = '';
  let formularioAbierto = false;
  let cargandoEdicion = false;
  let disparadorFormulario;
  let botonCrear;
  let campoCodigo;
  const avisos = createToaster({ placement: 'bottom-end', max: 1, duration: 8000 });
  let busqueda = '';
  let filtroActivo = '';
  let offset = 0;
  let total = 0;
  const limite = 20;
  let idEditando = null;
  let codigo = '';
  let nombre = '';
  let campos = [];
  let activa = true;
  $: administrador = Boolean($sesion.usuario?.roles.includes('admin'));
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && !inicializada) { inicializada = true; cargar(); }
  onMount(() => { montada = true; });

  function informarError(error) { errorOperacion = error.message; if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' }); }
  async function cargar() {
    cargando = true; errorOperacion = '';
    try { const pagina = await listarCategorias({ offset, limit: limite, q: busqueda.trim(), activo: filtroActivo }); registros = pagina.items; total = pagina.total; }
    catch (error) { informarError(error); } finally { cargando = false; }
  }
  function limpiarFormulario() { idEditando = null; codigo = ''; nombre = ''; campos = []; activa = true; }
  function abrirFormulario(evento) {
    disparadorFormulario = evento.currentTarget;
    limpiarFormulario();
    errorFormulario = '';
    formularioAbierto = true;
  }
  function cerrarFormulario() {
    if (guardando || cargandoEdicion) return;
    formularioAbierto = false;
    limpiarFormulario();
  }
  function agregarCampo() { campos = [...campos, { id: crypto.randomUUID(), clave: '', tipo: 'texto', requerido: false }]; }
  function quitarCampo(id) { campos = campos.filter((campo) => campo.id !== id); }
  async function prepararEdicion(evento, id) {
    if (guardando || cargandoEdicion) return;
    disparadorFormulario = evento.currentTarget;
    formularioAbierto = true;
    cargandoEdicion = true;
    errorFormulario = '';
    errorOperacion = '';
    try {
      const registro = await obtenerCategorias(id);
      idEditando = registro.id; codigo = registro.codigo; nombre = registro.nombre;
      campos = Object.entries(registro.esquema_campos).map(([clave, definicion]) => ({ id: crypto.randomUUID(), clave, ...definicion }));
      activa = registro.activa;
    } catch (error) { informarError(error); formularioAbierto = false; }
    finally { cargandoEdicion = false; }
  }
  async function guardar(evento) {
    evento.preventDefault(); if (guardando || cargandoEdicion) return;
    guardando = true; errorFormulario = '';
    try {
      const nombresCampos = campos.map((campo) => campo.clave.trim());
      if (new Set(nombresCampos).size !== nombresCampos.length) throw new Error('Cada campo personalizado debe tener un nombre diferente.');
      if (nombresCampos.some((clave) => ['constructor', 'prototype', '__proto__'].includes(clave))) throw new Error('Ese nombre de campo está reservado. Usa otro nombre.');
      const esquemaCampos = Object.fromEntries(campos.map((campo) => [campo.clave.trim(), { tipo: campo.tipo, requerido: campo.requerido }]));
      const datos = { codigo: codigo.trim().toUpperCase(), nombre: nombre.trim(), esquema_campos: esquemaCampos };
      if (idEditando) await actualizarCategorias(idEditando, { ...datos, activa }); else await crearCategorias(datos);
      formularioAbierto = false; limpiarFormulario(); await cargar();
      avisos.success({ title: 'Categoría guardada correctamente.' });
    } catch (error) { errorFormulario = error.message; if (error.status === 401) informarError(error); }
    finally { guardando = false; }
  }
  async function filtrar(evento) { evento.preventDefault(); offset = 0; await cargar(); }
  async function cambiarPagina(paso) { offset = Math.max(0, offset + paso * limite); await cargar(); }
</script>

<svelte:head><title>Categorías · Inventario TI</title></svelte:head>
<Catalogo>
  <div class="cabecera-modulo">
    <Header titulo="Categorías" subtitulo="Organiza los tipos de activos y define los datos específicos que necesita cada categoría." />
    {#if administrador}<button bind:this={botonCrear} type="button" on:click={abrirFormulario}>Nueva categoría</button>{/if}
  </div>
  {#if $sesion.estado === 'error'}<p class="error" role="alert">{$sesion.error}</p>{/if}
  {#if $sesion.estado === 'autenticada'}
    <section class="listado" aria-labelledby="titulo-categorias">
      <div class="cabecera-listado"><h2 id="titulo-categorias">Categorías registradas</h2><span class="total">{total} categorías</span></div>
      <form class="barra" on:submit={filtrar}><div><label for="buscar-categoria">Buscar categoría</label><input id="buscar-categoria" type="search" bind:value={busqueda} placeholder="Nombre o código" /></div><div><label for="estado-categoria">Estado</label><select id="estado-categoria" bind:value={filtroActivo}><option value="">Todos</option><option value="true">Activas</option><option value="false">Inactivas</option></select></div><button type="submit" disabled={cargando || guardando}>Consultar</button></form>
      {#if errorOperacion}<p class="error" role="alert">{errorOperacion}</p>{/if}
      {#if cargando}<p class="carga" role="status">Cargando categorías…</p>{:else if !errorOperacion && !registros.length}<div class="vacio">No hay categorías para esta consulta.</div>{:else if registros.length}
        <TablaCatalogo etiqueta="Listado de categorías"><thead><tr><th scope="col">Código</th><th scope="col">Categoría</th><th scope="col">Campos personalizados</th><th scope="col">Estado</th>{#if administrador}<th scope="col">Acciones</th>{/if}</tr></thead><tbody>{#each registros as registro (registro.id)}<tr><td><code class="codigo">{registro.codigo}</code></td><td><strong>{registro.nombre}</strong></td><td><div class="etiquetas-campos">{#if Object.keys(registro.esquema_campos).length}{#each Object.keys(registro.esquema_campos) as clave (clave)}<span class="campo-badge">{clave}</span>{/each}{:else}<span class="sin-dato">Sin campos adicionales</span>{/if}</div></td><td><span class="estado" class:inactivo={!registro.activa}>{registro.activa ? 'Activa' : 'Inactiva'}</span></td>{#if administrador}<td><button class="secundario" on:click={(evento) => prepararEdicion(evento, registro.id)} disabled={guardando || cargandoEdicion} aria-label={`Editar ${registro.nombre}`}>Editar</button></td>{/if}</tr>{/each}</tbody></TablaCatalogo>
      {/if}
      <div class="paginacion"><span>{total} categorías · Página {Math.floor(offset / limite) + 1}</span><div class="acciones"><button class="secundario" disabled={!offset || cargando} on:click={() => cambiarPagina(-1)}>Anterior</button><button class="secundario" disabled={offset + limite >= total || cargando} on:click={() => cambiarPagina(1)}>Siguiente</button></div></div>
    </section>
    {#if administrador}
      <Dialogo abierto={formularioAbierto} titulo={cargandoEdicion ? 'Cargando categoría' : idEditando ? 'Editar categoría' : 'Registrar categoría'} descripcion="Define la categoría y sus campos adicionales para los activos." amplio ocupado={guardando || cargandoEdicion} cerrar={cerrarFormulario} enfocar={() => campoCodigo} devolverFoco={() => disparadorFormulario?.isConnected ? disparadorFormulario : botonCrear}>
        {#if cargandoEdicion}<p class="carga" role="status">Cargando datos de la categoría…</p>{:else}<form class="formulario-dialogo" on:submit={guardar} aria-busy={guardando}>
          {#if errorFormulario}<p class="error" role="alert">{errorFormulario}</p>{/if}
          <fieldset disabled={guardando || cargando}>
            <div class="campos">
              <div><label for="codigo-categoria">Código de categoría</label><input bind:this={campoCodigo} id="codigo-categoria" bind:value={codigo} required pattern="[A-Za-z]+" maxlength="255" /><p class="ayuda">Solo letras. Se usará en el código interno de los activos.</p></div>
              <div><label for="nombre-categoria">Nombre</label><input id="nombre-categoria" bind:value={nombre} required maxlength="255" /></div>
              <fieldset class="amplio campos-dinamicos"><legend>Campos personalizados</legend><p class="ayuda">Define solo los datos adicionales que requieren estos activos.</p>
                {#each campos as campo (campo.id)}<div class="fila-campo">
                  <div><label for={`campo-${campo.id}`}>Nombre del campo</label><input id={`campo-${campo.id}`} bind:value={campo.clave} required pattern="[a-z][a-z0-9_]*" maxlength="64" placeholder="ram_gb" /></div>
                  <div><label for={`tipo-${campo.id}`}>Tipo de dato</label><select id={`tipo-${campo.id}`} bind:value={campo.tipo}><option value="texto">Texto</option><option value="numero">Número</option><option value="booleano">Sí / No</option><option value="fecha">Fecha</option></select></div>
                  <div><label for={`requerido-${campo.id}`}>Obligatorio</label><select id={`requerido-${campo.id}`} bind:value={campo.requerido}><option value={false}>No</option><option value={true}>Sí</option></select></div>
                  <button type="button" class="secundario" on:click={() => quitarCampo(campo.id)} aria-label={`Quitar campo ${campo.clave || 'sin nombre'}`}>Quitar</button>
                </div>{/each}
                <button type="button" class="secundario" on:click={agregarCampo}>Añadir campo</button>
              </fieldset>
              {#if idEditando}<div><label for="activa-categoria">Estado de la categoría</label><select id="activa-categoria" bind:value={activa}><option value={true}>Activa</option><option value={false}>Inactiva</option></select></div>{/if}
            </div>
            <div class="acciones"><button type="submit">{guardando ? 'Guardando…' : 'Guardar categoría'}</button><button type="button" class="secundario" on:click={cerrarFormulario}>Cancelar</button></div>
          </fieldset>
        </form>{/if}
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
  .etiquetas-campos { display: flex; flex-wrap: wrap; gap: 4px; }
  .sin-dato { color: var(--dim-text); }
  .formulario-dialogo > fieldset { min-width: 0; padding: 0; border: 0; }
  fieldset.campos-dinamicos { min-width: 0; padding: 10px; border: 1px solid var(--line); border-radius: 4px; }
  legend { padding-inline: 5px; color: var(--ink); font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: .04em; }
  .campos-dinamicos > .ayuda { margin-top: 0; }
  .fila-campo {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: end;
    gap: 9px;
    margin: 10px 0;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--line);
  }
  .campos-dinamicos > button { margin-top: 4px; }
  @media (max-width: 700px) { .fila-campo { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 520px) { .cabecera-modulo { align-items: start; flex-direction: column; } .fila-campo { grid-template-columns: minmax(0, 1fr); } }
</style>
