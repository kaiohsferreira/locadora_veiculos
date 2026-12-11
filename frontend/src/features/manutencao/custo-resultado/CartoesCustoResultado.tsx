import { EstadoErro, Esqueleto, Icone } from '@/components/ui';
import { LivroBackOffice, type LinhaLivro } from '@/components/backoffice';
import { formatarMoeda } from '@/lib/formatters';
import { MENSAGEM_CARREGANDO } from '@/lib/mensagens';
import {
  MENSAGEM_CUSTO_CARTAO_FATURAMENTO,
  MENSAGEM_CUSTO_ERRO_ATUALIZAR,
  MENSAGEM_CUSTO_ERRO_CARTOES,
  MENSAGEM_CUSTO_FATURAMENTO_MENOS_MANUTENCAO,
  MENSAGEM_CUSTO_LINHA_CORRETIVA,
  MENSAGEM_CUSTO_LINHA_CUSTO_FROTA,
  MENSAGEM_CUSTO_LINHA_LOCACOES,
  MENSAGEM_CUSTO_LINHA_PREVENTIVA,
  MENSAGEM_CUSTO_LINHA_SEMINOVOS,
  MENSAGEM_CUSTO_SECAO_INDICADORES,
  MENSAGEM_CUSTO_TENTAR_NOVAMENTE,
  mensagemCustoConsumoReceita,
  mensagemCustoPeriodoAnterior,
  mensagemCustoResultadoDeAte,
  mensagemCustoVariacaoFaturamento,
} from '@/lib/mensagensCustoResultadoFrota';
import {
  avisoPeriodoVazio,
  textoPercentual,
  valorLiquidoFaturamento,
  valorOuAusente,
} from '@/features/manutencao/custo-resultado/regrasCustoResultado';
import { ComposicaoReceita } from '@/features/manutencao/custo-resultado/ComposicaoReceita';
import type { ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

export interface CartoesCustoResultadoProps {
  /** Números do período. Ausente enquanto a primeira consulta não chegou (ou quando ela falhou). */
  dados: ReturnCustoResultadoFrotaVO | undefined;
  /** Mensagem do erro quando não há números para mostrar. Nulo quando não há erro. */
  mensagemErro: string | null;
  /** Uma nova tentativa do mesmo período falhou: os números anteriores continuam na tela. */
  atualizacaoFalhou: boolean;
  tentando: boolean;
  aoTentarNovamente: () => void;
}

/**
 * Bloco de resultado do período (protótipo BoCustos.html, coluna da esquerda): o título "Resultado de ... a ...", o livro
 * de faturamento e custo, as duas frases de comparação e a composição da receita. Faturamento e a composição só aparecem
 * para quem vê valores (`valoresVisiveis`); custo aparece para todos. Não tem margem negativa: a coluna é um bloco comum.
 */
export function CartoesCustoResultado({
  dados,
  mensagemErro,
  atualizacaoFalhou,
  tentando,
  aoTentarNovamente,
}: CartoesCustoResultadoProps) {
  if (dados === undefined) {
    if (mensagemErro !== null) {
      return (
        <EstadoErro
          titulo={MENSAGEM_CUSTO_ERRO_CARTOES}
          mensagem={mensagemErro}
          aoTentarNovamente={aoTentarNovamente}
          tentando={tentando}
        />
      );
    }
    return <EsqueletoResultado />;
  }

  const aviso = avisoPeriodoVazio(dados);

  return (
    <section aria-label={MENSAGEM_CUSTO_SECAO_INDICADORES} aria-busy={tentando || undefined} className="flex min-w-0 flex-col gap-6">
      {atualizacaoFalhou && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-corpo-denso text-erro-texto">
          <Icone nome="error" tamanho={18} />
          <span>{MENSAGEM_CUSTO_ERRO_ATUALIZAR}</span>
          <button
            type="button"
            onClick={aoTentarNovamente}
            disabled={tentando}
            className="inline-flex min-h-10 items-center rounded-controle border-[1.5px] border-preto bg-branco px-3 font-semibold text-preto transition-colors enabled:hover:bg-preto enabled:hover:text-branco disabled:cursor-not-allowed disabled:opacity-60"
          >
            {MENSAGEM_CUSTO_TENTAR_NOVAMENTE}
          </button>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <h2 className="text-titulo-secao text-preto">
          {mensagemCustoResultadoDeAte(valorOuAusente(dados.deStr), valorOuAusente(dados.ateStr))}
        </h2>
        <LivroBackOffice linhas={linhasDoLivro(dados)} />
        <FrasesComparacao dados={dados} />
        {aviso !== null && <p className="text-corpo-denso text-texto-secundario">{aviso}</p>}
      </div>

      {dados.valoresVisiveis && <ComposicaoReceita dados={dados} />}
    </section>
  );
}

/**
 * Linhas do livro (protótipo `.lg`): faturamento com locações e seminovos, custo com preventiva e corretiva e, por último,
 * o total "Faturamento menos manutenção". Sem valores (cargo que não vê), só o grupo de custo. O total só com faturamento.
 */
function linhasDoLivro(dados: ReturnCustoResultadoFrotaVO): LinhaLivro[] {
  const linhas: LinhaLivro[] = [];
  if (dados.valoresVisiveis) {
    linhas.push({ chave: 'faturamento', tipo: 'cabecalho', rotulo: MENSAGEM_CUSTO_CARTAO_FATURAMENTO, valor: valorOuAusente(dados.faturamentoStr) });
    linhas.push({ chave: 'locacoes', tipo: 'subitem', rotulo: MENSAGEM_CUSTO_LINHA_LOCACOES, valor: valorOuAusente(dados.faturamentoLocacoesStr) });
    linhas.push({ chave: 'seminovos', tipo: 'subitem', rotulo: MENSAGEM_CUSTO_LINHA_SEMINOVOS, valor: valorOuAusente(dados.faturamentoSeminovosStr) });
  }
  linhas.push({ chave: 'custo', tipo: 'cabecalho', rotulo: MENSAGEM_CUSTO_LINHA_CUSTO_FROTA, valor: valorOuAusente(dados.custoTotalStr) });
  linhas.push({ chave: 'preventiva', tipo: 'subitem', rotulo: MENSAGEM_CUSTO_LINHA_PREVENTIVA, valor: valorOuAusente(dados.custoPreventivaStr) });
  linhas.push({ chave: 'corretiva', tipo: 'subitem', rotulo: MENSAGEM_CUSTO_LINHA_CORRETIVA, valor: valorOuAusente(dados.custoCorretivaStr) });
  if (dados.valoresVisiveis && dados.faturamento !== null) {
    linhas.push({
      chave: 'liquido',
      tipo: 'total',
      rotulo: MENSAGEM_CUSTO_FATURAMENTO_MENOS_MANUTENCAO,
      valor: formatarMoeda(valorLiquidoFaturamento(dados.faturamento, dados.custoTotal)),
    });
  }
  return linhas;
}

/**
 * As duas frases do protótipo, abaixo do livro: a variação do faturamento contra o período anterior e o quanto a
 * manutenção consumiu da receita. Cada uma só aparece quando o servidor manda o número; sem valores, não há frase.
 */
function FrasesComparacao({ dados }: { dados: ReturnCustoResultadoFrotaVO }) {
  if (!dados.valoresVisiveis) return null;
  const frases: string[] = [];
  const variacao = dados.variacaoFaturamentoPercentual;
  if (variacao !== null) {
    frases.push(
      mensagemCustoVariacaoFaturamento(
        variacao,
        textoPercentual(Math.abs(variacao)),
        valorOuAusente(dados.deAnteriorStr),
        valorOuAusente(dados.ateAnteriorStr),
        valorOuAusente(dados.faturamentoAnteriorStr),
      ),
    );
  } else if (periodoAnteriorCompleto(dados)) {
    // Sem variação (período anterior zero ou sem base), a frase cita o período anterior. Sem as duas datas e o valor, não há frase.
    frases.push(mensagemCustoPeriodoAnterior(dados.deAnteriorStr, dados.ateAnteriorStr, dados.faturamentoAnteriorStr));
  }
  if (dados.percentualCustoSobreFaturamento !== null) {
    frases.push(mensagemCustoConsumoReceita(textoPercentual(dados.percentualCustoSobreFaturamento)));
  }
  if (frases.length === 0) return null;
  return <p className="text-apoio-leitura text-texto-secundario">{frases.join(' ')}</p>;
}

/** Verdadeiro só quando as duas datas e o valor do período anterior vieram com texto da API. */
function periodoAnteriorCompleto(dados: ReturnCustoResultadoFrotaVO): boolean {
  return [dados.deAnteriorStr, dados.ateAnteriorStr, dados.faturamentoAnteriorStr].every(
    (texto) => typeof texto === 'string' && texto.trim() !== '',
  );
}

/** Esqueleto do bloco de resultado enquanto a primeira consulta não chega. */
function EsqueletoResultado() {
  return (
    <section aria-label={MENSAGEM_CUSTO_SECAO_INDICADORES} aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">{MENSAGEM_CARREGANDO}</span>
      <Esqueleto className="h-7 w-96 max-w-full" />
      {[0, 1, 2, 3, 4].map((indice) => (
        <Esqueleto key={indice} className="h-10 w-full" />
      ))}
    </section>
  );
}
