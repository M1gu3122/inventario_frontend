<script>
  import { getContext } from 'svelte';
  import { goto } from '$app/navigation';
  import { browser } from '$app/env';
  import { iniciarSesion } from '#lib/services/api_auth.js';
  const sesion = getContext('sesion');
  let correo = '';
  let contrasena = '';
  let enviando = false;
  let errorFormulario = '';

  $: if (browser && $sesion.estado === 'autenticada') goto('/', { replaceState: true });

  async function ingresar(evento) {
    evento.preventDefault();
    if (enviando) return;
    enviando = true;
    errorFormulario = '';
    try {
      const usuario = await iniciarSesion(correo, contrasena);
      contrasena = '';
      sesion.set({ estado: 'autenticada', usuario, error: '' });
      await goto('/');
    } catch (error) {
      errorFormulario = error.message;
    } finally {
      enviando = false;
    }
  }
</script>

<svelte:head><title>Iniciar sesión · Inventario TI</title><meta name="description" content="Acceso del equipo de TI al inventario de activos." /></svelte:head>

<div class="acceso">
  <section class="formulario" aria-labelledby="titulo-acceso">
    <div class="marca"><span aria-hidden="true">TI</span>Inventario TI</div>
    <h1 id="titulo-acceso">Bienvenido de nuevo</h1>
    {#if $sesion.estado === 'cargando'}
      <p class="aviso" role="status">Comprobando si tienes una sesión activa…</p>
    {:else}
      {#if $sesion.estado === 'error'}<p class="aviso" role="alert">{$sesion.error}</p>{/if}
      <form on:submit={ingresar} aria-busy={enviando}>
        <label for="correo">Correo electrónico</label>
        <input id="correo" type="email" autocomplete="username" bind:value={correo} required maxlength="254" placeholder="nombre@organizacion.com" disabled={enviando} />
        <label for="contrasena">Contraseña</label>
        <input id="contrasena" type="password" autocomplete="current-password" bind:value={contrasena} required disabled={enviando} aria-describedby={errorFormulario ? 'error-acceso' : undefined} />
        {#if errorFormulario}<p id="error-acceso" class="error" role="alert">{errorFormulario}</p>{/if}
        <button class="btn preset-filled" type="submit" disabled={enviando}>{enviando ? 'Iniciando sesión…' : 'Iniciar sesión'}<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></button>
      </form>
    {/if}
    <p class="ayuda">Si necesitas una cuenta, contacta al administrador.</p>
  </section>
</div>

<style>
  .acceso {
    min-height: 100svh;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    padding: 20px;
  }
  .formulario {
    width: min(100%, 380px);
    padding: 24px;
    border: 1px solid var(--line-2);
    border-radius: 8px;
    background: var(--panel);
    color: var(--ink);
  }
  .marca {
    display: flex;
    align-items: center;
    gap: 10px;
    font: 700 18px var(--display);
  }
  .marca span {
    display: grid;
    width: 26px;
    height: 26px;
    place-items: center;
    border-radius: 4px;
    background: var(--accent);
    color: var(--accent-ink);
    font: 600 11px var(--mono);
  }
  h1 { margin: 12px 0 14px; font-size: 22px; }
  form { display: grid; gap: 5px; }
  label { color: var(--muted); font-size: 12px; }
  input {
    min-width: 0;
    min-height: 34px;
    padding: 0 10px;
    margin-bottom: 8px;
    border: 1px solid var(--line-2);
    border-radius: 5px;
    background: var(--bg);
    color: var(--ink);
    font-size: 14px;
  }
  :global(html[data-theme='dark']) input { color-scheme: dark; }
  input::placeholder { color: var(--dim-text); }
  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 34px;
    padding: 0 12px;
    border-radius: 5px;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover:not(:disabled) { filter: brightness(.96); }
  .ayuda, .aviso { margin: 12px 0 0; color: var(--muted); font-size: 12px; }
  .error { margin: 0 0 5px; color: var(--bad); font-size: 12px; }
  @media (pointer: coarse) {
    input, button { min-height: 44px; }
    input { font-size: 16px; }
  }
</style>
