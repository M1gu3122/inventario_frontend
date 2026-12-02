const fechaCorta = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
});
const horaLocal = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  timeZone: 'America/Bogota', timeZoneName: 'short'
});
const horaSinZona = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC'
});
const pesos = new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', currencyDisplay: 'code', minimumFractionDigits: 0, maximumFractionDigits: 2
});

const fechas = new Set([
  'fecha', 'fecha_adquisicion', 'fecha_inicio', 'fecha_cierre', 'vigencia_inicio',
  'vigencia_fin', 'proximo_mantenimiento', 'ocurrido_en', 'revisado_en', 'creado_en'
]);
const importes = new Set(['valor_compra', 'costo']);
const numeros = new Set([
  ...importes, 'total_asignados', 'estado_asignado', 'estado_mantenimiento',
  'asientos_totales', 'asientos_usados', 'asientos_disponibles', 'dias_para_vencer'
]);
const camposDeReferencia = new Set(['codigo_interno', 'serial', 'documento']);
const textosLargos = new Set(['mensaje', 'titulo', 'observacion', 'descripcion', 'condiciones', 'motivo_rechazo']);
const titulos = {
  id: 'ID',
  codigo_interno: 'Código interno',
  fecha_adquisicion: 'Adquirido',
  categoria: 'Categoría',
  ubicacion: 'Ubicación',
  descripcion: 'Descripción',
  observacion: 'Observación',
  titulo: 'Título',
  tecnico: 'Técnico'
};
const sinDato = '—';

export function tituloReporte(campo) {
  return Object.hasOwn(titulos, campo) ? titulos[campo] : campo.replaceAll('_', ' ');
}

function texto(valor) {
  if (typeof valor === 'string') return valor.trim();
  return typeof valor === 'number' ? String(valor) : '';
}

function nombreCatalogo(valor) {
  return texto(valor?.nombre) || texto(valor?.codigo) || texto(valor?.id) || texto(valor);
}

function ubicacionLegible(ubicacion) {
  const area = ubicacion?.area;
  const sede = ubicacion?.sede;
  return [nombreCatalogo(sede) || nombreCatalogo(area?.sede), nombreCatalogo(area), nombreCatalogo(ubicacion)]
    .filter(Boolean).join(' / ');
}

function formatoFecha(valor) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const fecha = new Date(valor + 'T00:00:00Z');
    return Number.isFinite(+fecha) && fecha.toISOString().slice(0, 10) === valor ? fechaCorta.format(fecha) : valor;
  }

  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(valor)) return valor;
  const conZona = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(valor);
  const fecha = new Date(conZona ? valor : valor + 'Z');
  return Number.isFinite(+fecha) ? (conZona ? horaLocal : horaSinZona).format(fecha) : valor;
}

export function valorReporte(campo, valor) {
  if (valor == null || (typeof valor === 'string' && !valor.trim())) return sinDato;
  if (Array.isArray(valor)) return valor.map(item => valorReporte(campo, item)).join(' · ') || sinDato;

  if (typeof valor === 'object') {
    if (campo === 'categoria') return nombreCatalogo(valor) || 'Categoría sin nombre ni código';
    if (campo === 'ubicacion') return ubicacionLegible(valor) || 'Ubicación sin nombre ni código';

    return Object.entries(valor).map(([clave, dato]) =>
      tituloReporte(clave) + ': ' + valorReporte(clave, dato)
    ).join(' · ') || 'Sin detalles';
  }

  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (fechas.has(campo)) return String(formatoFecha(valor));
  if (importes.has(campo) && /^-?\d+(?:\.\d+)?$/.test(valor) && Number.isFinite(Number(valor))) {
    return pesos.format(Number(valor));
  }
  return String(valor);
}

export function esUuid(valor) {
  return typeof valor === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(valor);
}

function pesoColumna(campo) {
  if (textosLargos.has(campo)) return 18;
  if (campo === 'ubicacion') return 16;
  if (campo === 'categoria') return 14;
  if (importes.has(campo) || fechas.has(campo) || camposDeReferencia.has(campo)) return 11;
  if (campo === 'marca' || campo === 'estado') return 10;
  return 8;
}

export function columnasReporte(campos) {
  const ids = campos.filter(campo => campo === 'id' || campo.endsWith('_id') || campo === 'creado_por' || campo === 'revisado_por');
  const normales = campos.filter(campo => !ids.includes(campo)).map(campo => ({
    campo,
    titulo: tituloReporte(campo),
    numero: numeros.has(campo),
    peso: pesoColumna(campo)
  }));

  const anchoIds = ids.length ? (normales.length ? 26 : 100) : 0;
  const total = normales.reduce((suma, columna) => suma + columna.peso, 0);
  const columnas = normales.map(columna => ({ ...columna, ancho: columna.peso / total * (100 - anchoIds) }));
  if (ids.length) {
    columnas.push({ campo: ids[0], titulo: ids.length === 1 ? tituloReporte(ids[0]) : 'Identificadores', ids, ancho: anchoIds });
  }
  return columnas;
}

export function identificadoresReporte(campos, fila) {
  return campos.filter(campo => fila[campo] != null && fila[campo] !== '').map(campo => ({
    titulo: tituloReporte(campo),
    valor: valorReporte(campo, fila[campo])
  }));
}
