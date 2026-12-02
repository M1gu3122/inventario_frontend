<script>
  export let mensaje;
</script>

<div class="carga-tabla" role="status">
  <p>{mensaje}</p>
  <div class="filas" aria-hidden="true">
    {#each [1, 2, 3] as fila (fila)}
      <div><span></span><span></span><span></span></div>
    {/each}
  </div>
</div>

<style>
  .carga-tabla { overflow: hidden; border: 1px solid var(--line); border-radius: 5px; background: var(--panel); }
  p { margin: 0; padding: 10px 12px; color: var(--muted); font-size: 12px; }
  .filas div { display: grid; grid-template-columns: 1fr 2fr 1fr; gap: 12px; padding: 12px; border-top: 1px solid var(--line); }
  span { width: 75%; height: 8px; border-radius: 3px; background: var(--raised); }
  .filas div:nth-child(2) span { width: 58%; }
</style>
