/** Pure helpers for Ingreso de carga: row labels and manual-box validation. */
import type { AccionFila, CajaManual, FilaIngreso, SugerenciaCliente } from '@/services/ingreso_carga.api'
import type { ClienteMaster } from '@/services/homologacion.api'

/** Cómo se ve cada resultado en pantalla: texto y tono. */
export const ACCION_UI: Record<AccionFila, { label: string; tono: 'ok' | 'aviso' | 'nuevo' | 'neutro' | 'error' }> = {
  existente: { label: 'Cliente existente', tono: 'ok' },
  alias: { label: 'Cliente existente', tono: 'ok' },
  aproximado: { label: 'Parecido', tono: 'aviso' },
  creado: { label: 'Cliente nuevo', tono: 'nuevo' },
  vinculado: { label: 'Vinculado a mano', tono: 'ok' },
  sin_cliente: { label: 'Sin cliente', tono: 'neutro' },
  omitido: { label: 'Sin cambios', tono: 'neutro' },
  error: { label: 'Error', tono: 'error' },
}

export function etiquetaAccion(fila: FilaIngreso, aplicado: boolean): string {
  if (fila.accion === 'creado') return aplicado ? 'Cliente creado' : 'Se creará'
  if (fila.accion === 'aproximado' && fila.score !== undefined) return `Parecido ${Math.round(fila.score * 100)}%`
  return ACCION_UI[fila.accion].label
}

/** Las filas donde el operador puede decidir a mano a quién pertenece la caja. */
export function sePuedeVincular(fila: FilaIngreso): boolean {
  return ['creado', 'aproximado', 'vinculado', 'sin_cliente'].includes(fila.accion)
}

export function cajaManualVacia(): CajaManual {
  return { fecha: new Date().toISOString().slice(0, 10), mg: '', wr: '', origen: '', cliente: '', agencia: '', ciudad: '', direccion: '', tracking: '', contenido: '', peso: '', reempaque: null }
}

/** Mismas reglas que el manifiesto, para avisar antes de mandar nada. */
export function validarCajaManual(c: CajaManual): Partial<Record<keyof CajaManual, string>> {
  const e: Partial<Record<keyof CajaManual, string>> = {}
  if (!/^WR\s*\d+$/i.test(c.wr.trim())) e.wr = 'Debe ser WR seguido de números, ej. WR839943'
  if (c.mg.trim() && !/^MG\s*\d+$/i.test(c.mg.trim())) e.mg = 'Debe ser MG seguido de números, ej. MG002516'
  const peso = Number(String(c.peso).replace(',', '.'))
  if (!(peso > 0)) e.peso = 'Peso en libras, mayor que 0'
  if (!c.fecha) e.fecha = 'Indica la fecha de ingreso'
  if (!c.cliente.trim()) e.cliente = 'Escribe el nombre del cliente (como en el manifiesto)'
  return e
}

export function sugerenciaToCliente(s: SugerenciaCliente): ClienteMaster {
  return { _id: s.masterId, nombreOficial: s.nombreOficial, codigoCasillero: s.casillero }
}
