import { describe, expect, it } from 'vitest'
import { errorPieza, esVacia, piezaVacia, totalesDe, usePiezas } from '../usePiezas'

const caja = { ...piezaVacia(), largo: 12, ancho: 12, alto: 12, pesoLb: 5, cantidad: 2 }

describe('totales de las piezas', () => {
  it('suma cada pieza física: peso × piezas, ft³ y peso volumétrico /166', () => {
    expect(totalesDe([caja, { ...piezaVacia(), largo: '10', ancho: '8', alto: '6', pesoLb: '1,25', cantidad: '1' }])).toEqual({
      piezas: 3,
      pesoLb: 11.25,
      volumenFt3: 2.28,
      pesoVolLb: 23.71,
    })
  })

  it('una línea a medio llenar no rompe los totales', () => {
    expect(totalesDe([{ ...piezaVacia(), tracking: '1Z' }])).toEqual({ piezas: 1, pesoLb: 0, volumenFt3: 0, pesoVolLb: 0 })
    expect(totalesDe([{ ...caja, alto: 'abc' }]).volumenFt3).toBe(0)
  })

  it('la línea en blanco que deja la pistola no cuenta', () => {
    expect(esVacia(piezaVacia())).toBe(true)
    expect(esVacia({ ...piezaVacia(), tracking: '1Z' })).toBe(false)
    expect(totalesDe([caja, piezaVacia()]).piezas).toBe(2)
  })

  it('dice qué le falta a una línea', () => {
    expect(errorPieza(piezaVacia())).toBe('Faltan medidas (L, W, H)')
    expect(errorPieza({ ...caja, pesoLb: '' })).toBe('Falta el peso')
    expect(errorPieza({ ...caja, cantidad: 0 })).toBe('Piezas debe ser 1 o más')
    expect(errorPieza(caja)).toBe('')
  })

  it('agrega y quita líneas pero siempre deja una', () => {
    const t = usePiezas()
    t.piezas.value[0] = caja
    t.agregar()
    expect(t.piezas.value).toHaveLength(2)
    expect(t.totales.value.piezas).toBe(2) // la línea nueva está en blanco
    t.quitar(0)
    t.quitar(0)
    expect(t.piezas.value).toHaveLength(1)
    t.reiniciar()
    expect(t.piezas.value[0]).toEqual(piezaVacia())
  })

  it('la plantilla llena la primera línea sin medidas, o agrega una', () => {
    const t = usePiezas()
    const chica = { largo: 12, ancho: 10, alto: 8, pesoLb: 2 }
    t.piezas.value[0] = { ...piezaVacia(), tracking: '1Z' }
    expect(t.aplicarPlantilla(chica)).toBe(0)
    expect(t.piezas.value[0]).toMatchObject({ tracking: '1Z', ...chica })
    expect(t.aplicarPlantilla(chica)).toBe(1)
    expect(t.piezas.value).toHaveLength(2)
    expect(t.totales.value.pesoLb).toBe(4)
  })
})
