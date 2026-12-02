<script>
  export let etiqueta;
  export let ayudaId = undefined;

  function desplazarConTeclado(evento) {
    const region = evento.currentTarget;
    if (evento.target !== region || evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
    if (region.scrollWidth <= region.clientWidth) return;

    evento.preventDefault();
    const direccion = evento.key === 'ArrowRight' ? 1 : -1;
    region.scrollLeft += direccion * Math.max(40, region.clientWidth / 4);
  }
</script>

<p class="ayuda-tabla" class:ayuda-tabla-ancha={ayudaId} id={ayudaId}>Desplaza la tabla para ver más columnas.</p>
<!-- svelte-ignore a11y_no_noninteractive_tabindex a11y_no_noninteractive_element_interactions (La región desplazable necesita foco y teclas de dirección.) -->
<div class="tabla" role="region" aria-label={etiqueta} aria-describedby={ayudaId} tabindex="0" on:keydown={desplazarConTeclado}>
  <table><slot /></table>
</div>

<style>
  .ayuda-tabla {
    display: none;
    margin: 0 0 7px;
    color: var(--muted);
    font-size: 11px;
  }

  .tabla {
    max-width: 100%;
    overflow-x: auto;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--panel);
    scrollbar-color: var(--line-2) var(--panel);
  }

  table {
    width: 100%;
    min-width: var(--ancho-minimo-tabla, 36rem);
    border-collapse: collapse;
    font-size: 12px;
  }

  table :global(th),
  table :global(td) {
    padding: 8px 10px;
    text-align: left;
    overflow-wrap: break-word;
  }

  table :global(th) {
    color: var(--dim-text);
    background: var(--panel);
    border-bottom: 1px solid var(--line);
    font: 500 10px/1.3 var(--mono);
    letter-spacing: .055em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  table :global(td) { border-top: 1px solid var(--line); color: var(--muted); }
  table :global(td strong) { color: var(--ink); font-weight: 500; }
  table :global(tbody tr:hover) { background: var(--raised); }
  table :global(tbody tr:focus-within) { outline: 1px solid var(--line-2); outline-offset: -1px; background: var(--raised); }
  table :global(.estado) { display: inline-flex; align-items: center; gap: 6px; padding: 2px 7px; border: 1px solid currentColor; border-radius: 3px; font-size: 11px; white-space: nowrap; }
  table :global(.estado::before) { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  table :global(.estado.inactivo) { color: var(--dim-text); background: var(--raised); }
  table :global(.rol-badge), table :global(.campo-badge) { display: inline-flex; padding: 1px 6px; border: 1px solid var(--line-2); border-radius: 3px; color: var(--muted); background: var(--raised); font-size: 10px; line-height: 1.45; }
  table :global(.codigo) { color: var(--muted); font: 400 11px var(--mono); }

  @media (max-width: 1110px) { .ayuda-tabla-ancha { display: block; } }
  @media (max-width: 660px) { .ayuda-tabla { display: block; } }
</style>
