import { describe, expect, it } from 'vitest';
import { columnasReporte, esUuid, identificadoresReporte, valorReporte } from '../src/lib/presentacionReportes.js';

const id = '11111111-1111-4111-8111-000000000100';

describe('presentación de reportes', () => {
  it.each([
    ['inventario', 'categoria', { codigo: 'CMP', nombre: 'Computadoras portátiles' }, 'Computadoras portátiles'],
    ['responsables', 'ubicacion', { nombre: 'Almacén', codigo: 'UBI01' }, 'Almacén'],
    ['historial', 'ocurrido_en', '2026-11-22T00:30:00Z', /21\/11\/2026/],
    ['licencias', 'vigencia_fin', '2026-11-22', '22/11/2026'],
    ['garantías', 'serial', '000123', '000123'],
    ['mantenimientos', 'costo', '1000.5', /COP\s*1\.000,5/],
    ['propuestas', 'forzado', false, 'No'],
    ['notificaciones', 'mensaje', 'Licencia próxima a vencer', 'Licencia próxima a vencer']
  ])('formatea el campo de %s según su significado', (_tipo, campo, entrada, esperado) => {
    const resultado = valorReporte(campo, entrada);
    if (typeof esperado === 'string') expect(resultado).toBe(esperado);
    else expect(resultado).toMatch(esperado);
  });

  it('usa la jerarquía disponible y conserva los objetos de entrada', () => {
    const area = Object.freeze({ codigo: 'A1', sede: Object.freeze({ nombre: 'Sede principal' }) });
    const ubicacion = Object.freeze({ nombre: 'Almacén', area });
    expect(valorReporte('ubicacion', ubicacion)).toBe('Sede principal / A1 / Almacén');
    expect(ubicacion.area).toBe(area);
    expect(valorReporte('ubicacion', { codigo: 'UBI01' })).toBe('UBI01');
    expect(valorReporte('ubicacion', { nombre: {} })).toBe('Ubicación sin nombre ni código');
    expect(valorReporte('categoria', { nombre: null })).toBe('Categoría sin nombre ni código');
    expect(valorReporte('categoria', null)).toBe('—');
    expect(valorReporte('ubicacion', undefined)).toBe('—');
    expect(valorReporte('fecha_inicio', '2026-02-30')).toBe('2026-02-30');
  });

  it('presenta objetos adicionales con nombres de campo y conserva cero y falso', () => {
    expect(valorReporte('referencia_documental', { folio: '0001', orden: 0, vigente: false }))
      .toBe('folio: 0001 · orden: 0 · vigente: No');
  });

  it('agrupa referencias y conserva cada identificador completo', () => {
    const campos = ['id', 'tipo', 'actor_id', 'asignacion_id', 'observacion'];
    const configuracion = columnasReporte(campos);
    const referencias = configuracion.at(-1);
    expect(referencias.ids).toEqual(['id', 'actor_id', 'asignacion_id']);
    expect(configuracion.reduce((total, columna) => total + columna.ancho, 0)).toBeCloseTo(100);
    expect(identificadoresReporte(referencias.ids, { id, actor_id: id.toUpperCase(), asignacion_id: null }))
      .toEqual([{ titulo: 'ID', valor: id }, { titulo: 'actor id', valor: id.toUpperCase() }]);
    expect(esUuid(id)).toBe(true);
    expect(esUuid(id.slice(0, 12))).toBe(false);
  });
});
