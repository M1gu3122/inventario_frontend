<script module>
  const grupos = [
    {
      etiqueta: 'Espacio de trabajo',
      enlaces: [
        { ruta: '/', etiqueta: 'Inicio', icono: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
        { ruta: '/activos', etiqueta: 'Activos', icono: 'M3 4h18v13H3zM8 21h8m-4-4v4' },
        { ruta: '/documentos', etiqueta: 'Documentos', roles: ['admin', 'encargado'], icono: 'M6 2h8l4 4v16H6zM14 2v5h4M9 12h6m-6 4h6' },
        { ruta: '/propuestas', etiqueta: 'Propuestas', roles: ['encargado'], icono: 'M8 3H3v5m13-5h5v5m0 8v5h-5m-8 0H3v-5m1-4h16' },
        { ruta: '/importacion', etiqueta: 'Importación CSV', roles: ['encargado'], icono: 'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6' }
      ]
    },
    {
      etiqueta: 'Organización',
      enlaces: [
        { ruta: '/ubicaciones', etiqueta: 'Ubicaciones', icono: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z' },
        { ruta: '/empleados', etiqueta: 'Empleados', icono: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-6-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8' },
        { ruta: '/categorias', etiqueta: 'Categorías', icono: 'M3 3h8l10 10-8 8L3 11V3Zm5 5h.01' },
        { ruta: '/licencias', etiqueta: 'Licencias', icono: 'M15 3a6 6 0 0 0-5 9L3 19v2h4v-3h3v-3l3-2a6 6 0 1 0 2-10Zm3 5h.01' },
        { ruta: '/garantias', etiqueta: 'Garantías', icono: 'M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4' }
      ]
    },
    {
      etiqueta: 'Gestión y control',
      enlaces: [
        { ruta: '/reportes', etiqueta: 'Reportes', roles: ['admin', 'auditor'], icono: 'M3 3v18h18M8 17v-4m5 4V8m5 9V5' },
        { ruta: '/auditoria', etiqueta: 'Auditoría', roles: ['admin', 'auditor'], icono: 'M8 4H5v17h14V4h-3M8 3h8v4H8zM8 12h8m-8 4h6' },
        { ruta: '/usuarios', etiqueta: 'Usuarios', roles: ['admin'], icono: 'M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2m-4-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z' }
      ]
    }
  ];

  export function obtenerGruposVisibles(usuario) {
    if (!usuario) return [];

    return grupos.map(({ etiqueta, enlaces }) => ({
      etiqueta,
      enlaces: enlaces.filter(({ roles }) => !roles || roles.some((rol) => usuario.roles.includes(rol)))
    })).filter(({ enlaces }) => enlaces.length > 0);
  }
</script>

<script>
  export let usuario = null;
  export let rutaActual = '/';
  export let cerrarMenu = null;
  export let enlaceInicio = null;

  $: gruposVisibles = obtenerGruposVisibles(usuario);
</script>

<nav id="navegacion-principal" aria-label="Navegación principal">
  <div class="cabecera">
    <a class="marca" href="/" aria-label="Inventario TI, inicio" aria-current={rutaActual === '/' && !usuario ? 'page' : undefined} bind:this={enlaceInicio}>
      <span class="simbolo" aria-hidden="true"></span>
      <span class="etiqueta">Inventario <strong>TI</strong></span>
    </a>
    {#if cerrarMenu}
      <button type="button" class="cerrar-menu" on:click={cerrarMenu} aria-label="Cerrar menú">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
    {/if}
  </div>

  {#each gruposVisibles as grupo (grupo.etiqueta)}
    <div class="grupo">
      <p aria-hidden="true">{grupo.etiqueta}</p>
      <ul aria-label={grupo.etiqueta}>
        {#each grupo.enlaces as { ruta, etiqueta, icono } (ruta)}
          <li>
            <a href={ruta} aria-label={etiqueta} title={etiqueta} aria-current={rutaActual === ruta ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icono} /></svg>
              <span class="etiqueta">{etiqueta}</span>
            </a>
          </li>
        {/each}
      </ul>
    </div>
  {/each}
</nav>

<style>
  nav {
    padding: 14px 12px;
    color: var(--ink);
    background: var(--color-navegacion);
    border-right: 1px solid var(--line);
  }

  a {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 34px;
    padding: 4px 8px;
    border: 1px solid transparent;
    border-radius: 5px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 500;
    text-decoration: none;
  }

  a:hover, a[aria-current='page'] { color: var(--ink); background: var(--raised); }

  a[aria-current='page'] { border-color: var(--line-2); box-shadow: inset 2px 0 var(--accent); }
  a:focus-visible, .cerrar-menu:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
  .cabecera { display: flex; align-items: center; gap: 8px; margin-bottom: 20px; }
  .marca { flex: 1; color: var(--ink); gap: 10px; font: 700 18px/1 var(--display); }
  .cerrar-menu {
    display: grid;
    place-items: center;
    flex: none;
    width: 34px;
    height: 34px;
    border: 1px solid var(--line-2);
    border-radius: 5px;
    color: var(--ink);
    cursor: pointer;
  }
  .cerrar-menu:hover { background: var(--raised); }

  .grupo + .grupo { margin-top: 16px; }
  .grupo p { margin: 0 8px 6px; color: var(--dim-text); font: 500 11px var(--mono); letter-spacing: .08em; text-transform: uppercase; }

  .simbolo {
    display: grid;
    place-items: center;
    flex: none;
    width: 26px;
    height: 26px;
    border: 0;
    border-radius: 4px;
    background: var(--accent);
    color: var(--accent-ink);
    font: 500 12px var(--mono);
    font-weight: 750;
  }
  .simbolo::before { content: 'TI'; }

  ul { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
  svg { flex: none; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }

  @media (min-width: 961px) {
    nav {
      position: sticky;
      top: 0;
      max-height: 100svh;
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: var(--line-2) var(--color-navegacion);
    }

    :global(.navegacion-compacta) a { justify-content: center; padding-inline: 0; }
    :global(.navegacion-compacta) :is(.etiqueta, .grupo p) { display: none; }
  }

  @media (max-width: 960px) {
    nav { padding: 12px 16px; }
    .marca { padding-inline: 6px; }
  }
</style>
