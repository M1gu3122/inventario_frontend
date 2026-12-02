<script>
  import { obtenerGruposVisibles } from '#lib/components/Navbar.svelte';

  export let usuario;
  export let rutaActual;
  export let dialogo = null;

  let entrada;
  let lista;
  let consulta = '';

  function normalizar(texto) {
    return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');
  }

  $: termino = normalizar(consulta.trim());
  $: modulos = obtenerGruposVisibles(usuario).flatMap(({ etiqueta, enlaces }) =>
    enlaces.filter((enlace) => normalizar(enlace.etiqueta).includes(termino))
      .map((enlace) => ({ ...enlace, grupo: etiqueta }))
  );

  function moverFoco(evento) {
    if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.isComposing) return;
    if (evento.key === 'Escape') {
      evento.preventDefault();
      dialogo.close();
      return;
    }

    const enlaces = Array.from(lista.querySelectorAll('a'));
    if (evento.key === 'Enter' && evento.target === entrada && enlaces.length) {
      evento.preventDefault();
      enlaces[0].click();
    } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      const indice = enlaces.indexOf(evento.target);
      if (evento.target !== entrada && indice === -1) return;
      evento.preventDefault();
      const siguiente = evento.key === 'ArrowDown' ? indice + 1 : indice - 1;
      (enlaces[siguiente] ?? entrada).focus();
    }
  }
</script>

<dialog id="paleta-comandos" bind:this={dialogo} aria-labelledby="titulo-paleta" on:close={() => consulta = ''}>
  <div class="cabecera">
    <h2 id="titulo-paleta">Ir a un módulo</h2>
    <button type="button" class="cerrar" on:click={() => dialogo.close()} aria-label="Cerrar paleta" title="Cerrar (Esc)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
    </button>
  </div>
  <div class="busqueda">
    <label for="filtrar-modulos">Filtrar módulos</label>
    <input id="filtrar-modulos" bind:this={entrada} bind:value={consulta} on:keydown={moverFoco} type="search" autocomplete="off" />
  </div>
  <ul bind:this={lista}>
    {#each modulos as { ruta, etiqueta, icono, grupo } (ruta)}
      <li>
        <a href={ruta} aria-current={rutaActual === ruta ? 'page' : undefined} on:keydown={moverFoco} on:click={() => dialogo.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icono} /></svg>
          <span>{etiqueta}</span>
          <small>{grupo}</small>
        </a>
      </li>
    {/each}
  </ul>
  {#if !modulos.length}<p class="vacio" role="status">No hay módulos que coincidan.</p>{/if}
  <p class="teclas"><kbd>↑</kbd> <kbd>↓</kbd> Recorrer <kbd>Enter</kbd> Abrir <kbd>Esc</kbd> Cerrar</p>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: min(15vh, 100px) 0 auto;
    width: min(40rem, calc(100% - 24px));
    max-height: calc(100dvh - min(15vh, 100px) - 12px);
    margin: 0 auto;
    padding: 0;
    border: 1px solid var(--line-2);
    border-radius: 8px;
    background: var(--panel);
    color: var(--ink);
    box-shadow: 0 20px 50px rgb(0 0 0 / 45%);
    overflow: hidden;
  }
  dialog[open] { display: flex; flex-direction: column; animation: abrir .15s ease-out; }
  dialog::backdrop { background: rgb(0 0 0 / 55%); }
  :global(html:has(#paleta-comandos[open])) { overflow: hidden; }
  .cabecera { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  h2 { margin: 0; font: 600 18px/1.2 var(--display); }
  .cerrar { display: grid; place-items: center; width: 34px; height: 34px; border: 1px solid var(--line-2); border-radius: 4px; cursor: pointer; }
  .cerrar:hover { background: var(--raised); }
  .busqueda { padding: 10px 12px; }
  label { display: block; margin-bottom: 4px; color: var(--muted); font-size: 12px; }
  input { width: 100%; min-height: 34px; padding: 0 8px; border: 1px solid var(--line-2); border-radius: 4px; background: var(--bg); color: var(--ink); }
  ul { min-height: 0; max-height: 22rem; margin: 0; padding: 3px; overflow: auto; overscroll-behavior: contain; list-style: none; }
  li + li { border-top: 1px solid var(--line); }
  a { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 5px 9px; color: var(--ink); text-decoration: none; }
  a:hover, a:focus-visible, a[aria-current='page'] { background: var(--raised); }
  a:focus-visible { outline-offset: -2px; }
  small { margin-inline-start: auto; color: var(--muted); font-size: 11px; text-align: end; }
  svg { flex: none; width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .vacio { margin: 0; padding: 16px 12px; text-align: center; color: var(--muted); }
  .teclas { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 0; padding: 8px 12px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11px; }
  kbd { padding: 1px 4px; border: 1px solid var(--line-2); border-radius: 3px; background: var(--raised); font: 400 11px var(--mono); }
  @keyframes abrir { from { opacity: 0; transform: translateY(-5px); } }
  @media (pointer: coarse) {
    .cerrar { width: 44px; height: 44px; }
    input, a { min-height: 44px; }
    .teclas { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }
  @media print { dialog { display: none; } }
</style>
