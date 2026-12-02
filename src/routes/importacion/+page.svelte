<script>
  import { getContext, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Catalogo from '#lib/components/Catalogo.svelte';
  import Header from '#lib/components/Header.svelte';
  import TablaCatalogo from '#lib/components/TablaCatalogo.svelte';
  import {
    obtenerPlantilla,
    validarImportacion,
    confirmarImportacion
  } from '#lib/services/api_importacion.js';

  const CAMPOS_MAPEO = [
    { clave: 'categoria_codigo', etiqueta: 'Código de categoría', requerido: true },
    { clave: 'ubicacion_codigo', etiqueta: 'Código de ubicación', requerido: true },
    { clave: 'marca', etiqueta: 'Marca', requerido: true },
    { clave: 'modelo', etiqueta: 'Modelo', requerido: true },
    { clave: 'serial', etiqueta: 'Serial del activo', requerido: true },
    { clave: 'codigo_externo', etiqueta: 'Código externo', requerido: false },
    { clave: 'proveedor', etiqueta: 'Proveedor', requerido: false },
    { clave: 'numero_factura', etiqueta: 'Número de factura', requerido: false },
    { clave: 'valor_compra', etiqueta: 'Valor de compra', requerido: false },
    { clave: 'fecha_adquisicion', etiqueta: 'Fecha de adquisición', requerido: false },
    { clave: 'observaciones', etiqueta: 'Observaciones', requerido: false }
  ];
  const sesion = getContext('sesion');

  let montada = false;
  let archivo = null;
  let encoding = 'utf-8';
  let delimitador = ',';
  let encabezados = [];
  let mapeoColumnas = {};
  let errorEncabezados = '';
  let leyendoEncabezados = false;
  let solicitudEncabezados = 0;
  let vista = null;
  let sobrescribir = false;
  let ocupada = false;
  let error = '';
  let mensaje = '';

  $: encargado = $sesion.usuario?.roles.includes('encargado');
  $: encabezadosDuplicados = encabezados.filter(
    (encabezado, indice) => encabezados.indexOf(encabezado) !== indice
  );
  $: hayEncabezadoVacio = encabezados.some((encabezado) => !encabezado.trim());
  $: fuentesEfectivas = CAMPOS_MAPEO.map(
    (campo) => mapeoColumnas[campo.clave] || campo.clave
  );
  $: fuentesDuplicadas = fuentesEfectivas.filter(
    (fuente, indice) => fuentesEfectivas.indexOf(fuente) !== indice
  );
  $: camposObligatoriosCompletos = CAMPOS_MAPEO.filter((campo) => campo.requerido).every(
    (campo) => {
      const fuente = mapeoColumnas[campo.clave] || campo.clave;
      return encabezados.includes(fuente);
    }
  );
  $: mapeoListo = encabezados.length > 0
    && !leyendoEncabezados
    && !errorEncabezados
    && !hayEncabezadoVacio
    && encabezadosDuplicados.length === 0
    && fuentesDuplicadas.length === 0
    && camposObligatoriosCompletos;
  $: lista = vista
    && vista.total_filas > 0
    && vista.filas_invalidas === 0
    && vista.filas_omitir === 0
    && vista.filas_validas === vista.total_filas
    && vista.detalles.length === vista.total_filas
    && vista.detalles.every((fila) => fila.valida)
    && (vista.filas_actualizar === 0 || sobrescribir);
  $: if (montada && $sesion.estado === 'anonima') goto('/login');

  onMount(() => {
    montada = true;
  });

  function invalidar() {
    vista = null;
    sobrescribir = false;
    error = '';
    mensaje = '';
  }

  function describir(e) {
    return `${e.status === 403 ? '403: No tienes permiso para importar. ' : ''}${e.message}`;
  }

  function analizarEncabezadosCSV(texto, separador) {
    const encontrados = [];
    let valor = '';
    let entreComillas = false;

    for (let indice = 0; indice < texto.length; indice += 1) {
      const caracter = texto[indice];

      if (entreComillas) {
        if (caracter === '"' && texto[indice + 1] === '"') {
          valor += '"';
          indice += 1;
        } else if (caracter === '"') {
          entreComillas = false;
        } else {
          valor += caracter;
        }
      } else if (caracter === '"' && valor.length === 0) {
        entreComillas = true;
      } else if (caracter === separador) {
        encontrados.push(valor);
        valor = '';
      } else if (caracter === '\n' || caracter === '\r') {
        encontrados.push(valor);
        return encontrados;
      } else {
        valor += caracter;
      }
    }

    if (entreComillas) throw new Error('El encabezado tiene comillas sin cerrar.');
    encontrados.push(valor);
    return encontrados;
  }

  async function cargarEncabezados() {
    const solicitudActual = ++solicitudEncabezados;
    const archivoActual = archivo;
    const encodingActual = encoding;
    const delimitadorActual = delimitador;
    leyendoEncabezados = true;
    errorEncabezados = '';

    try {
      if (!archivoActual) {
        encabezados = [];
        mapeoColumnas = {};
        return;
      }

      const etiquetaEncoding = encodingActual === 'latin-1' ? 'iso-8859-1' : 'utf-8';
      const texto = new TextDecoder(etiquetaEncoding).decode(await archivoActual.arrayBuffer());
      const detectados = analizarEncabezadosCSV(texto, delimitadorActual);
      if (solicitudActual !== solicitudEncabezados) return;

      encabezados = detectados;
      mapeoColumnas = Object.fromEntries(
        CAMPOS_MAPEO.map((campo) => [
          campo.clave,
          detectados.includes(campo.clave) ? campo.clave : ''
        ])
      );

      if (!detectados.length || detectados.every((encabezado) => !encabezado.trim())) {
        errorEncabezados = 'No se encontraron encabezados CSV. Revisa la primera fila del archivo.';
      }
    } catch (e) {
      if (solicitudActual === solicitudEncabezados) {
        encabezados = [];
        mapeoColumnas = {};
        errorEncabezados = `No se pudieron leer los encabezados: ${e.message}`;
      }
    } finally {
      if (solicitudActual === solicitudEncabezados) leyendoEncabezados = false;
    }
  }

  async function seleccionarArchivo(evento) {
    archivo = evento.currentTarget.files[0] || null;
    invalidar();
    await cargarEncabezados();
  }

  async function cambiarFormato() {
    invalidar();
    await cargarEncabezados();
  }

  function obtenerMapeoActual() {
    return Object.fromEntries(
      CAMPOS_MAPEO
        .filter((campo) => mapeoColumnas[campo.clave])
        .map((campo) => [campo.clave, mapeoColumnas[campo.clave]])
    );
  }

  async function plantilla() {
    ocupada = true;
    error = '';
    try {
      const datos = await obtenerPlantilla();
      const url = URL.createObjectURL(new Blob([datos.contenido], { type: 'text/csv;charset=utf-8' }));
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'plantilla-activos.csv';
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      error = describir(e);
    } finally {
      ocupada = false;
    }
  }

  async function validar() {
    invalidar();
    if (!archivo) return;
    if (!mapeoListo) {
      error = 'Completa el mapeo de campos obligatorios y corrige los encabezados duplicados o vacíos.';
      return;
    }

    ocupada = true;
    try {
      vista = await validarImportacion(archivo, encoding, delimitador, obtenerMapeoActual());
    } catch (e) {
      error = describir(e);
    } finally {
      ocupada = false;
    }
  }

  async function importar() {
    if (!lista || ocupada) return;
    ocupada = true;
    error = '';
    mensaje = '';
    const esperadas = vista.total_filas;
    try {
      const resultado = await confirmarImportacion(
        archivo,
        encoding,
        delimitador,
        sobrescribir,
        obtenerMapeoActual()
      );
      vista = null;
      sobrescribir = false;
      if (
        resultado.errores?.length
        || resultado.total_procesados !== esperadas
        || resultado.creados + resultado.actualizados !== esperadas
      ) {
        error = `Importación incompleta o rechazada. Revisa el inventario antes de reintentar. ${(resultado.errores || []).join(' ')} Procesadas: ${resultado.total_procesados} de ${esperadas}.`;
      } else {
        mensaje = `Importación completada: ${resultado.creados} creados y ${resultado.actualizados} actualizados.`;
      }
    } catch (e) {
      vista = null;
      sobrescribir = false;
      error = describir(e);
    } finally {
      ocupada = false;
    }
  }
</script>

<svelte:head><title>Importación CSV | Inventario TI</title></svelte:head>
<Catalogo>
<div class="importacion">
  <Header titulo="Importación CSV" subtitulo="Descarga la plantilla, asigna las columnas y valida el archivo antes de importar." />
  {#if $sesion.estado === 'cargando'}
    <p class="carga" role="status">Recuperando sesión...</p>
  {:else if $sesion.estado === 'error'}
    <p role="alert" class="error">{$sesion.error}</p>
  {:else if $sesion.usuario}
    <div class="barra-superior-importacion">
      <button type="button" class="secundario" disabled={ocupada} on:click={plantilla}>Descargar plantilla CSV</button>
    </div>
    {#if !encargado}
      <p class="error" role="alert">La importación requiere el rol encargado. Puedes descargar la plantilla.</p>
    {:else}
      {@const validacionBloqueada = Boolean(vista) && (vista.filas_invalidas > 0 || vista.filas_omitir > 0 || !vista.total_filas)}
      <ol class="pasos-importacion" aria-label="Etapas de importación">
        <li class:activo={!vista} class:completado={Boolean(vista)}>
          <span class="paso-numero">1</span>
          <div><strong>Selección y mapeo</strong><small>Archivo, formato y columnas</small></div>
        </li>
        <li class:activo={Boolean(vista) && !lista && !validacionBloqueada} class:bloqueado={validacionBloqueada} class:completado={Boolean(vista && lista)}>
          <span class="paso-numero">2</span>
          <div><strong>Validación previa</strong><small>{validacionBloqueada ? 'Bloqueada por errores en filas' : 'Revisión por fila sin cambios'}</small></div>
        </li>
        <li class:activo={Boolean(lista)}>
          <span class="paso-numero">3</span>
          <div><strong>Confirmación</strong><small>Importación definitiva</small></div>
        </li>
      </ol>

      <form class="editor" on:submit|preventDefault={validar}>
        <h2>1. Selección y mapeo</h2>
        <p class="ayuda">Asigna cada campo al encabezado que le corresponde. Los encabezados sin asignación se conservan como atributos dinámicos.</p>
        <fieldset disabled={ocupada}>
          <div class="campos">
            <div class="amplio">
              <label for="archivo">Archivo CSV</label>
              <input id="archivo" type="file" accept=".csv,text/csv" required on:change={seleccionarArchivo} />
            </div>
            <div>
              <label for="encoding">Codificación</label>
              <select id="encoding" bind:value={encoding} on:change={cambiarFormato}>
                <option value="utf-8">UTF-8</option>
                <option value="utf-8-sig">UTF-8 con BOM</option>
                <option value="latin-1">Latin-1</option>
              </select>
            </div>
            <div>
              <label for="delimitador">Delimitador</label>
              <select id="delimitador" bind:value={delimitador} on:change={cambiarFormato}>
                <option value=",">Coma</option>
                <option value=";">Punto y coma</option>
                <option value="\t">Tabulación</option>
              </select>
            </div>
          </div>

          {#if leyendoEncabezados}
            <p class="carga" role="status">Leyendo encabezados del archivo...</p>
          {/if}
          {#if errorEncabezados}
            <p class="error" role="alert">{errorEncabezados}</p>
          {/if}
          {#if encabezados.length && !errorEncabezados}
            <section class="mapeo" aria-labelledby="titulo-mapeo">
              <div class="mapeo-cabecera">
                <div>
                  <h3 id="titulo-mapeo">Mapeo de columnas</h3>
                  <p class="ayuda">{encabezados.length} encabezados detectados. Los campos opcionales pueden quedar en detección automática.</p>
                </div>
              </div>
              {#if hayEncabezadoVacio}
                <p class="error" role="alert">Hay columnas sin nombre. Corrige la fila de encabezados antes de continuar.</p>
              {/if}
              {#if encabezadosDuplicados.length}
                <p class="error" role="alert">Encabezados repetidos: {Array.from(new Set(encabezadosDuplicados)).join(', ')}. Renómbralos para evitar ambigüedades.</p>
              {/if}
              {#if fuentesDuplicadas.length}
                <p class="error" role="alert">Un mismo encabezado quedó asignado a más de un campo: {Array.from(new Set(fuentesDuplicadas)).join(', ')}.</p>
              {/if}
              <div class="lista-mapeo">
                {#each CAMPOS_MAPEO as campo (campo.clave)}
                  <div class="fila-mapeo">
                    <label for={`mapeo-${campo.clave}`}>
                      {campo.etiqueta}
                      <span class="requisito" class:obligatorio={campo.requerido}>{campo.requerido ? 'Obligatorio' : 'Opcional'}</span>
                    </label>
                    <select
                      id={`mapeo-${campo.clave}`}
                      bind:value={mapeoColumnas[campo.clave]}
                      on:change={invalidar}
                    >
                      <option value="">Detección automática por nombre</option>
                      {#each encabezados.filter((encabezado) => encabezado.trim()) as encabezado, indice (`${indice}-${encabezado}`)}
                        <option value={encabezado}>{encabezado}</option>
                      {/each}
                    </select>
                  </div>
                {/each}
              </div>
            </section>
          {/if}
          <button type="submit" disabled={!archivo || !mapeoListo || ocupada || leyendoEncabezados}>
            2. Validar sin importar
          </button>
        </fieldset>
      </form>
      {#if ocupada}<p class="carga" role="status">Procesando archivo...</p>{/if}
      {#if vista}
        <section class="editor vista-previa">
          <h2>Vista previa</h2>
          <p class="resumen-validacion" role="status">{vista.total_filas} filas | {vista.filas_validas} válidas | {vista.filas_invalidas} inválidas | {vista.filas_crear} a crear | {vista.filas_actualizar} a actualizar | {vista.filas_omitir} a omitir</p>
          {#if vista.filas_invalidas || vista.filas_omitir || !vista.total_filas}
            <p class="error" role="alert">Corrige el archivo y vuelve a validar. No se puede importar.</p>
          {/if}
          <TablaCatalogo etiqueta="Validación por fila" ayudaId="ayuda-tabla-importacion">
            <thead><tr><th scope="col">Fila</th><th scope="col">Acción</th><th scope="col">Datos</th><th scope="col">Validación</th></tr></thead>
            <tbody>
              {#each vista.detalles as fila (fila.numero_fila)}
                <tr class:fila-invalida={!fila.valida}>
                  <td>{fila.numero_fila}</td>
                  <td><span class="accion-csv">{fila.accion}</span></td>
                  <td><pre>{JSON.stringify(fila.datos, null, 2)}</pre></td>
                  <td>
                    <span class="estado" class:estado-invalida={!fila.valida}>{fila.valida ? 'Válida' : 'Inválida'}</span>
                    {#each fila.errores || [] as motivo}<p class="motivo-fila">{motivo}</p>{/each}
                  </td>
                </tr>
              {/each}
            </tbody>
          </TablaCatalogo>
          {#if vista.filas_actualizar > 0}
            <div class="aviso-sobrescritura" role="region" aria-label="Advertencia de sobrescritura">
              <p class="error">Advertencia: se reemplazarán datos de {vista.filas_actualizar} activos existentes. Esta operación modifica el inventario.</p>
              <label class="confirmacion"><input type="checkbox" bind:checked={sobrescribir} disabled={ocupada} /> Confirmo sobrescribir los activos existentes</label>
            </div>
          {/if}
          <div class="acciones-finales">
            <button type="button" disabled={!lista || ocupada} on:click={importar}>3. Importar definitivamente</button>
          </div>
        </section>
      {/if}
    {/if}
  {/if}
  {#if error}<p role="alert" class="error">{error}</p>{/if}
  {#if mensaje}<p role="status" class="exito">{mensaje}</p>{/if}
</div>
</Catalogo>

<style>
  .importacion { min-width: 0; }
  .barra-superior-importacion { margin-bottom: 12px; }
  .pasos-importacion {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    list-style: none;
    padding: 0;
    margin: 0 0 12px;
  }
  .pasos-importacion li {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    padding: 9px 10px;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: var(--panel);
    color: var(--muted);
  }
  .pasos-importacion li.activo {
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
    background: color-mix(in srgb, var(--accent) 7%, var(--panel));
    color: var(--ink);
  }
  .pasos-importacion li.completado {
    border-color: color-mix(in srgb, var(--ok) 45%, var(--line));
    background: color-mix(in srgb, var(--ok) 7%, var(--panel));
    color: var(--ink);
  }
  .pasos-importacion li.bloqueado {
    border-color: color-mix(in srgb, var(--bad) 45%, var(--line));
    background: color-mix(in srgb, var(--bad) 8%, var(--panel));
    color: var(--ink);
  }
  .paso-numero {
    display: grid;
    place-items: center;
    width: 23px;
    height: 23px;
    flex: 0 0 23px;
    border-radius: 50%;
    background: var(--raised);
    border: 1px solid var(--line-2);
    color: var(--muted);
    font: 500 10px var(--mono);
  }
  .pasos-importacion li.activo .paso-numero { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  .pasos-importacion li.completado .paso-numero { background: var(--ok); border-color: var(--ok); color: var(--accent-ink); }
  .pasos-importacion li.bloqueado .paso-numero { background: var(--bad); border-color: var(--bad); color: var(--accent-ink); }
  .pasos-importacion strong { display: block; color: inherit; font: 600 11px/1.3 var(--body); }
  .pasos-importacion small { display: block; margin-top: 2px; color: var(--dim-text); font-size: 10px; line-height: 1.3; }
  .importacion :global(.editor) {
    min-width: 0;
    margin-top: 0;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: var(--panel);
  }
  .importacion :global(.editor h2) { margin: 0 0 6px; color: var(--ink); font: 600 15px/1.3 var(--display); }
  .importacion :global(.editor .ayuda) { margin: 0 0 12px; color: var(--muted); font-size: 11px; }
  .importacion :global(.campos) { gap: 10px; margin-bottom: 12px; }
  .importacion :global(.campos > div) { min-width: 0; }
  .importacion :global(label) { color: var(--muted); font-size: 11px; }
  .importacion :global(input[type='file']) { max-width: 100%; min-height: 40px; padding: 7px; font-size: 11px; }
  .importacion :global(input[type='checkbox']) { accent-color: var(--accent); }
  fieldset { min-width: 0; padding: 0; border: 0; }
  pre { max-width: 36ch; margin: 0; color: var(--muted); font: 400 10px/1.45 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }
  .mapeo { min-width: 0; margin: 12px 0 14px; border-top: 1px solid var(--line); }
  .mapeo-cabecera { display: flex; justify-content: space-between; align-items: end; gap: 12px; padding: 12px 0 8px; }
  .mapeo-cabecera h3 { margin: 0; color: var(--ink); font: 600 13px/1.3 var(--display); }
  .mapeo-cabecera .ayuda { margin: 4px 0 0; }
  .lista-mapeo { margin-bottom: 14px; border-bottom: 1px solid var(--line); }
  .fila-mapeo { display: grid; grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr); align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); }
  .fila-mapeo:last-child { border-bottom: 0; }
  .fila-mapeo label { min-width: 0; margin: 0; color: var(--ink); font-size: 11px; }
  .requisito { display: inline-block; margin-left: 5px; padding: 2px 5px; border: 1px solid var(--line-2); border-radius: 3px; color: var(--dim-text); background: var(--raised); font: 400 9px var(--mono); }
  .requisito.obligatorio { border-color: color-mix(in srgb, var(--warn) 45%, var(--line)); color: var(--warn); background: color-mix(in srgb, var(--warn) 9%, var(--panel)); }
  .resumen-validacion { margin: 0 0 12px; padding: 9px 11px; border: 1px solid var(--line); border-radius: 4px; color: var(--ink); background: var(--raised); font: 500 11px/1.5 var(--mono); font-variant-numeric: tabular-nums; }
  .accion-csv { color: var(--ink); font-size: 11px; font-weight: 600; text-transform: capitalize; }
  span.estado.estado-invalida { color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, var(--panel)); }
  .fila-invalida { background: color-mix(in srgb, var(--bad) 6%, var(--panel)); }
  .motivo-fila { margin: 6px 0 0; color: var(--bad); font-size: 11px; overflow-wrap: anywhere; }
  .aviso-sobrescritura { margin-top: 12px; padding: 10px; border: 1px solid color-mix(in srgb, var(--warn) 48%, var(--line)); border-radius: 4px; background: color-mix(in srgb, var(--warn) 7%, var(--panel)); }
  .aviso-sobrescritura .error { margin: 0; padding: 0; border: 0; color: var(--warn); background: transparent; }
  .confirmacion { display: flex; align-items: center; gap: 9px; min-height: 40px; margin: 8px 0 0; color: var(--ink); font-size: 11px; cursor: pointer; }
  .confirmacion input { width: 18px; height: 18px; min-height: 18px; flex: 0 0 18px; }
  .acciones-finales { margin-top: 12px; }
  .importacion :global(.tabla) { min-width: 0; }
  .importacion :global(.tabla table) { min-width: 38rem; }
  @media (max-width: 780px) {
    .pasos-importacion { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .pasos-importacion li { padding: 7px 9px; }
    .pasos-importacion small { margin-top: 1px; }
  }
  @media (max-width: 600px) {
    .fila-mapeo { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .mapeo-cabecera { align-items: flex-start; }
    .importacion :global(.editor) { padding: 12px; }
    .resumen-validacion { overflow-wrap: anywhere; }
  }
</style>
