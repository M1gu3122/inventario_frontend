<script>
  import { Dialog } from '@skeletonlabs/skeleton-svelte';

  export let abierto;
  export let titulo;
  export let descripcion = '';
  export let variante = 'modal';
  export let amplio = false;
  export let ocupado = false;
  export let cerrar;
  export let devolverFoco = undefined;
  export let enfocar = undefined;

  let botonCerrar;
</script>

<Dialog
  open={abierto}
  aria-label={titulo}
  role={variante === 'confirmacion' ? 'alertdialog' : 'dialog'}
  closeOnEscape={!ocupado}
  closeOnInteractOutside={variante === 'lateral' && !ocupado}
  initialFocusEl={() => enfocar?.() || (botonCerrar?.disabled ? null : botonCerrar)}
  finalFocusEl={devolverFoco}
  onOpenChange={({ open }) => { if (!open && !ocupado) cerrar(); }}
>
  <Dialog.Backdrop class="dialogo-fondo" />
  <Dialog.Positioner class={`dialogo-posicion ${variante}${amplio ? ' amplio-dialogo' : ''}`}>
    <Dialog.Content class="dialogo-superficie">
      <header>
        <Dialog.Title class="dialogo-titulo">
          {#snippet element(atributos)}<h2 {...atributos}>{titulo}</h2>{/snippet}
        </Dialog.Title>
        <button bind:this={botonCerrar} type="button" class="secundario" disabled={ocupado} on:click={cerrar}>Cerrar</button>
      </header>
      <div class="dialogo-cuerpo">
        {#if descripcion}<Dialog.Description class="dialogo-descripcion">{descripcion}</Dialog.Description>{/if}
        <slot />
      </div>
    </Dialog.Content>
  </Dialog.Positioner>
</Dialog>

<style>
  :global(.dialogo-fondo) {
    position: fixed;
    inset: 0;
    z-index: 20;
    background: rgb(0 0 0 / 55%);
  }
  :global(.dialogo-posicion) {
    position: fixed;
    inset: 0;
    z-index: 21;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    padding: 12px;
  }
  :global(.dialogo-superficie) {
    display: flex;
    flex-direction: column;
    width: min(100%, 40rem);
    max-height: calc(100dvh - 24px);
    min-width: 0;
    border: 1px solid var(--line-2);
    border-radius: 8px;
    background: var(--panel);
    color: var(--ink);
    box-shadow: 0 24px 60px rgb(0 0 0 / 50%);
    overflow: hidden;
  }
  :global(.dialogo-fondo[hidden]), :global(.dialogo-superficie[hidden]) { display: none; }
  :global(.dialogo-posicion.amplio-dialogo .dialogo-superficie) { width: min(100%, 60rem); }
  :global(.dialogo-posicion.confirmacion .dialogo-superficie) { width: min(100%, 33rem); }
  :global(.dialogo-posicion.lateral) { justify-items: end; align-items: stretch; padding: 0; }
  :global(.dialogo-posicion.lateral .dialogo-superficie) {
    max-height: 100dvh;
    border-radius: 5px 0 0 5px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 12px clamp(14px, 3vw, 24px);
    border-bottom: 1px solid var(--line);
  }
  :global(.dialogo-titulo) { margin: 0; color: var(--ink); font: 600 18px/1.2 var(--display); overflow-wrap: anywhere; }
  :global(.dialogo-superficie header button) { min-height: 34px; border: 1px solid var(--line-2); border-radius: 4px; background: transparent; color: var(--ink); font: 500 12px var(--body); cursor: pointer; }
  :global(.dialogo-superficie header button:hover:not(:disabled)) { background: var(--raised); }
  :global(.dialogo-superficie header button:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
  .dialogo-cuerpo {
    overflow: auto;
    overscroll-behavior: contain;
    padding: clamp(12px, 2vw, 18px);
  }
  :global(.dialogo-descripcion) { margin: 0 0 14px; font-size: 12px; color: var(--muted); }
  @media (max-width: 600px) {
    :global(.dialogo-posicion.lateral .dialogo-superficie) { border-radius: 0; }
  }
  @media print {
    :global(.dialogo-posicion), :global(.dialogo-fondo) { display: none; }
  }
</style>
