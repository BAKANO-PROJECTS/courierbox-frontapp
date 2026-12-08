import { describe, expect, it } from 'vitest'
import { avisoWhatsapp, telefonoWa } from '../avisoWhatsapp'

describe('aviso por WhatsApp del warehouse', () => {
  it('normaliza teléfonos de Ecuador para wa.me', () => {
    expect(telefonoWa('099 123 4567')).toBe('593991234567')
    expect(telefonoWa('991234567')).toBe('593991234567')
    expect(telefonoWa('+593 99-123-4567')).toBe('593991234567')
    expect(telefonoWa('+1 (347) 824-8937')).toBe('13478248937')
    expect(telefonoWa('123')).toBe('')
    expect(telefonoWa(undefined)).toBe('')
  })

  it('arma el mensaje con número, piezas y peso', () => {
    const url = avisoWhatsapp({
      wr: 'WR889700',
      pesoLb: 7.5,
      piezas: [{ cantidad: 2 }, { cantidad: 1 }] as any,
      masterClienteId: { _id: 'c1', nombreOficial: 'ANA PÉREZ', telefono: '0991234567' },
    })
    expect(url.startsWith('https://wa.me/593991234567?text=')).toBe(true)
    expect(decodeURIComponent(url.split('text=')[1]!)).toBe('Hola ANA PÉREZ, recibimos tu carga en Courier Box. Warehouse WR889700 · 3 pieza(s) · 7.50 lb.')
  })

  it('sin teléfono no hay enlace', () => {
    expect(avisoWhatsapp({ wr: 'WR1', pesoLb: 1, masterClienteId: { _id: 'c1' } })).toBe('')
  })
})
