/** Boundary for the official SDK. Sensitive values never cross this interface. */
export interface CampoSeguro {
  mount(id: string): void;
  unmount(): void;
  on(event: string, callback: (event: EventoCampo) => void): void;
  update(settings: Record<string, unknown>): void;
}
export interface EventoCampo { error?: unknown; bin?: string | null; errorMessages?: { message: string; cause: string }[]; }
export interface MetodoCartao {
  id: string; payment_type_id: string; additional_info_needed?: string[];
  settings?: { card_number?: Record<string, unknown>; security_code?: Record<string, unknown> }[];
}
export interface EmissorCartao { id: number | string; name: string; }
export interface TitularCartao { cardholderName: string; identificationType: string; identificationNumber: string; }
export interface MercadoPagoCartao {
  fields: {
    create(type: string, options: Record<string, unknown>): CampoSeguro;
    createCardToken(data: TitularCartao): Promise<{ id: string } | void>;
  };
  getPaymentMethods(data: { bin: string }): Promise<{ results: MetodoCartao[] }>;
  getIssuers(data: { paymentMethodId: string; bin: string }): Promise<EmissorCartao[]>;
}
export interface ConstrutorMercadoPago { new (key: string, options: { locale: string; advancedFraudPrevention: false }): MercadoPagoCartao; }
declare global { interface Window { MercadoPago?: ConstrutorMercadoPago; MP_DEVICE_SESSION_ID?: string; } }

export const URL_SDK_CARTAO = 'https://sdk.mercadopago.com/js/v2';
let carregamento: Promise<ConstrutorMercadoPago> | null = null;

/** A single trusted script, bounded wait, and explicit retry after failure. */
export function carregarSdkCartao(): Promise<ConstrutorMercadoPago> {
  if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
  if (carregamento) return carregamento;
  carregamento = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = URL_SDK_CARTAO;
    script.async = true;
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
      if (ok && window.MercadoPago) resolve(window.MercadoPago);
      else { script.remove(); carregamento = null; reject(new Error('SDK_INDISPONIVEL')); }
    };
    const timer = setTimeout(() => finish(false), 15_000);
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.appendChild(script);
  });
  return carregamento;
}
