<script>
  import { tick } from 'svelte';
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import Dialogo from '#lib/components/Dialogo.svelte';
  import Avisos from '#lib/components/Avisos.svelte';
  import { createToaster } from '@skeletonlabs/skeleton-svelte';
  import { listarUsuarios, obtenerUsuarios, crearUsuarios, actualizarUsuarios } from '#lib/services/api_usuarios.js';
  const sesion = getContext('sesion');
  const rolesDisponibles = [{ codigo: 'admin', nombre: 'Administrador' }, { codigo: 'encargado', nombre: 'Encargado' }, { codigo: 'tecnico', nombre: 'Técnico' }, { codigo: 'auditor', nombre: 'Auditor' }];
  let montada = false;
  let inicializada = false;
  let registros = [];
  let cargando = true;
  let guardando = false;
  let errorOperacion = '';
  let errorFormulario = '';
  let formularioAbierto = false;
  let cargandoEdicion = false;
  let botonCrear;
  let disparadorFormulario;
  let campoNombre;
  const avisos = createToaster({ placement: 'bottom-end', max: 1, duration: 8000 });
  let busqueda = '';
  let filtroActivo = '';
  let offset = 0;
  let total = 0;
  const limite = 20;
  let idEditando = null;
  let nombreCompleto = '';
  let correo = '';
  let contrasena = '';
  let roles = [];
  let activo = true;
  $: administrador = Boolean($sesion.usuario?.roles.includes('admin'));
  $: propiaCuenta = idEditando === $sesion.usuario?.id;
  $: if (montada && $sesion.estado === 'anonima') goto('/login');
  $: if (montada && $sesion.estado === 'autenticada' && administrador && !inicializada) { inicializada = true; cargar(); }
  onMount(() => { montada = true; });

  function informarError(error) { errorOperacion = error.message; if (error.status === 401) sesion.set({ estado: 'anonima', usuario: null, error: '' }); }
  async function cargar() {
    cargando = true; errorOperacion = '';
    try { const pagina = await listarUsuarios({ offset, limit: limite, q: busqueda.trim(), activo: filtroActivo }); registros = pagina.items; total = pagina.total; }
    catch (error) { informarError(error); } finally { cargando = false; }
  }
  function limpiarFormulario() { idEditando = null; nombreCompleto = ''; correo = ''; contrasena = ''; roles = []; activo = true; }
  function abrirFormulario(evento) {
    disparadorFormulario = evento.currentTarget;
    limpiarFormulario(); errorFormulario = ''; formularioAbierto = true;
  }
  function cerrarFormulario() {
    if (guardando || cargandoEdicion) return;
    formularioAbierto = false; limpiarFormulario();
  }
  async function prepararEdicion(evento, id) {
    if (guardando || cargandoEdicion) return;
    disparadorFormulario = evento.currentTarget;
    errorOperacion = ''; errorFormulario = ''; cargandoEdicion = true; formularioAbierto = true;
    try {
      const registro = await obtenerUsuarios(id);
      idEditando = registro.id; nombreCompleto = registro.nombre_completo; correo = registro.correo; roles = [...registro.roles]; activo = registro.activo; contrasena = '';
      await tick(); campoNombre?.focus({ preventScroll: true });
    } catch (error) { informarError(error); formularioAbierto = false; }
    finally { cargandoEdicion = false; }
  }
  async function guardar(evento) {
    evento.preventDefault(); if (guardando || cargandoEdicion) return;
    guardando = true; errorFormulario = '';
    try {
      if (!roles.length) throw new Error('Selecciona al menos un rol para esta cuenta.');
      const datos = { nombre_completo: nombreCompleto.trim(), correo: correo.trim(), roles };
      if (idEditando) await actualizarUsuarios(idEditando, { ...datos, activo });
      else await crearUsuarios({ ...datos, password: contrasena });
      limpiarFormulario(); await cargar(); formularioAbierto = false;
      avisos.success({ title: 'Usuario guardado. Los permisos se aplican a sus próximas solicitudes.' });
    } catch (error) { errorFormulario = error.message; if (error.status === 401) informarError(error); }
    finally { guardando = false; }
  }
  async function filtrar(evento) { evento.preventDefault(); offset = 0; await cargar(); }
  async function cambiarPagina(paso) { offset = Math.max(0, offset + paso * limite); await cargar(); }
</script>

<svelte:head><title>Usuarios y roles · Inventario TI</title></svelte:head>
<Catalogo>
<div class="usuarios">
  <div class="cabecera-modulo">
    <Header titulo="Usuarios y roles" subtitulo="Administra el acceso del equipo de TI. Los permisos se acumulan cuando una cuenta tiene varios roles." />
    {#if administrador}<button bind:this={botonCrear} type="button" on:click={abrirFormulario}>Nuevo usuario</button>{/if}
  </div>
  {#if $sesion.estado === 'error'}<p class="error" role="alert">{$sesion.error}</p>{/if}
  {#if $sesion.estado === 'autenticada' && !administrador}<p class="error" role="alert">Esta sección requiere el rol de administrador.</p><a href="/">Volver al inicio</a>
  {:else if $sesion.estado === 'autenticada' && administrador}
    <section class="listado" aria-labelledby="titulo-usuarios">
      <div class="cabecera-listado">
        <h2 id="titulo-usuarios">Cuentas registradas</h2>
        <span class="total">{total} {total === 1 ? 'usuario' : 'usuarios'}</span>
      </div>
      <form class="barra" on:submit={filtrar}>
        <div><label for="buscar-usuario">Buscar usuario</label><input id="buscar-usuario" type="search" bind:value={busqueda} placeholder="Nombre o correo" /></div>
        <div><label for="estado-usuario">Estado</label><select id="estado-usuario" bind:value={filtroActivo}><option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option></select></div>
        <button type="submit" disabled={cargando || guardando}>Consultar</button>
      </form>
      {#if errorOperacion}<p class="error" role="alert">{errorOperacion}</p>{/if}
      {#if cargando}<p class="carga" role="status">Cargando usuarios…</p>
      {:else if !errorOperacion && !registros.length}<div class="vacio">No hay usuarios para esta consulta.</div>
      {:else if registros.length}
        <TablaCatalogo etiqueta="Listado de usuarios" ayudaId="ayuda-tabla-usuarios">
          <thead><tr><th scope="col">Usuario</th><th scope="col">Correo</th><th scope="col">Roles</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
          <tbody>
            {#each registros as registro (registro.id)}
              <tr class:seleccionado={idEditando === registro.id}>
                <td><strong>{registro.nombre_completo}</strong>{#if registro.id === $sesion.usuario.id}<span class="subdato">Tu cuenta</span>{/if}</td>
                <td>{registro.correo}</td>
                <td>
                  <div class="roles-celda">
                    {#each registro.roles as codigo}
                      <span class="rol-badge">{rolesDisponibles.find((rol) => rol.codigo === codigo)?.nombre || codigo}</span>
                    {/each}
                  </div>
                </td>
                <td><span class="estado" class:inactivo={!registro.activo}>{registro.activo ? 'Activo' : 'Inactivo'}</span></td>
                <td><button class="secundario" on:click={(evento) => prepararEdicion(evento, registro.id)} disabled={guardando || cargandoEdicion} aria-label={`Editar ${registro.nombre_completo}`}>Editar</button></td>
              </tr>
            {/each}
          </tbody>
        </TablaCatalogo>
      {/if}
      <div class="paginacion">
        <span>{total} usuarios · Página {Math.floor(offset / limite) + 1}</span>
        <div class="acciones">
          <button class="secundario" disabled={!offset || cargando} on:click={() => cambiarPagina(-1)}>Anterior</button>
          <button class="secundario" disabled={offset + limite >= total || cargando} on:click={() => cambiarPagina(1)}>Siguiente</button>
        </div>
      </div>
    </section>

    <Dialogo abierto={formularioAbierto} titulo={cargandoEdicion ? 'Cargando usuario' : idEditando ? 'Editar usuario' : 'Crear usuario'} descripcion="Los permisos se acumulan cuando una cuenta tiene varios roles." amplio ocupado={guardando || cargandoEdicion} cerrar={cerrarFormulario} enfocar={() => campoNombre} devolverFoco={() => disparadorFormulario?.isConnected ? disparadorFormulario : botonCrear}>
      {#if formularioAbierto}
        {#if cargandoEdicion}<p class="carga" role="status">Cargando datos de la cuenta…</p>{:else}<form on:submit={guardar} aria-busy={guardando}>
          {#if errorFormulario}<p class="error" role="alert">{errorFormulario}</p>{/if}
          <fieldset class="campos-modal" disabled={guardando || cargando}>
            <div class="campos">
              <div><label for="nombre-usuario">Nombre completo</label><input id="nombre-usuario" bind:this={campoNombre} bind:value={nombreCompleto} required maxlength="255" autocomplete="off" /></div>
              <div><label for="correo-usuario">Correo de acceso</label><input id="correo-usuario" type="email" bind:value={correo} required maxlength="254" autocomplete="off" /></div>
              {#if !idEditando}<div><label for="password-usuario">Contraseña inicial</label><input id="password-usuario" type="password" bind:value={contrasena} required minlength="8" maxlength="256" autocomplete="new-password" /><p class="ayuda">Mínimo 8 caracteres. Comunícala al usuario por un canal seguro.</p></div>{/if}
              {#if idEditando}<div><label for="activo-usuario">Estado de la cuenta</label><select id="activo-usuario" bind:value={activo} disabled={propiaCuenta}><option value={true}>Activo</option><option value={false}>Inactivo</option></select>{#if propiaCuenta}<p class="ayuda">No puedes desactivar tu propia cuenta.</p>{/if}</div>{/if}
              <fieldset class="amplio grupo-roles">
                <legend>Roles de acceso</legend>
                <div class="opciones-roles">
                  {#each rolesDisponibles as rol (rol.codigo)}
                    <label class="opcion-rol"><input type="checkbox" bind:group={roles} value={rol.codigo} disabled={propiaCuenta && rol.codigo === 'admin'} />{rol.nombre}</label>
                  {/each}
                </div>
                <p class="ayuda">Administrador configura usuarios y catálogos; encargado opera el inventario; técnico registra movimientos; auditor consulta información.</p>
              </fieldset>
            </div>
            <div class="acciones"><button type="submit">{guardando ? 'Guardando…' : 'Guardar usuario'}</button><button type="button" class="secundario" on:click={cerrarFormulario}>Cancelar</button></div>
          </fieldset>
        </form>{/if}
      {/if}
    </Dialogo>
    <Avisos {avisos} />
  {:else if $sesion.estado === 'cargando'}<p class="carga" role="status">Recuperando sesión…</p>{/if}
</div>
</Catalogo>

<style>
  .usuarios { min-width: 0; }
  .cabecera-modulo { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin-bottom: 18px; }
  .cabecera-modulo :global(header) { margin: 0; }
  .cabecera-listado {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin-bottom: 12px;
  }
  .cabecera-listado h2 { margin: 0; font: 600 15px/1.2 var(--display); color: var(--ink); }
  .total, .subdato { color: var(--dim-text); font: 400 11px var(--mono); }
  .subdato { display: block; margin-top: 3px; }
  .roles-celda { display: flex; flex-wrap: wrap; gap: 6px; }
  .rol-badge {
    display: inline-block;
    padding: 2px 6px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    background: var(--raised);
    color: var(--muted);
    font-size: 10px;
    font-weight: 500;
  }
  tr.seleccionado { background: var(--raised); }
  fieldset { border: 0; padding: 0; min-width: 0; }
  legend { margin-bottom: 8px; color: var(--ink); font: 500 11px var(--mono); letter-spacing: .04em; text-transform: uppercase; }
  .campos-modal { border: 0; padding: 0; min-width: 0; }
  .grupo-roles { padding: 10px; border: 1px solid var(--line); border-radius: 4px; }
  .opciones-roles { display: flex; flex-wrap: wrap; gap: 6px 16px; }
  .usuarios label.opcion-rol { display: flex; align-items: center; gap: 8px; min-height: 40px; margin: 0; color: var(--muted); font-size: 12px; font-weight: 500; cursor: pointer; }
  .usuarios label.opcion-rol input { width: 18px; height: 18px; min-height: 18px; flex: 0 0 18px; accent-color: var(--accent); }
  @media (max-width: 540px) { .cabecera-modulo { align-items: start; flex-direction: column; } }
</style>

