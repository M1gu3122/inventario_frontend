<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { browser } from '$app/env';
  import Header from '#lib/components/Header.svelte';
  import { obtenerGruposVisibles } from '#lib/components/Navbar.svelte';
  import { obtenerKpis } from '#lib/services/api_auditoria.js';

  const sesion = getContext('sesion');
  let montada = false;
  let inicializada = false;
  let cargando = false;
  let errorKpis = '';
  let indicadores = null;

  const reportes = [
    ['inventario', 'Inventario'], ['responsables', 'Responsables'], ['historial', 'Historial de activo'],
    ['licencias', 'Licencias'], ['garantias', 'Garantías'], ['mantenimientos', 'Mantenimientos'],
    ['propuestas', 'Propuestas'], ['notificaciones', 'Notificaciones']
  ];
  const etiquetas = {
    total_operativos: 'Activos operativos', asignados: 'Asignados', disponibles: 'Disponibles',
    en_mantenimiento: 'En mantenimiento', en_traslado: 'En traslado', de_baja: 'De baja',
    propuestas_pendientes: 'Propuestas pendientes', licencias_vencimiento: 'Licencias',
    garantias_vencimiento: 'Garantías', mantenimientos_preventivos_vencimiento: 'Mantenimientos preventivos',
    a_30_dias: '0–30 días', a_60_dias: '31–60 días', a_90_dias: '61–90 días'
  };
  const clavesPrincipales = ['total_operativos', 'asignados', 'disponibles', 'en_mantenimiento'];
  const formatoNumero = new Intl.NumberFormat('es-CO');

  $: if (browser && $sesion.estado === 'anonima') goto('/login', { replace: true });
  $: autorizado = $sesion.usuario?.roles.some((rol) => ['admin', 'auditor'].includes(rol));
  $: accesosRapidos = obtenerGruposVisibles($sesion.usuario).flatMap(({ enlaces }) => enlaces).filter(({ ruta }) => ruta !== '/');
  $: if (montada && autorizado && !inicializada) { inicializada = true; cargarKpis(); }
  $: entradas = Object.entries(indicadores ?? {});
  $: principales = clavesPrincipales.filter((clave) => typeof indicadores?.[clave] === 'number').map((clave) => [clave, indicadores[clave]]);
  $: complementarios = entradas.filter(([clave, valor]) => typeof valor === 'number' && !clavesPrincipales.includes(clave));
  $: vencimientos = entradas
    .filter(([, valor]) => valor && typeof valor === 'object' && !Array.isArray(valor))
    .map(([clave, valor]) => [clave, Object.entries(valor).filter(([, cantidad]) => typeof cantidad === 'number')])
    .filter(([, tramos]) => tramos.length > 0);

  onMount(() => { montada = true; });

  function etiquetaIndicador(clave) { return etiquetas[clave] ?? clave.replaceAll('_', ' '); }

  async function cargarKpis() {
    cargando = true; errorKpis = ''; indicadores = null;
    try { indicadores = await obtenerKpis(); }
    catch (error) { errorKpis = `${error.status === 403 ? '403: No tienes permiso para consultar el panel. ' : ''}${error.message}`; }
    finally { cargando = false; }
  }
</script>

<svelte:head>
  <title>Panel · Inventario TI</title>
  <meta name="description" content="Indicadores disponibles del inventario de TI." />
</svelte:head>

{#if $sesion.estado === 'cargando'}
  <p class="estado-pagina" role="status">Recuperando tu sesión…</p>
{:else if $sesion.estado === 'error'}
  <div class="estado-pagina error-pagina"><Header titulo="No pudimos conectar" /><p role="alert">{$sesion.error}</p><button type="button" on:click={() => window.location.reload()}>Volver a intentar</button></div>
{:else if $sesion.usuario}
  <div class="dashboard">
    <div class="page-head">
      <div><Header titulo="Panel" subtitulo={autorizado ? 'Indicadores y reportes del inventario de TI.' : 'Te damos la bienvenida. Elige un módulo para continuar.'} /></div>
      {#if autorizado}<a class="action-link" href="/activos">Ver activos <span aria-hidden="true">↗</span></a>{/if}
    </div>

    {#if $sesion.error}<p class="feedback error-pagina" role="alert">{$sesion.error}</p>{/if}

    {#if autorizado}
      <section aria-labelledby="titulo-indicadores" class="indicadores-section">
        <div class="section-heading"><h2 id="titulo-indicadores">Panel operativo</h2><span class="data-origin">Datos del servicio de auditoría</span></div>
        {#if cargando || !inicializada}
          <div class="skeleton-grid" aria-label="Cargando indicadores" role="status">{#each Array(4) as _}<div class="skeleton-card"><i></i><b></b></div>{/each}</div>
        {:else if errorKpis}
          <div class="feedback" role="alert"><p>{errorKpis}</p><button type="button" on:click={cargarKpis}>Reintentar</button></div>
        {:else if !principales.length && !complementarios.length && !vencimientos.length}
          <div class="feedback empty" role="status"><strong>No hay indicadores disponibles.</strong><span>El servicio no devolvió métricas para mostrar.</span></div>
        {:else}
          {#if principales.length}
            <dl class="kpis" aria-label="Indicadores principales">
              {#each principales as [clave, valor] (clave)}<div class="kpi" class:highlight={clave === 'total_operativos'}><dt>{etiquetaIndicador(clave)}</dt><dd>{formatoNumero.format(valor)}</dd></div>{/each}
            </dl>
          {/if}
          {#if complementarios.length}
            <dl class="kpis kpis-secondary" aria-label="Otros indicadores disponibles">
              {#each complementarios as [clave, valor] (clave)}<div class="kpi"><dt>{etiquetaIndicador(clave)}</dt><dd>{formatoNumero.format(valor)}</dd></div>{/each}
            </dl>
          {/if}
          {#if vencimientos.length}
            <section class="breakdowns" aria-labelledby="titulo-desgloses">
              <div class="section-heading"><h2 id="titulo-desgloses">Próximos vencimientos</h2></div>
              <div class="breakdown-grid">{#each vencimientos as [clave, tramos] (clave)}
                <article class="breakdown"><h3>{etiquetaIndicador(clave)}</h3><dl>{#each tramos as [tramo, cantidad] (tramo)}<div><dt>{etiquetaIndicador(tramo)}</dt><dd>{formatoNumero.format(cantidad)}</dd></div>{/each}</dl></article>
              {/each}</div>
            </section>
          {/if}
        {/if}
      </section>

      <nav aria-labelledby="titulo-reportes" class="report-section">
        <div class="section-heading"><h2 id="titulo-reportes">Reportes operativos</h2><span class="data-origin">Vistas disponibles</span></div>
        <ul class="reportes">{#each reportes as [tipo, etiqueta] (tipo)}<li><a href={`/reportes?tipo=${tipo}`}>{etiqueta}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" /></svg></a></li>{/each}</ul>
      </nav>
    {:else}
      <nav aria-labelledby="titulo-accesos" class="report-section"><div class="section-heading"><h2 id="titulo-accesos">Accesos rápidos</h2></div>
        <ul class="accesos">{#each accesosRapidos as { ruta, etiqueta, icono } (ruta)}<li><a href={ruta}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icono} /></svg><span>{etiqueta}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" /></svg></a></li>{/each}</ul>
      </nav>
    {/if}
  </div>
{/if}

<style>
  .dashboard { max-width: 1280px; margin-inline: auto; }
  :global(.aplicacion .cuerpo footer) { border-color:var(--line); color:var(--muted); }
  .page-head { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; padding-bottom:18px; border-bottom:1px solid var(--line); margin-bottom:22px; }
  .page-head :global(h1) { margin:0 0 5px; font:600 27px/1.1 var(--display); letter-spacing:-.025em; color:var(--ink); }
  .page-head :global(.descripcion) { margin:0; color:var(--muted); font-size:13px; }
  :global(.aplicacion .dashboard .page-head .descripcion) { color:var(--muted); }
  .action-link { display:inline-flex; align-items:center; gap:8px; min-height:34px; padding:0 12px; border:1px solid var(--line-2); border-radius:5px; color:var(--ink); background:var(--raised); font-size:12px; text-decoration:none; }
  .action-link:hover { border-color:var(--accent); color:var(--accent-text); }
  .section-heading { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:12px; }
  h2 { margin:0; color:var(--ink); font:600 17px/1.25 var(--display); }
  .data-origin { color:var(--dim-text); font:11px var(--mono); }
  .indicadores-section, .report-section { margin-bottom:25px; }
  .kpis { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); margin:0; border:1px solid var(--line); border-radius:5px; background:var(--panel); }
  .kpi { min-width:0; padding:14px 16px; border-right:1px solid var(--line); }
  .kpi:nth-child(4n) { border-right:0; }
  .kpi:nth-child(n+5) { border-top:1px solid var(--line); }
  .kpi dt { color:var(--muted); font-size:12px; }
  .kpi dd { margin:7px 0 0; color:var(--ink); font:600 27px/1 var(--display); font-variant-numeric:tabular-nums; }
  .kpi.highlight { background:color-mix(in srgb,var(--accent) 7%,var(--panel)); }
  .kpi.highlight dd { color:var(--accent-text); }
  .kpis-secondary { grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); margin-top:10px; }
  .kpis-secondary .kpi { border-top:0; }
  .kpis-secondary .kpi:nth-child(4n) { border-right:1px solid var(--line); }
  .kpis-secondary .kpi:last-child { border-right:0; }
  .kpis-secondary .kpi dd { font-size:22px; }
  .breakdowns { margin-top:22px; }
  .breakdown-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); border:1px solid var(--line); border-radius:5px; background:var(--panel); }
  .breakdown { padding:14px 16px; }
  .breakdown + .breakdown { border-left:1px solid var(--line); }
  .breakdown h3 { margin:0 0 8px; color:var(--ink); font-size:13px; font-weight:600; }
  .breakdown dl { margin:0; }
  .breakdown dl div { display:flex; justify-content:space-between; gap:12px; padding:7px 0; border-top:1px solid var(--line); }
  .breakdown dt { color:var(--muted); font-size:12px; }
  .breakdown dd { margin:0; color:var(--ink); font:12px var(--mono); font-variant-numeric:tabular-nums; }
  .reportes,.accesos { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin:0; padding:0; list-style:none; }
  .reportes a,.accesos a { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:40px; padding:8px 11px; border:1px solid var(--line); border-radius:5px; background:var(--panel); color:var(--muted); font-size:12px; text-decoration:none; transition:border-color .16s ease,color .16s ease,background .16s ease; }
  .reportes a:hover,.accesos a:hover { border-color:var(--line-2); background:var(--raised); color:var(--ink); }
  .reportes svg,.accesos svg { width:15px; height:15px; flex:none; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
  .accesos { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .accesos a { justify-content:flex-start; min-height:52px; }
  .accesos a span { flex:1; }
  .estado-pagina,.feedback { padding:18px; border:1px solid var(--line); border-radius:5px; background:var(--panel); color:var(--muted); }
  .feedback { display:flex; align-items:center; justify-content:space-between; gap:16px; }
  .feedback p { margin:0; }
  .feedback.empty { align-items:flex-start; flex-direction:column; gap:4px; }
  .feedback strong { color:var(--ink); }
  .error-pagina { border-color:color-mix(in srgb,var(--bad) 35%,var(--line)); color:var(--bad); }
  .skeleton-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
  .skeleton-card { height:82px; display:grid; align-content:center; gap:10px; padding:14px 16px; border:1px solid var(--line); border-radius:5px; background:var(--panel); }
  .skeleton-card i,.skeleton-card b { display:block; height:8px; border-radius:2px; background:var(--raised); animation:shimmer 1.3s ease-in-out infinite alternate; }
  .skeleton-card i { width:45%; }.skeleton-card b { width:30%; height:18px; }
  button { min-height:34px; padding:0 12px; border:1px solid var(--line-2); border-radius:5px; background:var(--raised); color:var(--ink); font:500 12px var(--body); cursor:pointer; }
  button:hover { border-color:var(--accent); }
  :global(:is(a,button):focus-visible) { outline:2px solid var(--focus); outline-offset:2px; }
  @keyframes shimmer { to { opacity:.45; } }
  @media(max-width:900px) { .kpis,.skeleton-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .kpi:nth-child(2n) { border-right:0; }.kpi:nth-child(n+3) { border-top:1px solid var(--line); }.kpi:nth-child(4n) { border-right:0; } .reportes { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  @media(max-width:600px) { .page-head { align-items:flex-start; }.page-head :global(h1) { font-size:24px; }.section-heading { align-items:flex-start; flex-direction:column; gap:4px; }.breakdown-grid { grid-template-columns:1fr; }.breakdown + .breakdown { border-left:0; border-top:1px solid var(--line); }.accesos { grid-template-columns:1fr; }.feedback { align-items:flex-start; flex-direction:column; } }
  @media(prefers-reduced-motion:reduce) { *,*::before,*::after { animation-duration:.01ms!important; transition-duration:.01ms!important; } }
</style>
