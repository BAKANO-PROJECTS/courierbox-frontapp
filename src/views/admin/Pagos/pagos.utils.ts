/** Lo que la pantalla de pagos calcula sin red: filtros a query, totales de selección y reparto. */
import type { EstadoPago, FiltrosPagos, PagoFactura, TipoPago } from '@/services/pagos_factura.api'

export const TABS: { id: EstadoPago; label: string; vacio: string }[] = [
  { id: 'por_verificar', label: 'Por verificar', vacio: 'No hay pagos por verificar.' },
  { id: 'verificado', label: 'Verificados', vacio: 'Ningún pago verificado con estos filtros.' },
  { id: 'devuelto', label: 'Devueltos', vacio: 'Ningún pago devuelto con estos filtros.' },
  { id: 'anulado', label: 'Anulados', vacio: 'Ningún pago anulado con estos filtros.' },
]

export const TIPOS: { value: TipoPago; label: string }[] = [
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'deposito', label: 'Depósito' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'otro', label: 'Otro' },
]

export const tipoLabel = (tipo: string) => TIPOS.find((t) => t.value === tipo)?.label ?? tipo

export const filtrosVacios = (): FiltrosPagos => ({ q: '', cuentaBancariaId: '', tipo: '', agenteId: '', desde: '', hasta: '' })

/** Sólo viajan los filtros con valor; la búsqueda corta (< 2 letras) no filtra en el servidor. */
export function construirQuery(estado: EstadoPago, filtros: FiltrosPagos, page = 1, limit = 50): string {
  const params = new URLSearchParams({ estado, page: String(page), limit: String(limit) })
  for (const [clave, valor] of Object.entries(filtros)) {
    const v = String(valor ?? '').trim()
    if (!v || (clave === 'q' && v.length < 2)) continue
    params.set(clave, v)
  }
  return params.toString()
}

export const hayFiltros = (filtros: FiltrosPagos) => Object.values(filtros).some((v) => String(v ?? '').trim() !== '')

const centavos = (n: number) => Math.round((Number(n) || 0) * 100) / 100

export function totalSeleccion(pagos: PagoFactura[], ids: string[]) {
  const elegidos = pagos.filter((p) => ids.includes(p._id))
  return { count: elegidos.length, monto: centavos(elegidos.reduce((s, p) => s + p.monto, 0)) }
}

/** Reparto del "Nuevo pago": total y el primer error (monto en cero o mayor al saldo). */
export function revisarReparto(facturas: { _id: string; numeroFactura: string; saldo: number }[], montos: Record<string, number>) {
  let total = 0
  let error = ''
  let usadas = 0
  for (const f of facturas) {
    const monto = centavos(montos[f._id] ?? 0)
    if (!monto) continue
    usadas++
    total += monto
    if (monto < 0) error ||= `El monto para ${f.numeroFactura} no puede ser negativo`
    else if (monto > centavos(f.saldo)) error ||= `${f.numeroFactura}: el monto supera el pendiente (${f.saldo.toFixed(2)})`
  }
  if (!usadas && !error) error = 'Pon un monto en al menos una factura'
  return { total: centavos(total), error }
}
