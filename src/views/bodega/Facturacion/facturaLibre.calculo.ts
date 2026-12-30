/**
 * Las cuentas de la factura libre, idénticas a las del servidor
 * (factura_libre.service + armarDetalles de Contifico): mismo orden de
 * operaciones y mismo redondeo con toFixed(2), para que la vista previa del
 * counter dé el mismo centavo que se emite. El servidor recalcula al emitir.
 */
import type { LineaLibre, TotalesLibre } from '@/services/facturaLibre.api'
import type { TarifaPaquete } from '@/services/facturacion.api'

const money = (n: number) => Number(n.toFixed(2))

/** Una línea tal como viaja a Contifico. */
export interface LineaCalculo {
  cantidad: number
  precio: number
  porcentajeIva: number
}

export interface CajaTarifada {
  pesoLb: number
  tarifa?: Pick<TarifaPaquete, 'fleteLb' | 'arancelLb'> & { nombre?: string; cantidad?: number; servicio?: string }
}

/** Texto del counter a número: acepta coma decimal. */
export const aNumero = (v: unknown) => Number(String(v ?? '').trim().replace(',', '.'))

/**
 * Cajas agrupadas por precio (flete con IVA, arancel sin IVA) y luego las
 * líneas libres con cantidad y precio a centavos.
 */
export function lineasDeFactura(
  cajas: CajaTarifada[],
  base: { fleteLb: number; arancelLb: number },
  libres: LineaLibre[],
  ivaPorcentaje: number,
): LineaCalculo[] {
  const categoriaB = (c: CajaTarifada) => c.tarifa?.nombre === 'Courier Categoría B'
  const agrupar = (filas: CajaTarifada[], precioDe: (c: CajaTarifada) => number, porcentajeIva: number, flete = true) => {
    if (flete && filas.some(c => c.tarifa?.servicio)) {
      return filas.map(c => ({ cantidad: money(c.tarifa?.cantidad ?? c.pesoLb), precio: precioDe(c), porcentajeIva }))
    }
    const grupos = new Map<number, number>()
    for (const c of filas) {
      const cantidad = flete ? c.tarifa?.cantidad ?? c.pesoLb : c.pesoLb
      grupos.set(precioDe(c), (grupos.get(precioDe(c)) ?? 0) + (Number(cantidad) || 0))
    }
    return [...grupos].map(([precio, libras]) => ({ cantidad: money(libras), precio, porcentajeIva }))
  }
  return [
    ...agrupar(cajas.filter(c => !categoriaB(c)), (c) => c.tarifa?.fleteLb ?? base.fleteLb, ivaPorcentaje),
    ...agrupar(cajas.filter(categoriaB), (c) => c.tarifa?.fleteLb ?? base.fleteLb, 0),
    ...agrupar(cajas, (c) => c.tarifa?.arancelLb ?? base.arancelLb, 0, false),
    ...libres.map((l) => ({ cantidad: money(l.cantidad), precio: money(l.precioUnitario), porcentajeIva: l.gravaIva ? ivaPorcentaje : 0 })),
  ]
}

/** Subtotal, descuento (en % por línea), base IVA, base 0, IVA y total. */
export function calcularTotalesLibre(lineas: LineaCalculo[], descuentoPorcentaje: number): TotalesLibre {
  const desc = Number(descuentoPorcentaje) || 0
  let subtotal = 0
  let baseIva = 0
  let baseCero = 0
  let iva = 0
  for (const l of lineas) {
    const bruto = money(l.cantidad * l.precio)
    subtotal += bruto
    const base = desc > 0 ? money(bruto - money((bruto * desc) / 100)) : bruto
    if (l.porcentajeIva > 0) {
      baseIva += base
      iva += money(base * (l.porcentajeIva / 100))
    } else baseCero += base
  }
  baseIva = money(baseIva)
  baseCero = money(baseCero)
  iva = money(iva)
  subtotal = money(subtotal)
  return { subtotal, descuento: money(subtotal - baseCero - baseIva), baseIva, baseCero, iva, total: money(baseIva + baseCero + iva) }
}

/** Hoy en Ecuador (UTC-5 todo el año), como YYYY-MM-DD. */
export const hoyEcuador = (ahora = Date.now()) => new Date(ahora - 5 * 3600_000).toISOString().slice(0, 10)

/** Vence el día indicado o, si no tiene, el de emisión; vencida = sin pagar después de ese día. */
export function estaVencida(f: { estado: string; createdAt: string; fechaVencimiento?: string | null }, hoy = hoyEcuador()) {
  if (f.estado !== 'pendiente' && f.estado !== 'verificando') return false
  // Las facturas de antes no tienen vencimiento: no se marcan vencidas de golpe al publicar esto.
  if (!f.fechaVencimiento) return false
  return vencimientoDe(f) < hoy
}

/** YYYY-MM-DD del vencimiento (en Ecuador para la emisión, que es un instante). */
export const vencimientoDe = (f: { createdAt: string; fechaVencimiento?: string | null }) =>
  f.fechaVencimiento ? f.fechaVencimiento.slice(0, 10) : hoyEcuador(new Date(f.createdAt).getTime())
