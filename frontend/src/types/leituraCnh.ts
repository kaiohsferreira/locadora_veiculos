/**
 * Leitura da CNH (POST /api/clientes/leitura-cnh, contrato cliente-documento v2, bloco lote4_leitura_cnh_30_11_2026).
 * Os nomes seguem o retorno da API. Não traz nome do provedor nem do modelo.
 */
export interface RespostaLeituraCnh {
  /** Número do registro, como lido (só dígitos). Nulo quando o leitor não achou. */
  numeroCnh: string | null;
  /** Uma das categorias da CNH (A, B, AB, C, D ou E), ou nula. */
  categoria: string | null;
  /** Validade em yyyy-MM-dd, ou nula. */
  validade: string | null;
  /** Validade em dd/MM/yyyy, ou vazio. */
  validadeStr: string;
  confiancaNumero: number;
  confiancaCategoria: number;
  confiancaValidade: number;
  /** Confiança geral, de 0 a 1. */
  confiancaGeral: number;
  /** Confiança mínima configurada no servidor, de 0 a 1. */
  confiancaMinima: number;
  /** Verdadeiro quando a confiança geral está abaixo da mínima (igual à mínima não exige). */
  requerConferenciaManual: boolean;
}
