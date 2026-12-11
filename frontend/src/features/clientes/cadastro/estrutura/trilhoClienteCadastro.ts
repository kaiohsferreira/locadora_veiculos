import type { EtapaFluxo } from '@/components/ui/Etapas';
import {
  MENSAGEM_CADASTRO_ETAPA_1_CONCLUIDA,
  MENSAGEM_CADASTRO_ETAPA_1_SITUACAO,
  MENSAGEM_CADASTRO_ETAPA_1_TITULO,
  MENSAGEM_CADASTRO_ETAPA_2_EM_PREENCHIMENTO,
  MENSAGEM_CADASTRO_ETAPA_2_SITUACAO,
  MENSAGEM_CADASTRO_ETAPA_2_TITULO,
  MENSAGEM_CADASTRO_ETAPA_3_SITUACAO,
  MENSAGEM_CADASTRO_ETAPA_3_TITULO,
  MENSAGEM_CADASTRO_PILAR_GRATIS_TEXTO,
  MENSAGEM_CADASTRO_PILAR_GRATIS_TITULO,
  MENSAGEM_CADASTRO_PILAR_RESERVA_TEXTO,
  MENSAGEM_CADASTRO_PILAR_RESERVA_TITULO,
  MENSAGEM_CADASTRO_PILAR_VERIFICADO_TEXTO,
  MENSAGEM_CADASTRO_PILAR_VERIFICADO_TITULO,
} from '@/lib/mensagens';
import type { ItemApoioTrilho } from './TrilhoCadastro';

/** Etapas do cadastro do cliente vistas da tela de dados pessoais (a primeira em preenchimento). */
export const ETAPAS_CLIENTE_DADOS: readonly EtapaFluxo[] = [
  { chave: 'dados', rotulo: MENSAGEM_CADASTRO_ETAPA_1_TITULO, apoio: MENSAGEM_CADASTRO_ETAPA_1_SITUACAO },
  { chave: 'documentos', rotulo: MENSAGEM_CADASTRO_ETAPA_2_TITULO, apoio: MENSAGEM_CADASTRO_ETAPA_2_SITUACAO },
  { chave: 'confirmacao', rotulo: MENSAGEM_CADASTRO_ETAPA_3_TITULO, apoio: MENSAGEM_CADASTRO_ETAPA_3_SITUACAO },
];

/** Etapas do cadastro do cliente vistas da tela de documentos (a primeira concluída, a segunda em preenchimento). */
export const ETAPAS_CLIENTE_DOCUMENTOS: readonly EtapaFluxo[] = [
  { chave: 'dados', rotulo: MENSAGEM_CADASTRO_ETAPA_1_TITULO, apoio: MENSAGEM_CADASTRO_ETAPA_1_CONCLUIDA },
  { chave: 'documentos', rotulo: MENSAGEM_CADASTRO_ETAPA_2_TITULO, apoio: MENSAGEM_CADASTRO_ETAPA_2_EM_PREENCHIMENTO },
  { chave: 'confirmacao', rotulo: MENSAGEM_CADASTRO_ETAPA_3_TITULO, apoio: MENSAGEM_CADASTRO_ETAPA_3_SITUACAO },
];

/** Bloco de apoio embaixo do trilho, igual nas duas telas do cadastro do cliente. */
export const ITENS_APOIO_CLIENTE: readonly ItemApoioTrilho[] = [
  { titulo: MENSAGEM_CADASTRO_PILAR_RESERVA_TITULO, texto: MENSAGEM_CADASTRO_PILAR_RESERVA_TEXTO },
  { titulo: MENSAGEM_CADASTRO_PILAR_GRATIS_TITULO, texto: MENSAGEM_CADASTRO_PILAR_GRATIS_TEXTO },
  { titulo: MENSAGEM_CADASTRO_PILAR_VERIFICADO_TITULO, texto: MENSAGEM_CADASTRO_PILAR_VERIFICADO_TEXTO },
];
