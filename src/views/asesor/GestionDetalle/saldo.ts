/**
 * Lo que el cliente aún debe. La reserva ya se pagó al inicio, así que también
 * se descuenta: saldo = valorTotal − valorReserva − valorPagado (nunca negativo).
 */
export function saldoPendiente(g: { valorTotal: number; valorReserva?: number; valorPagado?: number }) {
  const debe = (Number(g.valorTotal) || 0) - (Number(g.valorReserva) || 0) - (Number(g.valorPagado) || 0)
  return Math.max(0, Math.round(debe * 100) / 100)
}
