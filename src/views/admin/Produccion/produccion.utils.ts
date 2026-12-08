export const money = (value: unknown) => `$${(Number(value) || 0).toFixed(2)}`
export const libras = (value: unknown) =>
  `${(Number(value) || 0).toLocaleString('es-EC', { maximumFractionDigits: 1 })} lb`

const MESES = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
export const mesLabel = (m: number, y: number) => `${MESES[m] || m} ${y}`
export const deltaPct = (v: number | null) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`)

/** Local calendar day as YYYY-MM-DD (toISOString would shift it to UTC). */
export const isoDia = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const hoyISO = () => isoDia(new Date())

export type Periodo = 'ultimos30' | 'mes' | 'mesAnterior' | 'anio' | 'anioAnterior' | 'rango'
export interface Rango { desde: string; hasta: string }

/** Date range for a preset; `ultimos30` has none (the API then keeps its last-30-records window). */
export function rangoDe(periodo: Periodo, hoy = new Date()): Rango | null {
  const y = hoy.getFullYear()
  const m = hoy.getMonth()
  switch (periodo) {
    case 'mes': return { desde: isoDia(new Date(y, m, 1)), hasta: isoDia(new Date(y, m + 1, 0)) }
    case 'mesAnterior': return { desde: isoDia(new Date(y, m - 1, 1)), hasta: isoDia(new Date(y, m, 0)) }
    case 'anio': return { desde: `${y}-01-01`, hasta: `${y}-12-31` }
    case 'anioAnterior': return { desde: `${y - 1}-01-01`, hasta: `${y - 1}-12-31` }
    default: return null
  }
}
