<script>
  import { Toast } from '@skeletonlabs/skeleton-svelte';

  export let avisos;
</script>

<Toast.Group toaster={avisos} class="avisos" style="z-index: 19" aria-label="Notificaciones (Alt+T)">
  {#snippet children(toast)}
    <Toast toast={toast} class="aviso">
      <Toast.Title>{toast.title}</Toast.Title>
      <Toast.CloseTrigger class="secundario" aria-label="Cerrar notificación">Cerrar</Toast.CloseTrigger>
    </Toast>
  {/snippet}
</Toast.Group>

<style>
  :global(.avisos) { width: min(26rem, calc(100% - 32px)); }
  :global(.avisos .aviso) {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 12px 10px 16px;
    border: 1px solid var(--line-2);
    border-radius: 5px;
    background: var(--raised);
    color: var(--ink);
    font: 500 13px/1.4 var(--body);
    box-shadow: 0 8px 24px rgb(0 0 0 / 35%);
  }
  :global(.avisos .aviso button) { min-height: 32px; border: 1px solid var(--line-2); border-radius: 4px; background: transparent; color: var(--muted); font: 500 11px var(--body); cursor: pointer; }
  :global(.avisos .aviso button:hover) { background: var(--panel); color: var(--ink); }
  :global(.avisos .aviso button:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
  :global(.avisos .aviso[data-state="closed"]) { visibility: hidden; }
  @media print { :global(.avisos) { display: none; } }
</style>
