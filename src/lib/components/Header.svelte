<script>
  export let titulo;
  export let subtitulo = '';
</script>

<header>
  <h1>{titulo}</h1>
  {#if subtitulo}<p class="descripcion">{subtitulo}</p>{/if}
</header>

<style>
  header {
    margin-block-end: 20px;
  }

  header h1 {
    margin: 0;
    color: var(--color-texto);
    font-size: clamp(25px, 2.5vw, 30px);
    font-weight: 750;
    line-height: 1.2;
    letter-spacing: -.045em;
  }

  header .descripcion {
    max-width: 70ch;
    margin: 6px 0 0;
    color: var(--color-texto-secundario);
    font-size: 14px;
    line-height: 1.6;
  }
</style>
