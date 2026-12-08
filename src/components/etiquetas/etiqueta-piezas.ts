import type { Warehouse } from '@/services/paquetes.api'

/** Lo que cambia de una etiqueta a otra cuando un warehouse tiene varias piezas. */
export interface PiezaEtiqueta {
  /** ITEM impreso, como en TP: `{wr}XP{n}`. */
  item: string
  tracking: string
  pesoLb: number
  descripcion: string
}

export interface EtiquetaAImprimir {
  key: string
  paquete: Warehouse
  pieza?: PiezaEtiqueta
}

const TIPO_ENVIO: Record<string, string> = { aereo: 'Aéreo', maritimo: 'Marítimo', terrestre: 'Terrestre', ninguna: '—' }

/** Las cajas importadas del Excel no traen instrucciones: salían todas por avión. */
export const tipoEnvio = (p: Pick<Warehouse, 'instrucciones'>) => (p.instrucciones ? TIPO_ENVIO[p.instrucciones] : 'Aéreo')

/**
 * Una etiqueta por pieza física de cada warehouse nativo (una línea con
 * Pcs = 3 son tres cajas, tres etiquetas). Las cajas sin piezas, una sola.
 */
export function etiquetasDe(paquetes: Warehouse[]): EtiquetaAImprimir[] {
  return paquetes.flatMap((p) => {
    if (!p.piezas?.length) return [{ key: p._id, paquete: p }]
    let n = 0
    return p.piezas.flatMap((pz) =>
      Array.from({ length: Math.max(1, pz.cantidad) }, () => {
        n++
        return { key: `${p._id}-${n}`, paquete: p, pieza: { item: `${p.wr}XP${n}`, tracking: pz.tracking, pesoLb: pz.pesoLb, descripcion: pz.descripcion } }
      }),
    )
  })
}
