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

/** "Paquete predeterminado" de TP: medidas (pulgadas) y peso (lb) de una caja que se repite. */
export interface Plantilla {
  _id: string
  nombre: string
  largo: number
  ancho: number
  alto: number
  pesoLb: number
}
export type PlantillaForm = Omit<Plantilla, '_id' | 'largo' | 'ancho' | 'alto' | 'pesoLb'> & Record<'largo' | 'ancho' | 'alto' | 'pesoLb', number | string>

/** Un gasto del warehouse: entra al Centro de costos enlazado a la caja. */
export interface GastoForm {
  proveedor: string
  categoria: string
  descripcion: string
  monto: number | string
}
export interface GastoWarehouse extends GastoForm {
  _id: string
  monto: number
  fecha: string
  creadoPor?: { _id: string; name: string } | null
}

/** Si los gastos fallan, la caja igual se guardó: el backend lo avisa en `gastosError`. */
export interface Guardado {
  paquete: Warehouse
  gastosError: string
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
  gastos: GastoForm[]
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
    return (await this.post<Guardado>('v1/paquetes/warehouse', payload)).data
  }

  async detalle(id: string) {
    const res = await this.get<{ paquete: Warehouse }>(`v1/paquetes/warehouse/${id}`)
    return res.data.paquete
  }

  async editar(id: string, cambios: Partial<WarehousePayload>) {
    return (await this.patch<Guardado>(`v1/paquetes/warehouse/${id}`, cambios)).data
  }

  async gastos(id: string) {
    return (await this.get<{ gastos: GastoWarehouse[] }>(`v1/paquetes/warehouse/${id}/gastos`)).data.gastos
  }

  async plantillas() {
    return (await this.get<{ plantillas: Plantilla[] }>('v1/paquetes/warehouse/plantillas')).data.plantillas
  }

  async guardarPlantilla(datos: PlantillaForm, id?: string) {
    const res = id
      ? await this.patch<{ plantilla: Plantilla }>(`v1/paquetes/warehouse/plantillas/${id}`, datos)
      : await this.post<{ plantilla: Plantilla }>('v1/paquetes/warehouse/plantillas', datos)
    return res.data.plantilla
  }

  async borrarPlantilla(id: string) {
    await this.delete(`v1/paquetes/warehouse/plantillas/${id}`)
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

  /** Anular como en TP: sale de facturación y del counter. 409 si tiene factura vigente o ya se entregó. */
  async anular(id: string, motivo: string) {
    const res = await this.post<{ ok: true; wr: string }>(`v1/paquetes/warehouse/${id}/anular`, { motivo })
    return res.data
  }

  async reactivar(id: string) {
    const res = await this.post<{ ok: true; wr: string; estado: string }>(`v1/paquetes/warehouse/${id}/reactivar`, {})
    return res.data
  }
}

export const warehouseApi = new WarehouseAPI()
