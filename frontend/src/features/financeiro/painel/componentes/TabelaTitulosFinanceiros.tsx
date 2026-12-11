import { Botao, EstadoVazio, Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import {
  MENSAGEM_FINANCEIRO_ACAO_REGISTRAR_PAGAMENTO,
  MENSAGEM_FINANCEIRO_CARREGANDO,
  MENSAGEM_FINANCEIRO_COLUNA_ACAO,
  MENSAGEM_FINANCEIRO_COLUNA_CLIENTE,
  MENSAGEM_FINANCEIRO_COLUNA_ORIGEM,
  MENSAGEM_FINANCEIRO_COLUNA_STATUS,
  MENSAGEM_FINANCEIRO_COLUNA_TIPO,
  MENSAGEM_FINANCEIRO_COLUNA_VALOR,
  MENSAGEM_FINANCEIRO_COLUNA_VENCIMENTO,
  MENSAGEM_FINANCEIRO_LEGENDA_TABELA,
  MENSAGEM_FINANCEIRO_STATUS_ATRASADO,
  MENSAGEM_FINANCEIRO_STATUS_EM_ABERTO,
  MENSAGEM_FINANCEIRO_STATUS_PAGO,
  MENSAGEM_FINANCEIRO_STATUS_VENCE_HOJE,
  MENSAGEM_FINANCEIRO_TABELA_VAZIA,
  mensagemFinanceiroCpf,
  mensagemFinanceiroPagoEm,
} from '@/lib/mensagens';
import {
  podeMostrarDarBaixa,
  situacaoExibida,
  textoVencimento,
} from '@/features/financeiro/painel/regrasPainelFinanceiro';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { SituacaoTituloFinanceiro, TituloFinanceiro } from '@/types/painelFinanceiro';

export interface TabelaTitulosFinanceirosProps {
  /** Títulos da página atual, já sem caução. A paginação é do servidor. */
  itens: readonly TituloFinanceiro[];
  carregando: boolean;
  /**
   * Abre o diálogo de baixa numa linha. Sem ele (equipe da plataforma, só consulta), a coluna de ação e o botão não
   * aparecem.
   */
  aoDarBaixa?: (titulo: TituloFinanceiro) => void;
  /**
   * Só para a equipe da plataforma: entra a coluna "Locadora" com as opções carregadas (`undefined` enquanto carregam ou
   * com erro). Sem ele, a tabela é a de sempre.
   */
  locadoras?: { opcoes: readonly OpcaoLocadoraConsulta[] | undefined };
}

/** Situação mostrada no selo: atrasado, vence hoje (pendente no dia), pago, ou em aberto (pendente com prazo). */
function SeloSituacao({ titulo }: { titulo: TituloFinanceiro }) {
  const situacao = situacaoExibida(titulo);
  if (situacao === 'ATRASADO') return <Etiqueta rotulo={MENSAGEM_FINANCEIRO_STATUS_ATRASADO} tom="perigo" />;
  if (situacao === 'PAGO') return <Etiqueta rotulo={MENSAGEM_FINANCEIRO_STATUS_PAGO} tom="sucesso" />;
  if (titulo.diasParaVencer === 0) return <Etiqueta rotulo={MENSAGEM_FINANCEIRO_STATUS_VENCE_HOJE} tom="pendente" />;
  return <Etiqueta rotulo={MENSAGEM_FINANCEIRO_STATUS_EM_ABERTO} tom="neutro" />;
}

/** Vencimento: a data e, embaixo, o prazo (em vermelho quando já venceu) ou a data do pagamento. */
function CelulaVencimento({ titulo, situacao }: { titulo: TituloFinanceiro; situacao: SituacaoTituloFinanceiro }) {
  if (situacao === 'PAGO') {
    return (
      <div className="flex flex-col">
        <span className="text-apoio-leitura text-preto">{titulo.dataVencimentoStr}</span>
        <span className="text-corpo-denso text-texto-secundario">
          {titulo.dataPagamentoStr !== null ? mensagemFinanceiroPagoEm(titulo.dataPagamentoStr) : null}
        </span>
      </div>
    );
  }

  const vencido = titulo.diasParaVencer < 0;
  return (
    <div className="flex flex-col">
      <span className="text-apoio-leitura text-preto">{titulo.dataVencimentoStr}</span>
      <span className={`text-corpo-denso ${vencido ? 'font-semibold text-erro-texto' : 'text-texto-secundario'}`}>
        {textoVencimento(titulo.diasParaVencer)}
      </span>
    </div>
  );
}

/** Cliente e CPF mascarado (o CPF só aparece quando o servidor o manda). */
function CelulaCliente({ titulo }: { titulo: TituloFinanceiro }) {
  return (
    <div className="flex flex-col">
      <span className="font-semibold text-apoio-leitura text-preto">{titulo.clienteNome}</span>
      {titulo.clienteCpfMascarado !== null && (
        <span className="text-corpo-denso text-texto-secundario">{mensagemFinanceiroCpf(titulo.clienteCpfMascarado)}</span>
      )}
    </div>
  );
}

/**
 * Tabela de títulos (protótipo BoFinanceiro): origem em negrito, cliente com CPF, tipo, valor bruto em destaque, vencimento,
 * selo de status e, quando o servidor libera, o botão "Registrar pagamento" na própria linha. A coluna "Locadora" entra logo
 * depois de Origem na equipe da plataforma. Usa a tabela da casca (`Tabela`), com os estados de carregando e vazio.
 */
export function TabelaTitulosFinanceiras({ itens, carregando, aoDarBaixa, locadoras }: TabelaTitulosFinanceirosProps) {
  const colunas: ColunaTabela<TituloFinanceiro>[] = [
    {
      chave: 'origem',
      titulo: MENSAGEM_FINANCEIRO_COLUNA_ORIGEM,
      classe: 'whitespace-nowrap',
      renderizar: (titulo) => <span className="font-semibold text-preto">{titulo.origemStr}</span>,
    },
    ...(locadoras !== undefined
      ? [
          colunaLocadora<TituloFinanceiro>(
            (titulo) => ({ idLocadora: titulo.idLocadora, nomeLocadora: titulo.nomeLocadora }),
            locadoras.opcoes,
          ),
        ]
      : []),
    {
      chave: 'cliente',
      titulo: MENSAGEM_FINANCEIRO_COLUNA_CLIENTE,
      // Largura mínima: um nome longo quebra em até duas linhas dentro do contêiner com rolagem (375 px), em vez de quatro.
      classe: 'min-w-[200px]',
      renderizar: (titulo) => <CelulaCliente titulo={titulo} />,
    },
    { chave: 'tipo', titulo: MENSAGEM_FINANCEIRO_COLUNA_TIPO, renderizar: (titulo) => titulo.tipoStr },
    {
      chave: 'valor',
      titulo: MENSAGEM_FINANCEIRO_COLUNA_VALOR,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (titulo) => <span className="text-valor-destaque font-semibold tabular-nums text-preto">{titulo.valorStr}</span>,
    },
    {
      chave: 'vencimento',
      titulo: MENSAGEM_FINANCEIRO_COLUNA_VENCIMENTO,
      classe: 'whitespace-nowrap',
      renderizar: (titulo) => <CelulaVencimento titulo={titulo} situacao={situacaoExibida(titulo)} />,
    },
    { chave: 'status', titulo: MENSAGEM_FINANCEIRO_COLUNA_STATUS, classe: 'whitespace-nowrap', renderizar: (titulo) => <SeloSituacao titulo={titulo} /> },
    ...(aoDarBaixa !== undefined
      ? [
          {
            chave: 'acao',
            titulo: MENSAGEM_FINANCEIRO_COLUNA_ACAO,
            alinhamento: 'direita' as const,
            classe: 'whitespace-nowrap',
            renderizar: (titulo: TituloFinanceiro) =>
              podeMostrarDarBaixa(titulo) ? (
                <Botao variante="contorno" tamanho="pequeno" onClick={() => aoDarBaixa(titulo)}>
                  {MENSAGEM_FINANCEIRO_ACAO_REGISTRAR_PAGAMENTO}
                </Botao>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <>
      {carregando && <output className="sr-only">{MENSAGEM_FINANCEIRO_CARREGANDO}</output>}
      <Tabela<TituloFinanceiro>
        colunas={colunas}
        dados={itens}
        obterChave={(titulo) => titulo.idPagamento}
        legenda={MENSAGEM_FINANCEIRO_LEGENDA_TABELA}
        carregando={carregando}
        vazio={<EstadoVazio titulo={MENSAGEM_FINANCEIRO_TABELA_VAZIA} />}
      />
    </>
  );
}
