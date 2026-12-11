import { EstadoErro, EstadoVazio, Esqueleto, Etiqueta, Paginacao } from '@/components/ui';
import {
  ID_PAINEL_PAGAMENTOS,
  podePagarNaLinha,
  rotuloOrigem,
  subtextoVencimento,
} from '@/features/financeiro/cliente/regrasPagamentosCliente';
import { VALOR_AUSENTE } from '@/lib/formatters';
import {
  MENSAGEM_PAGAMENTOS_CABECALHO_ACOES,
  MENSAGEM_PAGAMENTOS_CABECALHO_DESCRICAO,
  MENSAGEM_PAGAMENTOS_CABECALHO_LOCACAO,
  MENSAGEM_PAGAMENTOS_CABECALHO_STATUS,
  MENSAGEM_PAGAMENTOS_CABECALHO_VALOR,
  MENSAGEM_PAGAMENTOS_CABECALHO_VENCIMENTO,
  MENSAGEM_PAGAMENTOS_COMPENSADO,
  MENSAGEM_PAGAMENTOS_LEGENDA_TABELA,
  MENSAGEM_PAGAMENTOS_PAGAR_AGORA,
  MENSAGEM_PAGAMENTOS_RODAPE_ITENS,
  MENSAGEM_PAGAMENTOS_VAZIO_FILTRO_TITULO,
  MENSAGEM_PAGAMENTOS_VAZIO_TITULO,
  mensagemCobrancaNumero,
} from '@/lib/mensagens';
import { obterMensagemErro } from '@/lib/erros';
import { ROTULO_TIPO_PAGAMENTO } from '@/types/enums';
import type { ErroApi } from '@/types/api';
import type { MeuPagamento } from '@/types/pagamentos';
import { BotaoPagar } from './BotaoPagar';

export interface TabelaPagamentosClienteProps {
  itens: readonly MeuPagamento[];
  carregando: boolean;
  erro: ErroApi | Error | null;
  total: number;
  pagina: number;
  tamanhoPagina: number;
  /** Consulta em andamento (bloqueia a paginação e mostra "tentando"). */
  atualizando: boolean;
  /** Há aba ou período fora do padrão (decide o texto do vazio). */
  comFiltro: boolean;
  /** Id da aba ativa (o painel é rotulado por ela, como no tablist da barra de filtros). */
  idAbaAtiva: string;
  aoMudarPagina: (pagina: number) => void;
  aoTentarNovamente: () => void;
  /** "Pagar agora": abre a gaveta de PIX da cobrança da linha. O botão é o gatilho do foco. */
  aoPagarCobranca: (pagamento: MeuPagamento, gatilho: HTMLElement) => void;
}

interface ColunaPagamentos {
  chave: string;
  titulo: string;
  alinhamento: 'esquerda' | 'direita';
}

const COLUNAS: readonly ColunaPagamentos[] = [
  { chave: 'descricao', titulo: MENSAGEM_PAGAMENTOS_CABECALHO_DESCRICAO, alinhamento: 'esquerda' },
  { chave: 'locacao', titulo: MENSAGEM_PAGAMENTOS_CABECALHO_LOCACAO, alinhamento: 'esquerda' },
  { chave: 'vencimento', titulo: MENSAGEM_PAGAMENTOS_CABECALHO_VENCIMENTO, alinhamento: 'esquerda' },
  { chave: 'valor', titulo: MENSAGEM_PAGAMENTOS_CABECALHO_VALOR, alinhamento: 'direita' },
  { chave: 'status', titulo: MENSAGEM_PAGAMENTOS_CABECALHO_STATUS, alinhamento: 'esquerda' },
  { chave: 'acoes', titulo: MENSAGEM_PAGAMENTOS_CABECALHO_ACOES, alinhamento: 'direita' },
];

const CLASSE_ALINHAMENTO: Readonly<Record<ColunaPagamentos['alinhamento'], string>> = {
  esquerda: 'text-left',
  direita: 'text-right',
};

const LINHAS_ESQUELETO = 5;

/**
 * Tabela do protótipo (seis colunas, cabeçalho com linha preta, linhas finas), com carregando, vazio, erro e paginação.
 * Sem cartão em volta; em tela estreita a tabela rola dentro do próprio contêiner.
 */
export function TabelaPagamentosCliente({
  itens,
  carregando,
  erro,
  total,
  pagina,
  tamanhoPagina,
  atualizando,
  comFiltro,
  idAbaAtiva,
  aoMudarPagina,
  aoTentarNovamente,
  aoPagarCobranca,
}: TabelaPagamentosClienteProps) {
  if (erro && itens.length === 0 && !carregando) {
    return (
      <section
        id={ID_PAINEL_PAGAMENTOS}
        role="tabpanel"
        aria-labelledby={idAbaAtiva}
        className="overflow-hidden rounded-painel border border-linha"
      >
        <EstadoErro mensagem={obterMensagemErro(erro)} aoTentarNovamente={aoTentarNovamente} tentando={atualizando} />
      </section>
    );
  }

  const vazio = !carregando && total === 0;

  return (
    <section
      id={ID_PAINEL_PAGAMENTOS}
      role="tabpanel"
      aria-labelledby={idAbaAtiva}
      aria-busy={carregando || atualizando}
      className="flex flex-col gap-4"
    >
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-corpo-denso text-preto">
          <caption className="sr-only">{MENSAGEM_PAGAMENTOS_LEGENDA_TABELA}</caption>
          <thead>
            <tr>
              {COLUNAS.map((coluna) => (
                <th
                  key={coluna.chave}
                  scope="col"
                  className={`whitespace-nowrap border-b border-preto px-3 pb-3 pt-0 font-semibold text-texto-secundario ${CLASSE_ALINHAMENTO[coluna.alinhamento]}`}
                >
                  {coluna.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {carregando &&
              Array.from({ length: LINHAS_ESQUELETO }, (_, indiceLinha) => (
                <tr key={`esqueleto-${indiceLinha}`} className="border-b border-linha-clara last:border-b-0">
                  {COLUNAS.map((coluna) => (
                    <td key={coluna.chave} className="px-3 py-4">
                      <Esqueleto className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))}
            {!carregando &&
              itens.map((item) => (
                <LinhaPagamento key={item.idPagamento} pagamento={item} aoPagar={(gatilho) => aoPagarCobranca(item, gatilho)} />
              ))}
          </tbody>
        </table>
      </div>

      {vazio && (
        <EstadoVazio titulo={comFiltro ? MENSAGEM_PAGAMENTOS_VAZIO_FILTRO_TITULO : MENSAGEM_PAGAMENTOS_VAZIO_TITULO} />
      )}

      {!carregando && total > 0 && (
        <Paginacao
          pagina={pagina}
          tamanhoPagina={tamanhoPagina}
          total={total}
          aoMudarPagina={aoMudarPagina}
          desabilitada={atualizando}
          rotuloItens={MENSAGEM_PAGAMENTOS_RODAPE_ITENS}
        />
      )}
    </section>
  );
}

interface LinhaPagamentoProps {
  pagamento: MeuPagamento;
  aoPagar: (gatilho: HTMLElement) => void;
}

/**
 * Uma cobrança: descrição (número e tipo), locação com o veículo, vencimento com o subtexto, valor, situação (selo com
 * texto) e a ação da linha: "Pagar agora" quando elegível; cobrança paga mostra "Compensado".
 */
function LinhaPagamento({ pagamento, aoPagar }: LinhaPagamentoProps) {
  const origem = rotuloOrigem(pagamento);
  const subtexto = subtextoVencimento(pagamento);
  /** Caução não é dívida: o subtexto usa a cor neutra, qualquer que seja a situação. */
  const classeSubtexto =
    pagamento.tipo === 'CAUCAO'
      ? 'text-texto-secundario'
      : pagamento.situacao === 'PENDENTE'
        ? 'font-semibold text-situacao-pendente-texto'
        : pagamento.situacao === 'ATRASADO'
          ? 'font-semibold text-erro-texto'
          : 'text-texto-secundario';

  return (
    <tr className="border-b border-linha-clara transition-colors last:border-b-0 hover:bg-cinza-claro motion-reduce:transition-none">
      <th scope="row" className="px-3 py-4 text-left align-middle font-normal">
        <p className="font-semibold text-preto">{mensagemCobrancaNumero(pagamento.idPagamento)}</p>
        <p className="text-corpo-denso text-texto-secundario">{ROTULO_TIPO_PAGAMENTO[pagamento.tipo]}</p>
      </th>

      <td className="px-3 py-4 align-middle">
        <p className="text-preto">{origem ?? VALOR_AUSENTE}</p>
        {pagamento.veiculoDescricao && (
          <p className="text-corpo-denso text-texto-secundario">{pagamento.veiculoDescricao}</p>
        )}
      </td>

      <td className="px-3 py-4 align-middle">
        <p className="text-preto">{pagamento.dataVencimentoStr}</p>
        {subtexto && <p className={`text-corpo-denso ${classeSubtexto}`}>{subtexto}</p>}
      </td>

      <td className="whitespace-nowrap px-3 py-4 text-right align-middle font-semibold text-preto">{pagamento.valorStr}</td>

      <td className="px-3 py-4 align-middle">
        <Etiqueta status={pagamento.situacao} />
      </td>

      <td className="whitespace-nowrap px-3 py-4 text-right align-middle">
        {podePagarNaLinha(pagamento) ? (
          <BotaoPagar variante="linha" rotulo={MENSAGEM_PAGAMENTOS_PAGAR_AGORA} aoPagar={aoPagar} />
        ) : pagamento.situacao === 'PAGO' ? (
          <span className="text-corpo-denso text-texto-secundario">{MENSAGEM_PAGAMENTOS_COMPENSADO}</span>
        ) : null}
      </td>
    </tr>
  );
}
