import type { EtapaFluxo } from '@/components/ui/Etapas';
import type { ItemApoioTrilho } from '@/features/clientes/cadastro/estrutura';
import {
  MENSAGEM_LOCADORA_ETAPA_1_TITULO,
  MENSAGEM_LOCADORA_ETAPA_2_TITULO,
  MENSAGEM_LOCADORA_ETAPA_3_TITULO,
  MENSAGEM_LOCADORA_PILAR_ETAPAS_TEXTO,
  MENSAGEM_LOCADORA_PILAR_ETAPAS_TITULO,
  MENSAGEM_LOCADORA_PILAR_PAINEL_TEXTO,
  MENSAGEM_LOCADORA_PILAR_PAINEL_TITULO,
  MENSAGEM_LOCADORA_PILAR_RESERVAS_TEXTO,
  MENSAGEM_LOCADORA_PILAR_RESERVAS_TITULO,
  MENSAGEM_LOCADORA_SITUACAO_AGUARDANDO,
  MENSAGEM_LOCADORA_SITUACAO_CONCLUIDA,
  MENSAGEM_LOCADORA_SITUACAO_EM_PREENCHIMENTO,
} from '@/lib/mensagens';

/** Etapas vistas da etapa 1 (desenho LocadoraEmpresa): a 1 em preenchimento, as outras aguardando. */
export const ETAPAS_LOCADORA_EMPRESA: readonly EtapaFluxo[] = [
  { chave: 'empresa', rotulo: MENSAGEM_LOCADORA_ETAPA_1_TITULO, apoio: MENSAGEM_LOCADORA_SITUACAO_EM_PREENCHIMENTO },
  { chave: 'responsavel', rotulo: MENSAGEM_LOCADORA_ETAPA_2_TITULO, apoio: MENSAGEM_LOCADORA_SITUACAO_AGUARDANDO },
  { chave: 'confirmacao', rotulo: MENSAGEM_LOCADORA_ETAPA_3_TITULO, apoio: MENSAGEM_LOCADORA_SITUACAO_AGUARDANDO },
];

/** Etapas vistas da etapa 2 (desenho LocadoraResponsavel): a 1 concluída, a 2 em preenchimento. */
export const ETAPAS_LOCADORA_RESPONSAVEL: readonly EtapaFluxo[] = [
  { chave: 'empresa', rotulo: MENSAGEM_LOCADORA_ETAPA_1_TITULO, apoio: MENSAGEM_LOCADORA_SITUACAO_CONCLUIDA },
  { chave: 'responsavel', rotulo: MENSAGEM_LOCADORA_ETAPA_2_TITULO, apoio: MENSAGEM_LOCADORA_SITUACAO_EM_PREENCHIMENTO },
  { chave: 'confirmacao', rotulo: MENSAGEM_LOCADORA_ETAPA_3_TITULO, apoio: MENSAGEM_LOCADORA_SITUACAO_AGUARDANDO },
];

/** Bloco de apoio do trilho escuro das etapas 1 e 2: os três textos do desenho (`.pil`). */
export const ITENS_APOIO_LOCADORA: readonly ItemApoioTrilho[] = [
  { titulo: MENSAGEM_LOCADORA_PILAR_ETAPAS_TITULO, texto: MENSAGEM_LOCADORA_PILAR_ETAPAS_TEXTO },
  { titulo: MENSAGEM_LOCADORA_PILAR_PAINEL_TITULO, texto: MENSAGEM_LOCADORA_PILAR_PAINEL_TEXTO },
  { titulo: MENSAGEM_LOCADORA_PILAR_RESERVAS_TITULO, texto: MENSAGEM_LOCADORA_PILAR_RESERVAS_TEXTO },
];
