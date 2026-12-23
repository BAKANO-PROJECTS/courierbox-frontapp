import APIBase from './httpBase'

export interface Recepcion {
  numero: string
  fecha: string
  costo: number | null
}

export interface CajaRecepcion {
  wr: string
  cliente: string
  estado: 'facturada' | 'pendiente' | 'anulada'
  pesoLb: number
  factura?: string
  libras?: number
  monto?: number
  estimado?: boolean
  fecha?: string
}

export interface DetalleRecepcion extends Recepcion {
  filas: CajaRecepcion[]
  pendientes: number
  recibidoLb: number
  facturadoLb: number
  facturado: number
  conIva: number | null
  utilidad: number | null
  margen: number | null
  alerta: boolean
}

export interface ListaRecepciones {
  lista: (Recepcion & { cajas: number })[]
  total: number
}

const base = 'v1/etl/recepciones'
class RecepcionesAPI extends APIBase {
  async listar(buscar: string, pagina: number) {
    return (await this.get<ListaRecepciones>(base, undefined, { params: { buscar, pagina } })).data
  }

  async detalle(numero: string) {
    return (await this.get<DetalleRecepcion>(base, undefined, { params: { numero } })).data
  }

  async guardar({ numero, costo: anterior }: Recepcion, costo: number) {
    await this.put(base + '/costo', { numero, costo, anterior })
  }
}

export const recepciones = new RecepcionesAPI()
