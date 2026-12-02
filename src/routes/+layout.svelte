<script>
  import { setContext, onMount } from 'svelte';
  import { writable } from 'svelte/store';
  import { goto, beforeNavigate, afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import Navbar from '#lib/components/Navbar.svelte';
  import PaletaComandos from '#lib/components/PaletaComandos.svelte';
  import Topbar from '#lib/components/Topbar.svelte';
  import Footer from '#lib/components/Footer.svelte';
  import { restaurarSesion, cerrarSesion } from '#lib/services/api_auth.js';

  const sesion = writable({ estado: 'cargando', usuario: null, error: '' });
  let rutaActual = page.url.pathname;
  let anchoVentana;
  let menuMovil;
  let paleta;
  let enlaceInicio;
  let botonNavegacion;
  let menuAbierto = false;
  let navegacionCompacta = false;
  let tema = 'dark';
  $: esMovil = anchoVentana == null ? null : anchoVentana <= 960;
  $: if (!esMovil) menuAbierto = false;

  beforeNavigate(({ to, willUnload }) => {
    if (to && !willUnload) {
      cerrarMenu();
      if (paleta?.open) paleta.close();
    }
  });
  afterNavigate(() => { rutaActual = page.url.pathname; });
  setContext('sesion', sesion);

  onMount(async () => {
    tema = localStorage.getItem('inventario-theme') || 'dark';
    document.documentElement.dataset.theme = tema;
    try {
      const usuario = await restaurarSesion();
      sesion.set({ estado: usuario ? 'autenticada' : 'anonima', usuario, error: '' });
    } catch (error) {
      sesion.set({ estado: 'error', usuario: null, error: error.message });
    }
  });

  function alternarTema() {
    tema = tema === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = tema;
    localStorage.setItem('inventario-theme', tema);
  }

  async function salir() {
    try {
      await cerrarSesion();
      sesion.set({ estado: 'anonima', usuario: null, error: '' });
      await goto('/login');
    } catch (error) {
      sesion.update((actual) => ({ ...actual, error: error.message }));
    }
  }

  function abrirPaleta() {
    if (!paleta || paleta.open || document.querySelector('dialog[open], [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return false;
    paleta.showModal();
    paleta.querySelector('input')?.focus();
    return true;
  }

  function activarAtajo(evento) {
    if (evento.defaultPrevented || evento.repeat || evento.isComposing || evento.altKey || evento.shiftKey) return;
    if (!(evento.ctrlKey || evento.metaKey) || evento.key.toLowerCase() !== 'k') return;
    if (evento.target instanceof Element && evento.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    if (abrirPaleta()) evento.preventDefault();
  }

  function alternarNavegacion() {
    if (!esMovil) {
      navegacionCompacta = !navegacionCompacta;
      return;
    }

    menuMovil?.showModal();
    menuAbierto = Boolean(menuMovil?.open);
    enlaceInicio?.focus({ preventScroll: true });
  }

  function cerrarMenu() {
    if (!menuMovil?.open) return;
    menuMovil.close();
    menuAbierto = false;
    botonNavegacion?.focus({ preventScroll: true });
  }
</script>

<svelte:head><title>Inventario TI</title></svelte:head>
<svelte:window bind:innerWidth={anchoVentana} on:keydown={activarAtajo} />

{#if rutaActual !== '/login'}
  <div class="aplicacion" class:navegacion-compacta={navegacionCompacta}>
    <div class="barra-superior">
      <Topbar usuario={$sesion.usuario} estadoSesion={$sesion.estado} {esMovil} {menuAbierto} {navegacionCompacta} {tema} {alternarTema} bind:botonNavegacion {alternarNavegacion} {abrirPaleta} {salir} />
    </div>
    {#if esMovil}
      <dialog
        id="menu-movil"
        class="menu-movil"
        aria-label="Menú de navegación"
        bind:this={menuMovil}
        on:cancel|preventDefault={cerrarMenu}
      >
        <div class="panel-menu">
          <Navbar usuario={$sesion.usuario} {rutaActual} {cerrarMenu} bind:enlaceInicio />
        </div>
        <button type="button" class="fondo-menu" tabindex="-1" aria-label="Cerrar menú desde el fondo" on:click={cerrarMenu}></button>
      </dialog>
    {:else}
      <div class="barra-lateral">
        <Navbar usuario={$sesion.usuario} {rutaActual} />
      </div>
    {/if}
    {#if $sesion.usuario}
      <PaletaComandos usuario={$sesion.usuario} {rutaActual} bind:dialogo={paleta} />
    {/if}
    <div class="cuerpo">
      <main id="contenido"><slot /></main>
      <Footer />
    </div>
  </div>
{:else}
  <main id="contenido"><slot /></main>
{/if}

<style lang="postcss">
  :global {
    @import 'tailwindcss';
    @import '@skeletonlabs/skeleton';
    @import '@skeletonlabs/skeleton/themes/cerberus';
  }

  :global(:root) {
    --bg: #101214; --panel: #171a1f; --raised: #1e2228; --line: #2b3139; --line-2: #3a414c;
    --ink: #ebe7de; --muted: #a1a8b2; --dim: #737b86; --accent: #c5f25b; --accent-ink: #141a08;
    --dim-text: #929ba7; --accent-text: var(--accent); --focus: var(--accent-text);
    --ok: #4fd1a5; --info: #7db4ff; --warn: #f0b35a; --move: #b99cff; --bad: #ff7d6e;
    --display: 'Bricolage Grotesque', 'Segoe UI', system-ui, sans-serif;
    --body: 'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif;
    --mono: 'IBM Plex Mono', Consolas, monospace;
  }
  :global(html[data-theme='light']) {
    --bg:#f5f6f7; --panel:#fff; --raised:#f0f2f4; --line:#d8dce0; --line-2:#c5c9cd;
    --ink:#1a1c1e; --muted:#5a6067; --dim:#8a9098; --accent:#8ec700; --accent-ink:#1a1c1e;
    --dim-text:#616872; --accent-text:#405a00;
    --ok:#006747; --info:#1f559c; --warn:#815000; --move:#5b35a2; --bad:#a82a22;
  }
  :global(body) { margin: 0; background: var(--bg); color: var(--ink); font: 400 14px/1.45 var(--body); -webkit-font-smoothing: antialiased; transition: background .18s, color .18s; }
  :global(button), :global(input) { font: inherit; }
  :global(button), :global(a), :global(input) { outline-offset: 4px; }
  :global(:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
  :global(button:disabled) { cursor: wait; opacity: .65; }
  :global(a) { color: var(--accent-text); }
  :global(h1) { text-wrap: balance; letter-spacing: -.02em; font: 700 28px/1.1 var(--display); }
  :global(.pagina-catalogo h1) { font-size: 30px; font-weight: 650; line-height: 1.2; margin: 0 0 10px; }
  :global(.pagina-catalogo .descripcion) { color: #52666d; line-height: 1.6; margin: 0 0 32px; max-width: 70ch; }
  :global(.pagina-catalogo .barra) { display: flex; align-items: end; gap: 14px; flex-wrap: wrap; margin-bottom: 20px; }
  :global(.pagina-catalogo label) { display: block; font-size: 14px; font-weight: 600; margin-bottom: 7px; }
  :global(.pagina-catalogo input), :global(.pagina-catalogo select), :global(.pagina-catalogo textarea) { background: white; border: 1px solid #bac9cc; border-radius: 6px; padding: 10px 12px; min-height: 44px; width: 100%; color: #1c3035; font: inherit; }
  :global(.pagina-catalogo button) { min-height: 44px; padding: 10px 16px; background: #145b52; border: 1px solid #145b52; color: white; border-radius: 6px; cursor: pointer; font-weight: 600; }
  :global(.pagina-catalogo button:hover:not(:disabled)) { background: #0c493f; }
  :global(.pagina-catalogo button.secundario) { background: white; color: #145b52; border-color: #bac9cc; }
  :global(.pagina-catalogo button.secundario:hover:not(:disabled)) { background: #edf4f2; }
  :global(.pagina-catalogo .tabla) { overflow-x: auto; border-block: 1px solid #d5dfe2; background: white; }
  :global(.pagina-catalogo table) { width: 100%; border-collapse: collapse; font-size: 14px; }
  :global(.pagina-catalogo th), :global(.pagina-catalogo td) { text-align: left; padding: 14px 16px; border-bottom: 1px solid #e5ebed; }
  :global(.pagina-catalogo th) { color: #52666d; background: #eef3f3; font-size: 12px; font-weight: 650; }
  :global(.pagina-catalogo .estado) { display: inline-block; padding: 4px 8px; border-radius: 4px; background: #e7f2ed; color: #145b52; font-size: 12px; }
  :global(.pagina-catalogo .estado.inactivo) { color: #52666d; background: #edf0f2; }
  :global(.pagina-catalogo .paginacion) { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 18px; font-size: 14px; color: #52666d; }
  :global(.pagina-catalogo .acciones) { display: flex; gap: 10px; flex-wrap: wrap; }
  :global(.pagina-catalogo .editor) { margin-top: 36px; background: white; padding: 26px; border: 1px solid #d5dfe2; border-radius: 10px; }
  :global(.pagina-catalogo h2) { font-size: 20px; font-weight: 650; margin: 0 0 24px; }
  :global(.pagina-catalogo .campos) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin-bottom: 24px; }
  :global(.pagina-catalogo .amplio) { grid-column: 1 / -1; }
  :global(.pagina-catalogo .error) { color: #9c2332; background: #fff0f1; padding: 14px; border-radius: 6px; margin: 18px 0; line-height: 1.5; }
  :global(.pagina-catalogo .exito) { color: #145b52; background: #e7f2ed; padding: 14px; border-radius: 6px; margin: 18px 0; }
  :global(.pagina-catalogo .vacio) { padding: 36px 20px; color: #52666d; line-height: 1.6; background: white; }
  :global(.pagina-catalogo .ayuda) { font-size: 13px; color: #52666d; line-height: 1.6; margin: 8px 0; }
  @media (max-width: 600px) { :global(.pagina-catalogo .campos) { grid-template-columns: 1fr; } :global(.pagina-catalogo .editor) { padding: 18px; } }
  .aplicacion {
    --color-navegacion: var(--panel); --color-primario: var(--accent); --color-lienzo: var(--bg);
    --color-superficie: var(--panel); --color-texto: var(--ink); --color-texto-secundario: var(--muted); --color-borde: var(--line);

    --ancho-barra-lateral: 220px;

    display: grid;
    grid-template-columns: var(--ancho-barra-lateral) minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    grid-template-areas: 'lateral superior' 'lateral cuerpo';
    min-height: 100svh;
    background: var(--color-lienzo);
  }

  .barra-superior { grid-area: superior; min-width: 0; }
  .barra-lateral {
    grid-area: lateral;
    background: var(--color-navegacion);
  }

  .cuerpo { grid-area: cuerpo; display: flex; min-width: 0; flex-direction: column; }
  .cuerpo main { width: min(1440px, 100%); margin: auto; flex: 1; min-height: calc(100svh + 1px); padding: 28px; }

  @media (max-width: 1200px) { .aplicacion { --ancho-barra-lateral: 220px; } }
  .navegacion-compacta { --ancho-barra-lateral: 72px; }

  :global(html:has(.menu-movil[open])) { overflow: hidden; }

  .menu-movil[open] {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-columns: min(290px, 80vw) 1fr;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
  }
  .menu-movil::backdrop { background: rgb(0 0 0 / 58%); }
  .panel-menu { overflow-y: auto; overscroll-behavior: contain; background: var(--color-navegacion); }
  .fondo-menu { padding: 0; border: 0; background: transparent; cursor: pointer; }

  @media (max-width: 960px) {
    .aplicacion {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'superior' 'cuerpo';
    }
    .barra-superior { position: sticky; top: 0; z-index: 2; }
    .barra-lateral { display: none; }
  }
  @media (max-width: 600px) { .cuerpo main { padding: 28px 20px; } }
</style>
