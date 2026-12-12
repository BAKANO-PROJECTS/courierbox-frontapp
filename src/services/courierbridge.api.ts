import APIBase from "./httpBase";

class CourierBridgeAPI extends APIBase {
  async getFacturasPendientes(casillero: string) {
    const res = await this.get<any>(`v1/facturacion/pendientes/${encodeURIComponent(casillero.toUpperCase())}`);
    return res.data;
  }

  async transferencia(token: string) {
    const res = await this.post<{ numeroFactura: string; estado: string; saldo: number; paquetes?: Array<{ referencia: string; tracking: string; descripcion?: string; pesoLb?: number }> }>("v1/facturacion/transferencia", { token });
    return res.data;
  }

  async enlaceTransferencia(id: string) {
    const res = await this.post<{ url: string }>(`v1/facturacion/${id}/enlace-transferencia`, {});
    return res.data.url;
  }

  async registrarPago(formData: FormData) {
    const res = await this.post<any>("v1/facturacion/pagar", formData);
    return res.data;
  }
}

export const courierBridgeApi = new CourierBridgeAPI();
