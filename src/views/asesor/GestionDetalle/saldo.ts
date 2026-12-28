type Venta = {
  valorTotal?: number | null
  cobrarValorTotal?: boolean
  costoVenta?: number | null
  tipoServicio?: string
  serviceType?: string | null
  valorReserva?: number | null
  valorPagado?: number
}

export function baseVenta(g: Venta) {
  if (g.cobrarValorTotal) return Number(g.valorTotal) || 0
  const courier = (g.tipoServicio ?? g.serviceType) === 'logistica'
  return !courier && Number(g.costoVenta) > 0 ? Number(g.costoVenta) : Number(g.valorTotal) || 0
}

export function saldoPendiente(g: Venta) {
  const cents = (n?: number | null) => Math.round((Number(n) || 0) * 100)
  return Math.max(0, cents(baseVenta(g)) - cents(g.valorReserva) - cents(g.valorPagado)) / 100
}
