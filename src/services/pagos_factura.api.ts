import APIBase from './httpBase'

export type EstadoPago = 'por_verificar' | 'verificado' | 'devuelto' | 'anulado'
export type TipoPago = 'transferencia' | 'deposito' | 'efectivo' | 'tarjeta' | 'otro'

type Persona = { _id: string; name?: string } | null

export interface PagoFactura {
  _id: string
  numero: string
  facturas: { facturaId: string; numeroFactura: string; monto: number }[]
  clienteId: { _id: string; nombreOficial: string; codigoCasillero: string; email?: string; cedulaRuc?: string; telefono?: string; direccion?: string } | null
  fecha: string
  tipo: TipoPago
  monto: number
  moneda: string
  tasa: number
  cuentaBancariaId: { _id: string; banco: string; numeroCuenta: string } | null
  referencia: string
  comprobanteUrl: string
  nota: string
  agenteId: Persona
  creadoPor: Persona
  estado: EstadoPago
  origen: 'portal' | 'staff'
  verificadoPor?: Persona
  verificadoEn?: string | null
  devueltoPor?: Persona
  devueltoEn?: string | null
  devueltoMotivo?: string
  anuladoPor?: Persona
  anuladoEn?: string | null
  anuladoMotivo?: string
  createdAt: string
}

export interface FiltrosPagos {
  q: string
  cuentaBancariaId: string
  tipo: string
  agenteId: string
  desde: string
  hasta: string
}

export interface ListaPagos {
  pagos: PagoFactura[]
  page: number
  limit: number
  totales: { count: number; monto: number }
}

export interface ClientePorPagar {
  _id: string
  nombreOficial: string
  codigoCasillero: string
  cedulaRuc?: string
}

export interface FacturaPorPagar {
  _id: string
  numeroFactura: string
  totalGeneral: number
  pagado?: number
  porVerificar?: number
  saldo: number
  estado: string
  createdAt: string
}

class PagosFacturaAPI extends APIBase {
  private readonly base = 'v1/pagos-factura'

  async listar(query: string): Promise<ListaPagos> {
    return (await this.get<ListaPagos>(`${this.base}?${query}`)).data
  }

  async buscarClientes(q: string): Promise<ClientePorPagar[]> {
    return (await this.get<{ clientes: ClientePorPagar[] }>(`${this.base}/por-pagar?q=${encodeURIComponent(q)}`)).data.clientes
  }

  async facturasDeCliente(clienteId: string): Promise<FacturaPorPagar[]> {
    return (await this.get<{ facturas: FacturaPorPagar[] }>(`${this.base}/por-pagar?clienteId=${clienteId}`)).data.facturas
  }

  async crear(form: FormData): Promise<PagoFactura> {
    return (await this.post<{ pago: PagoFactura }>(this.base, form)).data.pago
  }

  async detalle(id: string) {
    return (await this.get<{ pago: PagoFactura }>(`${this.base}/${id}`)).data.pago
  }

  async enviarEmail(id: string) {
    return (await this.post<{ enviadoA: string }>(`${this.base}/${id}/email`, {})).data.enviadoA
  }

  async verificar(id: string) {
    return (await this.post<{ pago: PagoFactura }>(`${this.base}/${id}/verificar`, {})).data.pago
  }

  async verificarVarios(ids: string[]) {
    return (await this.post<{ verificados: string[]; errores: { id: string; error: string }[] }>(`${this.base}/verificar`, { ids })).data
  }

  async cerrar(id: string, accion: 'devolver' | 'anular', motivo: string) {
    return (await this.post<{ pago: PagoFactura }>(`${this.base}/${id}/${accion}`, { motivo })).data.pago
  }
}

export const pagosFacturaApi = new PagosFacturaAPI()
