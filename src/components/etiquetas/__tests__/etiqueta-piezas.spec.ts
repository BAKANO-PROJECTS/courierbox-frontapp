import { describe, expect, it } from 'vitest'
import { etiquetasDe } from '../etiqueta-piezas'
import type { Warehouse } from '@/services/paquetes.api'

const pieza = { carrier: '', tracking: 'T1', descripcion: 'Ropa', valor: 0, largo: 1, ancho: 1, alto: 1, pesoLb: 2, cantidad: 1, volumen: 0, pesoVol: 0 }

describe('etiquetasDe', () => {
  it('una etiqueta por pieza física, numeradas {wr}XP{n}; las cajas viejas, una', () => {
    const nativo = { _id: 'a', wr: '00040275', piezas: [{ ...pieza, cantidad: 2 }, { ...pieza, tracking: 'T2' }] } as Warehouse
    const viejo = { _id: 'b', wr: 'WR889628' } as Warehouse
    const e = etiquetasDe([nativo, viejo])
    expect(e.map((x) => x.pieza?.item ?? x.paquete.wr)).toEqual(['00040275XP1', '00040275XP2', '00040275XP3', 'WR889628'])
    expect(e[2]?.pieza?.tracking).toBe('T2')
    expect(new Set(e.map((x) => x.key)).size).toBe(4)
  })
})
