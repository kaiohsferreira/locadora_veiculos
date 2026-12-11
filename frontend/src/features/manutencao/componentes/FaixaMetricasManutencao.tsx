import { Botao, Esqueleto, Icone } from '@/components/ui';
import { formatarMoeda, formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_MANUTENCAO_CUSTO_NO_MES,
  MENSAGEM_MANUTENCAO_ERRO_RESUMO,
  MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO,
  mensagemManutencaoAtivas,
  mensagemManutencaoOrdensAtivas,
} from '@/lib/mensagens';
import type { ResumoManutencaoRetorno } from '@/types/manutencao';

export interface FaixaMetricasManutencaoProps {
  /** Primeira carga: aparecem os esqueletos. */
  carregando: boolean;
  /** O resumo falhou: a faixa mostra a mensagem no lugar dos valores. */
  erro: boolean;
  /** A nova tentativa está em andamento. */
  tentando: boolean;
  resumo: ResumoManutencaoRetorno | undefined;
  aoTentarNovamente: () => void;
}

/**
 * Resumo à direita do bloco de histórico (protótipo BoManutencao.html): uma frase com os números em negrito, "5 ordens
 * ativas, R$ 15.097,50 de custo no mês". "Ordens ativas" não depende do período; o custo é o do mês corrente, pela data de
 * saída (o servidor já manda pronto).
 */
export function FaixaMetricasManutencao({
  carregando,
  erro,
  tentando,
  resumo,
  aoTentarNovamente,
}: FaixaMetricasManutencaoProps) {
  if (carregando) {
    return (
      <div aria-busy="true" className="max-w-full">
        <Esqueleto className="h-5 w-72 max-w-full" />
      </div>
    );
  }

  if (erro || resumo === undefined) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-corpo-denso text-erro-texto">
        <Icone nome="error" tamanho={18} />
        <span>{MENSAGEM_MANUTENCAO_ERRO_RESUMO}</span>
        <Botao variante="secundario" tamanho="pequeno" onClick={aoTentarNovamente} disabled={tentando}>
          {MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO}
        </Botao>
      </div>
    );
  }

  return (
    <p className="text-corpo-denso text-texto-secundario">
      <strong className="font-semibold text-preto">
        {mensagemManutencaoOrdensAtivas(resumo.ordensAbertas, formatarNumero(resumo.ordensAbertas))}
      </strong>{' '}
      {mensagemManutencaoAtivas(resumo.ordensAbertas)}, <strong className="font-semibold text-preto">{formatarMoeda(resumo.custoPeriodo)}</strong>{' '}
      {MENSAGEM_MANUTENCAO_CUSTO_NO_MES}
    </p>
  );
}
