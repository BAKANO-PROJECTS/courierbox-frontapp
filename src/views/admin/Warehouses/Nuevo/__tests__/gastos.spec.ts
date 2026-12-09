import { describe, expect, it } from 'vitest'
import { errorGasto, gastosParaGuardar } from '../gastos'

const completo = { proveedor: ' DHL ', categoria: 'TRANSPORTE', descripcion: 'Flete', monto: '12,5' }
const vacio = { proveedor: '', categoria: '', descripcion: '', monto: '' }

describe('gastos del warehouse', () => {
  it('dice qué le falta a un gasto a medio llenar y deja pasar el vacío', () => {
    expect(errorGasto(vacio)).toBe('')
    expect(errorGasto({ ...vacio, monto: '5' })).toBe('Indica el proveedor')
    expect(errorGasto({ ...completo, categoria: '' })).toBe('Elige la categoría')
    expect(errorGasto({ ...completo, monto: '0' })).toBe('El monto debe ser mayor que 0')
    expect(errorGasto(completo)).toBe('')
  })

  it('manda sólo los llenos, con el monto como número', () => {
    expect(gastosParaGuardar([completo, vacio])).toEqual([{ proveedor: 'DHL', categoria: 'TRANSPORTE', descripcion: 'Flete', monto: 12.5 }])
  })
})
