import { Esqueleto } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import {
  GESTAO_VENDAS_ERRO_RESUMO,
  GESTAO_VENDAS_RESUMO_E,
  GESTAO_VENDAS_RESUMO_EM_ABERTO,
  GESTAO_VENDAS_RESUMO_NO_MES,
  GESTAO_VENDAS_RESUMO_PIPELINE,
  textoResumoEfetivadas,
  textoResumoEmTransferencia,
  textoResumoNegociacoes,
  textoResumoVendas,
} from '@/lib/mensagensGestaoVendas';
import type { ResumoNegociacoes } from '@/types/gestaoVendas';

export interface ResumoVendasProps {
  /** Totais do servidor; ausentes enquanto carregam ou se a consulta falhou. */
  resumo: ResumoNegociacoes | undefined;
  carregando: boolean;
  /** A consulta falhou e não há totais para mostrar: a frase vira o aviso de erro. */
  erro: boolean;
}

/**
 * Resumo em frase do topo da tela (protótipo BoVendas, no lugar dos cartões): negociações em aberto e o valor em pipeline,
 * as que estão com documentação em andamento e as vendas do mês. Os números são os totais do servidor, em negrito, como no
 * desenho. Enquanto carrega, um esqueleto; sem totais e com erro, o aviso.
 */
export function ResumoVendas({ resumo, carregando, erro }: ResumoVendasProps) {
  if (resumo === undefined) {
    if (erro) {
      return (
        <p role="alert" className="text-corpo-denso font-semibold text-erro-texto">
          {GESTAO_VENDAS_ERRO_RESUMO}
        </p>
      );
    }
    return carregando ? <Esqueleto className="h-7 w-full max-w-5xl" /> : null;
  }

  const { propostasEmAberto, emTransferencia, vendasNoMes } = resumo;
  return (
    <p className="max-w-5xl text-frase-visao text-texto-apoio-escuro">
      <b className="font-bold text-preto">
        {formatarNumero(propostasEmAberto)} {textoResumoNegociacoes(propostasEmAberto)}
      </b>{' '}
      {GESTAO_VENDAS_RESUMO_EM_ABERTO}{' '}
      <b className="font-bold text-preto">{resumo.valorPropostasEmAbertoStr}</b> {GESTAO_VENDAS_RESUMO_PIPELINE}{' '}
      <b className="font-bold text-preto">{formatarNumero(emTransferencia)}</b> {textoResumoEmTransferencia(emTransferencia)}{' '}
      {GESTAO_VENDAS_RESUMO_E}{' '}
      <b className="font-bold text-preto">
        {formatarNumero(vendasNoMes)} {textoResumoVendas(vendasNoMes)}
      </b>{' '}
      {textoResumoEfetivadas(vendasNoMes)} {GESTAO_VENDAS_RESUMO_NO_MES}
    </p>
  );
}
