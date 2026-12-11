import { Etapas, type EtapaFluxo } from '@/components/ui';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import { MENSAGEM_TRILHA_DESCRICOES } from '@/lib/mensagensVistoriaAvarias';
import { etapasDaTrilha } from './etapasTrilha';

export interface TrilhaVistoriaProps {
  /** Com a vistoria registrada, a etapa 2 fica concluída e a 3 passa a ser a atual (a tela avança para o contrato). */
  vistoriaRegistrada: boolean;
}

/** Nomes das quatro etapas da locação (tela 16), na ordem do protótipo. */
const ETAPAS_LOCACAO: readonly EtapaFluxo[] = MENSAGENS_RETIRADA.passos.map((rotulo, indice) => ({
  chave: `etapa-${indice + 1}`,
  rotulo,
}));

/**
 * Trilha de quatro etapas no cabeçalho da vistoria (protótipo BoVistoria.html, `.st`). A etapa 1 fica concluída; a 2 é a
 * atual até a vistoria ser registrada, e a 3 passa a ser a atual depois. Só apresentação: a regra vem de `etapasDaTrilha`.
 */
export function TrilhaVistoria({ vistoriaRegistrada }: TrilhaVistoriaProps) {
  const atual = etapasDaTrilha(vistoriaRegistrada).findIndex((etapa) => etapa.situacao === 'atual');
  return (
    <Etapas
      etapas={ETAPAS_LOCACAO}
      atual={atual}
      rotuloLista={MENSAGENS_RETIRADA.etapasRotulo}
      descricoes={MENSAGEM_TRILHA_DESCRICOES}
      marcadorConcluida="numero"
    />
  );
}
