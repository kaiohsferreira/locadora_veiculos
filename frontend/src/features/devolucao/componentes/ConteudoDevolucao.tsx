import { generatePath } from 'react-router-dom';
import { BotaoLink, Cartao, EstadoErro } from '@/components/ui';
import { oitavosDoNivel } from '@/components/ui/calculoCombustivel';
import { formatarMoeda } from '@/lib/formatters';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { CAMINHOS } from '@/routes/caminhos';
import type { CalculoCobrancasExtras } from '@/types/cobrancasExtras';
import type { ContextoDevolucao } from '@/types/devolucao';
import { useEncerrarLocacao } from '../hooks/useDevolucao';
import { useSimulacaoEncerramento } from '../hooks/useSimulacaoEncerramento';
import {
  desfechoCaucaoPrevisto,
  faseDevolucao,
  podeEncerrarLocacao,
  textoFranquia,
  valorCaucaoPrevista,
  type DesfechoCaucaoPrevisto,
} from '../regras/regrasDevolucao';
import { BlocoMultasLocacao } from './BlocoMultasLocacao';
import { CartaoCobrancasExtras } from './CartaoCobrancasExtras';
import { EstadoFinalizada } from './EstadoFinalizada';
import { FormularioSaida } from './FormularioSaida';
import { TabelaComparacaoDevolucao, type DivergenciaCombustivel } from './TabelaComparacaoDevolucao';

export interface ConteudoDevolucaoProps {
  contexto: ContextoDevolucao;
  /** Atualização do contexto em curso (desabilita o envio e marca a região como ocupada). */
  atualizando: boolean;
}

/**
 * Falta de combustível na devolução (N1: oitavo mais próximo). Mostra também quando a falta é menor que um oitavo, se o
 * servidor cobrou a reposição: a linha de cobrança do cartão não pode aparecer sem a divergência que a explica.
 */
function divergenciaDe(calculo: CalculoCobrancasExtras): DivergenciaCombustivel | null {
  const oitavos = oitavosDoNivel(calculo.combustivel.fracaoFaltante);
  if (oitavos === 0 && calculo.combustivel.valor <= 0) return null;
  return { oitavos, reposicaoStr: formatarMoeda(calculo.combustivel.valor) };
}

/**
 * Corpo da tela de devolução conforme o estado da locação (anexo, tela 06, estados A a D). À esquerda, a tabela de
 * comparação e as multas; à direita, o cartão de cobranças extras (ou o estado final). As colunas e o cartão são só
 * exibição: o total e a caução vêm do servidor, e o encerramento passa pela caixa de confirmação.
 */
export function ConteudoDevolucao({ contexto, atualizando }: ConteudoDevolucaoProps) {
  const { locacao, entrada, comparacao } = contexto;
  const fase = faseDevolucao(contexto);
  // Equipe da plataforma (só consulta) não encerra: sem apuração e sem simulação (POST) ao abrir a tela.
  const { cargo, somenteConsulta } = usePermissoes();
  const podeEncerrar = podeEncerrarLocacao(cargo) && !somenteConsulta;
  const encerramento = useEncerrarLocacao(locacao.idLocacao);
  const simulacao = useSimulacaoEncerramento(locacao.idLocacao, comparacao?.saida.idVistoria ?? null, fase === 'ABERTA' && podeEncerrar);
  const memoria = simulacao.data ?? null;
  const franquia = memoria ? textoFranquia(memoria.configuracao.franquiaKm, memoria.configuracao.baseFranquia === 'TOTAL') : null;
  // Sem total do servidor (sem política ou sem saída), a caução não tem desfecho para mostrar. Caução baixada (CANCELADO) vira sem caução.
  const desfecho: DesfechoCaucaoPrevisto | null = contexto.totalExtras === null
    ? null
    : desfechoCaucaoPrevisto(valorCaucaoPrevista(locacao.valorCaucao, contexto.caucao.situacao), contexto.totalExtras);
  const saida = comparacao?.saida ?? null;

  // Um só bloco de multas por tela, sempre no fim da coluna principal.
  const blocoMultas = <BlocoMultasLocacao contexto={contexto} atualizando={atualizando} />;

  const desenhaTabela = Boolean(entrada && (fase === 'ABERTA' || fase === 'FINALIZADA') && saida && comparacao);
  const principal = (
    <>
      {/* Equipe da plataforma: o cartão some inteiro, porque o texto dele é de ação (o adendo manda omitir o cartão). */}
      {fase === 'SEM_ENTRADA' && !somenteConsulta && (
        <Cartao titulo={M.entradaNecessariaTitulo}>
          <p className="mb-4 text-corpo-denso text-texto-secundario">{M.semEntrada}</p>
          <BotaoLink to={generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(locacao.idLocacao) })}>{M.irParaVistoriaEntrada}</BotaoLink>
        </Cartao>
      )}
      {fase === 'CANCELADA' && <EstadoErro mensagem={M.cancelada} />}
      {fase === 'SEM_SAIDA' && entrada && (
        <>
          <TabelaComparacaoDevolucao
            entrada={entrada}
            saida={null}
            avariasEntrada={contexto.avariasEntrada}
            novas={[]}
            indeterminadas={[]}
            comparacaoRealizada={false}
            franquia={null}
            memoria={null}
            divergencia={null}
          />
          {!somenteConsulta && <p className="rounded-bloco bg-cinza-medio p-4 text-corpo-denso text-texto-apoio-escuro">{M.avisoSemSaida}</p>}
          {!somenteConsulta && <FormularioSaida key={locacao.idLocacao} contexto={contexto} atualizando={atualizando} />}
        </>
      )}
      {desenhaTabela && entrada && (
        <TabelaComparacaoDevolucao
          entrada={entrada}
          saida={saida}
          avariasEntrada={contexto.avariasEntrada}
          novas={comparacao?.avariasNovas ?? []}
          indeterminadas={comparacao?.avariasIndeterminadas ?? []}
          comparacaoRealizada={comparacao?.comparacaoRealizada ?? false}
          franquia={franquia}
          memoria={memoria}
          divergencia={memoria ? divergenciaDe(memoria) : null}
        />
      )}
      {blocoMultas}
    </>
  );

  // Lateral: as cobranças extras e o estado final da locação, quando a tabela de comparação é desenhada.
  const lateral = desenhaTabela ? (
    <>
      {fase === 'ABERTA' && podeEncerrar && (
        <CartaoCobrancasExtras contexto={contexto} simulacao={simulacao} encerramento={encerramento} desfecho={desfecho} />
      )}
      {fase === 'ABERTA' && !podeEncerrar && !somenteConsulta && (
        <p className="rounded-painel border border-linha bg-branco p-6 text-corpo-denso text-texto-apoio-escuro">{M.semPermissaoEncerrar}</p>
      )}
      {fase === 'FINALIZADA' && <EstadoFinalizada contexto={contexto} resultado={encerramento.data ?? null} />}
    </>
  ) : null;

  return (
    <div aria-busy={atualizando} className="flex flex-wrap items-start gap-x-10 gap-y-8">
      <div className="flex min-w-0 flex-[999_1_540px] flex-col gap-8">{principal}</div>
      {lateral !== null && (
        <aside className="flex min-w-0 flex-[1_1_340px] max-w-[480px] flex-col gap-4">
          {lateral}
        </aside>
      )}
    </div>
  );
}
