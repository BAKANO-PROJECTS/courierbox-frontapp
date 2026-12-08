// Tipos y formularios vacíos de Ventas de productos; useVentasProductos los re-exporta.
export interface ProductoInventario {
  _id: string
  nombre: string
  descripcion?: string
  precio: number
  precioMayorista: number
  costo: number
  comision: number
  stock: number
  activo: boolean
}

export interface ClienteLite {
  _id: string
  nombreOficial: string
  codigoCasillero?: string
  email?: string
  telefono?: string
}

export interface NuevoClientePayload {
  nombreOficial: string
  cedulaRuc?: string
  email?: string
  telefono?: string
  codigoCasillero?: string
}

export interface Vendedor {
  _id: string
  name?: string
  email: string
}

export interface Cuota {
  fecha: string
  monto: number
  pagada?: boolean
}

export type VentaEstadoPago = 'pendiente' | 'parcial' | 'pagado'

export const METODOS_ABONO = ['efectivo', 'transferencia', 'tarjeta', 'deposito', 'otro'] as const
export type MetodoAbono = (typeof METODOS_ABONO)[number]

/** One payment against a sale, as the API returns it. */
export interface Abono {
  _id: string
  monto: number
  fecha: string
  metodo: MetodoAbono
  referencia: string
  notas: string
  registradoPorNombre: string
  createdAt: string
}

export interface Venta {
  _id: string
  fecha: string
  clienteNombre: string
  productoNombre: string
  cantidad: number
  metodoPago: string
  subtotal: number
  costoUnitario: number
  comisionUnitaria: number
  total: number
  valorPagado: number
  saldo: number
  estadoPago: VentaEstadoPago
  esCredito: boolean
  abonos: Abono[]
  cuotas: Cuota[]
  vendedorNombre: string
  /** Ventas con varios items; las viejas no lo traen. */
  items?: { productoNombre: string; cantidad: number; precioUnitario: number; subtotal: number }[]
}

/** Totals for the whole filtered set, not just the page of rows on screen. */
export interface ResumenVentas {
  ventas: number
  total: number
  cobrado: number
  pendiente: number
  conSaldo: number
  costo: number
  comision: number
  /** Subtotal (sin envío) − costo − comisión, del rango filtrado. */
  margen: number
  /** Lo vendido en productos, sin envío. */
  vendido?: number
}

/** Una fila del resumen por producto: lo vendido, lo que se va en costo y comisión, y lo que queda. */
export interface MargenProducto {
  producto: string
  unidades: number
  vendido: number
  costo: number
  comision: number
  margen: number
}

/** Primer y último día de un mes 'YYYY-MM', como los pide el filtro desde/hasta. */
export function rangoDeMes(mes: string) {
  const [y = 0, m = 0] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, '0')}` }
}

/** Margen de una venta: precio de los productos (sin envío) − costo − comisión. */
export const margenVenta = (v: Pick<Venta, 'subtotal' | 'cantidad' | 'costoUnitario' | 'comisionUnitaria'>) =>
  (Number(v.subtotal) || 0) - ((Number(v.costoUnitario) || 0) + (Number(v.comisionUnitaria) || 0)) * (Number(v.cantidad) || 0)

export type FiltroCobro = 'todas' | 'con_saldo' | 'pagado'

export function nuevoAbonoForm() {
  return {
    monto: 0,
    fecha: new Date().toISOString().slice(0, 10),
    metodo: 'efectivo' as MetodoAbono,
    referencia: '',
    notas: '',
  }
}

export function nuevoProductoForm() {
  return { nombre: '', descripcion: '', precio: 0, precioMayorista: 0, costo: 0, comision: 0, stock: 0 }
}

/** Un item del formulario de venta. */
export function nuevaLinea() {
  return { productoId: '', cantidad: 1, precioModo: 'automatico' as 'automatico' | 'manual', precioUnitario: 0 }
}
export type LineaForm = ReturnType<typeof nuevaLinea>

export function nuevaVentaForm() {
  return {
    fecha: new Date().toISOString().slice(0, 10),
    vendedorNombre: '',
    vendedorId: '',
    clienteId: '',
    clienteNombre: '',
    clienteEmail: '',
    items: [nuevaLinea()] as LineaForm[],
    metodoEntrega: 'retiro_oficina' as 'retiro_oficina' | 'envio',
    valorEnvio: 0,
    metodoPago: '',
    pagoConfirmado: false,
    esCredito: false,
    abono: 0,
    cuotas: [] as Cuota[],
    observacion: '',
  }
}

/** Margen por unidad de un producto: precio − costo − comisión. */
export function margenUnidad(p: { precio: number; costo: number; comision: number }) {
  return (Number(p.precio) || 0) - (Number(p.costo) || 0) - (Number(p.comision) || 0)
}
