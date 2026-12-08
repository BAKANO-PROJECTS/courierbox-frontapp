import type { GastoForm } from '@/services/warehouse.api'

/** Los gastos del warehouse: cuáles cuentan, qué les falta y cómo viajan al backend. */

const monto = (v: unknown) => Number(String(v ?? '').trim().replace(',', '.'))

/** Una línea de gasto que nadie llenó no se guarda ni da error. */
export const gastoVacio = (g: GastoForm) => ![g.proveedor, g.categoria, g.descripcion, g.monto].some((v) => String(v ?? '').trim())

export function errorGasto(g: GastoForm): string {
  if (gastoVacio(g)) return ''
  if (!g.proveedor.trim()) return 'Indica el proveedor'
  if (!g.categoria) return 'Elige la categoría'
  if (!g.descripcion.trim()) return 'Describe el gasto'
  if (!(monto(g.monto) > 0)) return 'El monto debe ser mayor que 0'
  return ''
}

export const gastosParaGuardar = (gastos: GastoForm[]) =>
  gastos.filter((g) => !gastoVacio(g)).map((g) => ({ ...g, proveedor: g.proveedor.trim(), descripcion: g.descripcion.trim(), monto: monto(g.monto) }))
