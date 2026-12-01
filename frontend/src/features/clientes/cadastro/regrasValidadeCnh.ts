/**
 * Selo e linha da validade da CNH na tela 21 (contrato cliente-documento).
 * A função olha só a data que está no campo e a data local do navegador, sem consulta a órgão nenhum.
 * Quem esconde o selo enquanto a data é só a sugerida pela leitura é o bloco da habilitação (CamposCadastro.tsx).
 */
import {
  MENSAGEM_CADASTRO_VALIDADE_ATE_1_ANO,
  MENSAGEM_CADASTRO_VALIDADE_MAIS_1_ANO,
  MENSAGEM_CADASTRO_VALIDADE_MAIS_2_ANOS,
  MENSAGEM_CADASTRO_VALIDADE_MAIS_3_ANOS,
  MENSAGEM_CADASTRO_VALIDADE_VENCE_HOJE,
} from '@/lib/mensagensCadastro';
import { dataIsoDepoisDeAnos, ehDataIsoPassada, ehDataIsoValida } from '@/lib/validadores';

/** Faixas do selo: hoje, e depois de hoje pelo marco de 1, 2 ou 3 anos. */
export type FaixaValidadeCnh = 'vence-hoje' | 'ate-1-ano' | 'mais-de-1-ano' | 'mais-de-2-anos' | 'mais-de-3-anos';

/**
 * Faixa para a data digitada. Vazia, incompleta, inexistente ou passada devolve nulo (sem selo e sem linha).
 * Hoje é "vence-hoje"; depois de hoje, o marco de k anos é hoje + k anos (o "mais de" é estrito).
 */
export function faixaValidadeCnh(valor: string, hoje: Date = new Date()): FaixaValidadeCnh | null {
  if (!ehDataIsoValida(valor) || ehDataIsoPassada(valor, hoje)) return null;
  if (!dataIsoDepoisDeAnos(valor, 0, hoje)) return 'vence-hoje';
  if (dataIsoDepoisDeAnos(valor, 3, hoje)) return 'mais-de-3-anos';
  if (dataIsoDepoisDeAnos(valor, 2, hoje)) return 'mais-de-2-anos';
  if (dataIsoDepoisDeAnos(valor, 1, hoje)) return 'mais-de-1-ano';
  return 'ate-1-ano';
}

/** Texto da linha abaixo do campo para cada faixa. */
export function linhaValidadeCnh(faixa: FaixaValidadeCnh): string {
  switch (faixa) {
    case 'vence-hoje':
      return MENSAGEM_CADASTRO_VALIDADE_VENCE_HOJE;
    case 'ate-1-ano':
      return MENSAGEM_CADASTRO_VALIDADE_ATE_1_ANO;
    case 'mais-de-1-ano':
      return MENSAGEM_CADASTRO_VALIDADE_MAIS_1_ANO;
    case 'mais-de-2-anos':
      return MENSAGEM_CADASTRO_VALIDADE_MAIS_2_ANOS;
    case 'mais-de-3-anos':
      return MENSAGEM_CADASTRO_VALIDADE_MAIS_3_ANOS;
  }
}
