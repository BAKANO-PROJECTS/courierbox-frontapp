/** Lo que muestra cada fila del listado, como las columnas de Tracking Premium. */
import type { Warehouse } from '@/services/paquetes.api'

/** Las cajas importadas del Excel no traen piezas: cuentan como una. */
export const piezasDe = (p: Warehouse) => (p.piezas?.length ? p.piezas.reduce((s, x) => s + (Number(x.cantidad) || 0), 0) : 1)

/** Pies cúbicos; null cuando la caja no tiene medidas (importada). */
export function volumenDe(p: Warehouse): number | null {
  if (!p.piezas?.length) return null
  return Math.round(p.piezas.reduce((s, x) => s + (Number(x.volumen) || 0), 0) * 100) / 100
}

export const shipperDe = (p: Warehouse) => p.shipperId?.nombreOficial || p.shipperNombre || p.origen || ''

export const destinatarioDe = (p: Warehouse) => p.masterClienteId?.nombreOficial || p.consigneeLimpio || ''

/** Se anula sin factura vigente y sin entregar (el servidor lo vuelve a revisar). */
export const sePuedeAnular = (p: Warehouse) =>
  p.estado !== 'anulado' && p.estado !== 'despachado' && (!p.facturaId || p.facturaId.estado === 'anulada')

export const sePuedeFacturar = (p: Warehouse) => !p.facturaId && p.estado !== 'anulado' && !!p.masterClienteId
