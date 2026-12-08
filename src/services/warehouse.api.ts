import APIBase from './httpBase'
import type { Warehouse } from './paquetes.api'

/** "Nuevo warehouse": el ingreso de carga nativo que reemplaza "Crear Warehouse" de Tracking Premium. */

export type Instrucciones = 'ninguna' | 'aereo' | 'maritimo' | 'terrestre'
export type TipoWarehouse = 'ninguno' | 'refrigerado' | 'express'

export interface ClienteWarehouse {
  _id: string
  nombreOficial: string
  codigoCasillero: string
  cedulaRuc?: string
  email?: string
  telefono?: string
  direccion?: string
}

export interface PiezaForm {
  carrier: string
  tracking: string
  descripcion: string
  valor: number | string
  largo: number | string
  ancho: number | string
  alto: number | string
  pesoLb: number | string
  cantidad: number | string
}

export interface WarehousePayload {
  shipperId: string
  destinatarioId: string
  instrucciones: Instrucciones
  tipo: TipoWarehouse
  agenteId: string
  agencia: string
  notas: string
  imagenUrl: string
  firmaNombre: string
  firmaDataUrl: string
  notificarShipper: boolean
  notificarDestinatario: boolean
  piezas: PiezaForm[]
}

export interface ClienteNuevo {
  nombre: string
  apellido: string
  email: string
  documento: string
  direccion: string
  telefono: string
}

class WarehouseAPI extends APIBase {
  async crear(payload: WarehousePayload) {
    const res = await this.post<{ paquete: Warehouse }>('v1/paquetes/warehouse', payload)
    return res.data.paquete
  }

  async detalle(id: string) {
    const res = await this.get<{ paquete: Warehouse }>(`v1/paquetes/warehouse/${id}`)
    return res.data.paquete
  }

  async editar(id: string, cambios: Partial<WarehousePayload>) {
    const res = await this.patch<{ paquete: Warehouse }>(`v1/paquetes/warehouse/${id}`, cambios)
    return res.data.paquete
  }

  async buscarClientes(q: string) {
    const res = await this.get<{ clientes: ClienteWarehouse[] }>(`v1/paquetes/warehouse/clientes?q=${encodeURIComponent(q)}`)
    return res.data.clientes
  }

  async crearCliente(datos: ClienteNuevo) {
    const res = await this.post<{ cliente: ClienteWarehouse }>('v1/paquetes/warehouse/clientes', datos)
    return res.data.cliente
  }

  async agentes() {
    const res = await this.get<{ agentes: { _id: string; name: string }[] }>('v1/paquetes/warehouse/agentes')
    return res.data.agentes
  }

  async subirImagen(file: File) {
    const form = new FormData()
    form.append('imagen', file)
    const res = await this.post<{ url: string }>('v1/paquetes/warehouse/imagen', form)
    return res.data.url
  }
}

export const warehouseApi = new WarehouseAPI()
