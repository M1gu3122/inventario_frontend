<script>
  export let usuario = null;
  export let estadoSesion = 'cargando';
  export let esMovil = null;
  export let menuAbierto = false;
  export let navegacionCompacta = false;
  export let botonNavegacion = null;
  export let alternarNavegacion;
  export let abrirPaleta;
  export let salir;
  export let tema = 'dark';
  export let alternarTema;

  $: etiquetaNavegacion = esMovil
    ? 'Menú de navegación'
    : navegacionCompacta ? 'Expandir navegación' : 'Contraer navegación';
</script>

<header>
  <div class="controles">
    <button
      type="button"
      aria-label={etiquetaNavegacion}
      aria-controls={esMovil ? 'menu-movil' : 'navegacion-principal'}
      aria-expanded={esMovil ? menuAbierto : undefined}
      aria-haspopup={esMovil ? 'dialog' : undefined}
      title={etiquetaNavegacion}
      disabled={esMovil === null}
      bind:this={botonNavegacion}
      on:click={alternarNavegacion}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {#if esMovil}
          <path d={menuAbierto ? 'm6 6 12 12M18 6 6 18' : 'M4 6h16M4 12h16M4 18h16'} />
        {:else}
          <path d="M3 4h18v16H3zM9 4v16" />
          <path d={navegacionCompacta ? 'm13 9 3 3-3 3' : 'm16 9-3 3 3 3'} />
        {/if}
      </svg>
      <span class="texto-menu">Menú</span>
    </button>
    <strong class="marca-movil">Inventario TI</strong>
  </div>

  <div class="acciones">
  {#if usuario}
    <button class="comandos" type="button" aria-label="Ir a un módulo" aria-haspopup="dialog" aria-controls="paleta-comandos" aria-keyshortcuts="Control+K Meta+K" title="Ir a un módulo (Ctrl+K / ⌘K)" on:click={abrirPaleta}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 6 6 6-6 6m9 0h7" /></svg>
      <span class="texto-comandos">Ir a módulo</span>
    </button>
  {/if}
  <button class="tema" type="button" aria-label={tema === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro'} title={tema === 'dark' ? 'Tema claro' : 'Tema oscuro'} on:click={alternarTema}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {#if tema === 'dark'}<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>
      {:else}<path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/>{/if}
    </svg>
  </button>
  {#if estadoSesion === 'cargando'}
    <span class="estado-sesion" role="status">Verificando sesión…</span>
  {:else if usuario}
    <div class="cuenta">
      <span class="correo" title={usuario.email}>{usuario.email}</span>
      <button type="button" on:click={salir}>Cerrar sesión</button>
    </div>
  {:else}
    <a href="/login">Iniciar sesión</a>
  {/if}
  </div>
</header>

<style>
  header {
    display: flex;
    min-height: 58px;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 8px clamp(12px, 2.5vw, 32px);
    border-bottom: 1px solid var(--line);
    color: var(--ink);
    background: color-mix(in srgb, var(--bg) 90%, transparent);
    backdrop-filter: blur(8px);
    font-size: 14px;
  }

  .controles, .cuenta, .acciones { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .acciones { margin-inline-start: auto; }
  .cuenta { margin-inline-start: auto; }
  .correo { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--color-texto-secundario); }
  .estado-sesion { color: var(--color-texto-secundario); text-align: end; }
  .marca-movil, .texto-menu { display: none; }
  .comandos { padding-inline: 8px; }
  .comandos svg { width: 16px; height: 16px; }

  button, a {
    display: inline-flex;
    min-width: 34px;
    min-height: 34px;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 10px;
    border: 1px solid var(--line-2);
    border-radius: 5px;
    color: var(--ink);
    background: var(--raised);
    font-weight: 500;
    text-decoration: none;
    white-space: nowrap;
  }

  button { cursor: pointer; }
  button:hover, a:hover { border-color: var(--dim); }
  .tema { width: 36px; height: 36px; border-radius: 50%; font-size: 18px; }
  svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

  @media (max-width: 960px) {
    .marca-movil, .texto-menu { display: inline; }
    .marca-movil { min-width: 0; white-space: nowrap; font-family: var(--display); font-size: 15px; }
    .controles { flex: 1; }
    .acciones { flex: none; }
    button, a { min-width: 44px; min-height: 44px; }
  }

  @media (max-width: 600px) {
    .marca-movil { overflow: hidden; text-overflow: ellipsis; }
    .correo, .texto-comandos, .controles .texto-menu { display: none; }
    header { gap: 8px; padding-inline: 10px; }
    .controles, .acciones { gap: 6px; }
  }
</style>
