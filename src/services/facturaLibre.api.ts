import APIBase from './httpBase'
import type { ClienteFacturable, DatoFaltante, FacturaEmitida, PerfilFacturacion } from './facturacion.api'

/** «Factura libre» (Crear factura de TP): warehouses del cliente más líneas de servicio, ítem o seguro. */

export type TipoLineaLibre = 'servicio' | 'item' | 'seguro' | 'delivery' | 'courier' | 'reembolso' | 'aduana' | 'gestion'

export interface LineaLibre {
  tipo: TipoLineaLibre
  descripcion: string
  cantidad: number
  precioUnitario: number
  gravaIva: boolean
}

export interface TotalesLibre {
  subtotal: number
  descuento: number
  baseIva: number
  baseCero: number
  iva: number
  total: number
}

export type TarifaInvoice = { nombre: string; fleteLb: number; arancelLb: number | null }
export type Cargo = TarifaInvoice & { paqueteId: string; pesoLb: number; arancelLb: number }
type Catalogo = { tarifas: TarifaInvoice[]; version: string }
const ruta = 'v1/facturacion/tarifas-invoice'

export interface EntradaLibre {
  cargos?: Cargo[]
  totalRevisado?: number
  clienteId: string
  paqueteIds: string[]
  lineas: LineaLibre[]
  descuentoPorcentaje: number
  /** YYYY-MM-DD; vacío = vence el día de emisión. */
  fechaVencimiento: string
  perfilId?: string
  consumidorFinal?: boolean
  /** Enviar la factura por email/WhatsApp al emitirla (como «enviar email» en TP). */
  notificar?: boolean
}

export interface PreviewLibre {
  totales: TotalesLibre
  ivaPorcentaje: number
  fechaVencimiento: string
  cliente: ClienteFacturable
  perfilId: string
  perfiles: PerfilFacturacion[]
  faltantes: DatoFaltante[]
  consumidorFinalPosible: boolean
  listo: boolean
}

class FacturaLibreAPI extends APIBase {
  async catalogo() { return (await this.get<Catalogo>(ruta)).data }
  async guardarTarifa(tarifa: TarifaInvoice, anterior: string, version: string) {
    return (await this.put<Catalogo>(ruta, { tarifa, anterior, version })).data
  }

  /** Los totales y la validación del cliente, calculados en el servidor igual que al emitir. */
  async preview(entrada: EntradaLibre) {
    return (await this.post<PreviewLibre>('v1/facturacion/libre/preview', entrada)).data
  }

  async emitir(entrada: EntradaLibre) {
    // Contifico firma y manda al SRI en la misma llamada.
    const res = await this.post<{ facturaId: string; factura: FacturaEmitida }>('v1/facturacion/libre', entrada, undefined, { timeout: 90000 })
    return res.data
  }

  /** Reenvía la factura por email (al correo indicado o al del cliente). */
  async enviarEmail(facturaId: string, para?: string) {
    return (await this.post<{ message: string; para: string }>(`v1/facturacion/${facturaId}/email`, para ? { para } : {})).data
  }

  /** Lo que Contifico no deja hacer por API ya se hizo a mano. */
  async resolverPendienteContifico(facturaId: string) {
    return (await this.post<{ message: string }>(`v1/facturacion/${facturaId}/contifico-pendiente/resuelto`, {})).data
  }
}

export const facturaLibreApi = new FacturaLibreAPI()
