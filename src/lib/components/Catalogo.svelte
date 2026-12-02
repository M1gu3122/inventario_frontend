<div class="catalogo">
  <slot />
</div>

<style>
  .catalogo {
    min-width: 0;
    color: var(--ink);
    --borde-control: var(--line-2);
    --fondo-control: var(--bg);
    --fondo-suave: var(--raised);
  }

  .catalogo :global(.listado),
  .catalogo :global(.editor) {
    min-width: 0;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: var(--panel);
  }

  .catalogo :global(.barra) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(9rem, 12rem) auto;
    align-items: end;
    gap: 10px;
    margin-bottom: 14px;
  }

  .catalogo :global(.barra) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 11rem) auto;
    align-items: end;
    gap: 12px;
    margin-bottom: 18px;
  }

  .catalogo :global(label) {
    display: block;
    margin-bottom: 5px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
  }

  .catalogo :global(input),
  .catalogo :global(select),
  .catalogo :global(textarea) {
    width: 100%;
    min-width: 0;
    min-height: 34px;
    padding: 0 9px;
    border: 1px solid var(--borde-control);
    border-radius: 4px;
    color: var(--ink);
    background-color: var(--fondo-control);
    font: 400 13px/1.35 var(--body);
  }

  .catalogo :global(input::placeholder) { color: var(--dim-text); }

  .catalogo :global(button) {
    min-height: 34px;
    padding: 0 11px;
    border: 1px solid var(--accent);
    border-radius: 4px;
    color: var(--accent-ink);
    background: var(--accent);
    font: 600 13px/1 var(--body);
    cursor: pointer;
    transition: background-color .15s, border-color .15s, color .15s;
  }

  .catalogo :global(button:hover:not(:disabled)) { filter: brightness(1.06); }
  .catalogo :global(button:focus-visible),
  .catalogo :global(input:focus-visible),
  .catalogo :global(select:focus-visible),
  .catalogo :global(textarea:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
  .catalogo :global(button:disabled) { opacity: .45; cursor: not-allowed; }

  .catalogo :global(button.secundario) {
    color: var(--ink);
    border-color: var(--borde-control);
    background: transparent;
  }

  .catalogo :global(button.secundario:hover:not(:disabled)) { background: var(--fondo-suave); }

  .catalogo :global(.estado) {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 3px;
    color: var(--ok);
    background: color-mix(in srgb, var(--ok) 12%, var(--panel));
    font-size: 12px;
    font-weight: 500;
  }

  .catalogo :global(.estado.inactivo) {
    color: var(--dim-text);
    background: var(--raised);
  }

  .catalogo :global(.paginacion) {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin-top: 14px;
    color: var(--dim-text);
    font: 400 11px var(--mono);
  }

  .catalogo :global(.acciones) { display: flex; flex-wrap: wrap; gap: 8px; }
  .catalogo :global(.editor) { margin-top: 24px; }
  .catalogo :global(.editor h2) {
    margin: 0 0 18px;
    color: var(--ink);
    font: 600 19px/1.2 var(--display);
  }

  .catalogo :global(.campos) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 16px;
  }

  .catalogo :global(.amplio) { grid-column: 1 / -1; }
  .catalogo :global(.ayuda) {
    margin: 6px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
  }

  .catalogo :global(.error),
  .catalogo :global(.exito),
  .catalogo :global(.carga),
  .catalogo :global(.vacio) {
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: 5px;
    color: var(--muted);
    background: var(--bg);
    font-size: 12px;
    line-height: 1.5;
  }

  .catalogo :global(.error) {
    margin-bottom: 12px;
    color: var(--bad);
    border-color: color-mix(in srgb, var(--bad) 38%, var(--line));
    background: color-mix(in srgb, var(--bad) 8%, var(--panel));
  }

  .catalogo :global(.exito) {
    margin-bottom: 12px;
    color: var(--ok);
    border-color: color-mix(in srgb, var(--ok) 38%, var(--line));
    background: color-mix(in srgb, var(--ok) 8%, var(--panel));
  }

  .catalogo :global(.carga), .catalogo :global(.vacio) { padding-block: 22px; }
  .catalogo :global(.acciones) { display: flex; flex-wrap: wrap; gap: 7px; }
  .catalogo :global(.editor) { margin-top: 18px; }

  @media (max-width: 700px) {
    .catalogo :global(.barra) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 9px; }
    .catalogo :global(.barra > div:first-child) { grid-column: 1 / -1; }
    .catalogo :global(.barra > button) { grid-column: 1 / -1; }
  }

  @media (max-width: 600px) {
    .catalogo :global(.listado), .catalogo :global(.editor) { padding: 12px; }
    .catalogo :global(.campos) { grid-template-columns: minmax(0, 1fr); }
  }
</style>
