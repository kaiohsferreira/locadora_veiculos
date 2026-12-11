import type { SituacaoEtapa } from '@/components/ui/Etapas';
import {
  MENSAGEM_CADASTRO_ETAPA_SR_ATUAL,
  MENSAGEM_CADASTRO_ETAPA_SR_CONCLUIDA,
  MENSAGEM_CADASTRO_ETAPA_SR_PENDENTE,
} from '@/lib/mensagens';

/** Textos para leitores de tela de cada situação de etapa, iguais em todas as telas de cadastro. */
export const DESCRICOES_ETAPAS_CADASTRO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: MENSAGEM_CADASTRO_ETAPA_SR_CONCLUIDA,
  atual: MENSAGEM_CADASTRO_ETAPA_SR_ATUAL,
  pendente: MENSAGEM_CADASTRO_ETAPA_SR_PENDENTE,
};
