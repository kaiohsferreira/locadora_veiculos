import type { ReactNode } from 'react';
import { Botao, Esqueleto, Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { textoAnos } from '@/features/vendas/proposta/textosProposta';
import {
  GESTAO_VENDAS_BOTAO_EFETIVAR,
  GESTAO_VENDAS_COLUNA_ACOES,
  GESTAO_VENDAS_COLUNA_CLIENTE,
  GESTAO_VENDAS_COLUNA_ETAPA,
  GESTAO_VENDAS_COLUNA_PAGAMENTO,
  GESTAO_VENDAS_COLUNA_VALOR,
  GESTAO_VENDAS_COLUNA_VEICULO,
  GESTAO_VENDAS_COLUNA_VENDEDOR,
  GESTAO_VENDAS_LEGENDA_TABELA,
  GESTAO_VENDAS_SEM_VENDEDOR,
  ROTULO_AVANCAR_DOCUMENTACAO,
  ROTULO_ETAPA,
  ROTULO_FORMA_PAGAMENTO,
  textoEntrada,
  textoParcelas,
} from '@/lib/mensagensGestaoVendas';
import type { Negociacao, StatusDocumentacaoVenda } from '@/types/gestaoVendas';
import { proximaDocumentacao, TOM_ETAPA } from './regrasGestaoVendas';

export interface TabelaNegociacoesProps {
  itens: readonly Negociacao[];
  carregando: boolean;
  vazio: ReactNode;
  /** Id da venda cuja documentação está sendo avançada (desliga o botão dela). */
  avancandoVenda: number | null;
  aoEfetivar: (negociacao: Negociacao) => void;
  aoAvancarDocumentacao: (idVenda: number, proximo: Exclude<StatusDocumentacaoVenda, 'PENDENTE'>) => void;
}

function Veiculo({ negociacao }: { negociacao: Negociacao }) {
  const detalhes = [textoAnos(negociacao.anoFabricacao, negociacao.anoModelo), negociacao.cor].filter(Boolean).join(' • ');
  return (
    <span className="flex flex-col">
      <span className="font-semibold text-texto">
        {negociacao.marca} {negociacao.modelo}
      </span>
      <span className="flex items-center gap-2 text-legenda text-texto-suave">
        <span className="rounded bg-navy px-1.5 py-0.5 text-micro font-bold tracking-wider text-branco">{negociacao.placaVeiculo}</span>
        {detalhes}
      </span>
    </span>
  );
}

function Cliente({ negociacao }: { negociacao: Negociacao }) {
  return (
    <span className="flex flex-col">
      <span className="font-medium text-texto">{negociacao.nomeCliente}</span>
      <span className="text-legenda text-texto-suave tabular-nums">CPF: {negociacao.cpfClienteMascarado}</span>
    </span>
  );
}

function Valor({ negociacao }: { negociacao: Negociacao }) {
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap font-semibold text-texto tabular-nums">{negociacao.valorVendaStr}</span>
      {negociacao.valorEntrada > 0 && <span className="text-legenda text-texto-suave">{textoEntrada(negociacao.valorEntradaStr)}</span>}
    </span>
  );
}

/** Pagamento: a forma da venda; antes dela, as parcelas da proposta. */
function Pagamento({ negociacao }: { negociacao: Negociacao }) {
  const texto = negociacao.formaPagamento
    ? ROTULO_FORMA_PAGAMENTO[negociacao.formaPagamento]
    : textoParcelas(negociacao.numeroParcelas, negociacao.valorParcelaStr);
  return <span className="inline-flex rounded-lg bg-steel-fundo px-2 py-1 text-legenda font-medium text-navy">{texto}</span>;
}

function Acao({ negociacao, avancandoVenda, aoEfetivar, aoAvancarDocumentacao }: Omit<TabelaNegociacoesProps, 'itens' | 'carregando' | 'vazio'> & { negociacao: Negociacao }) {
  if (negociacao.idVenda === null) {
    return (
      <Botao tamanho="pequeno" icone="sell" onClick={() => aoEfetivar(negociacao)} aria-label={`${GESTAO_VENDAS_BOTAO_EFETIVAR}: ${negociacao.marca} ${negociacao.modelo}, ${negociacao.nomeCliente}`}>
        {GESTAO_VENDAS_BOTAO_EFETIVAR}
      </Botao>
    );
  }
  const proximo = negociacao.statusDocumentacao ? proximaDocumentacao(negociacao.statusDocumentacao) : null;
  if (proximo === null) return null;
  const idVenda = negociacao.idVenda;
  return (
    <Botao
      tamanho="pequeno"
      variante="contorno"
      icone="arrow_forward"
      carregando={avancandoVenda === idVenda}
      disabled={avancandoVenda !== null}
      onClick={() => aoAvancarDocumentacao(idVenda, proximo)}
    >
      {ROTULO_AVANCAR_DOCUMENTACAO[proximo]}
    </Botao>
  );
}

/**
 * Negociações da página (desenho 17): tabela no computador e cartões no celular, com as mesmas informações. A etapa sempre
 * tem texto. Fora do desenho por não existirem no sistema: foto, convênio do vendedor, banco do financiamento e o ícone de
 * mensagem ao cliente.
 */
export function TabelaNegociacoes(props: TabelaNegociacoesProps) {
  const { itens, carregando, vazio } = props;
  const colunas: readonly ColunaTabela<Negociacao>[] = [
    { chave: 'veiculo', titulo: GESTAO_VENDAS_COLUNA_VEICULO, renderizar: (n) => <Veiculo negociacao={n} /> },
    { chave: 'cliente', titulo: GESTAO_VENDAS_COLUNA_CLIENTE, renderizar: (n) => <Cliente negociacao={n} /> },
    {
      chave: 'vendedor',
      titulo: GESTAO_VENDAS_COLUNA_VENDEDOR,
      renderizar: (n) => n.nomeVendedor ?? <span className="text-texto-suave">{GESTAO_VENDAS_SEM_VENDEDOR}</span>,
    },
    { chave: 'valor', titulo: GESTAO_VENDAS_COLUNA_VALOR, renderizar: (n) => <Valor negociacao={n} /> },
    { chave: 'pagamento', titulo: GESTAO_VENDAS_COLUNA_PAGAMENTO, renderizar: (n) => <Pagamento negociacao={n} /> },
    {
      chave: 'etapa',
      titulo: GESTAO_VENDAS_COLUNA_ETAPA,
      renderizar: (n) => <Etiqueta rotulo={ROTULO_ETAPA[n.etapa]} tom={TOM_ETAPA[n.etapa]} />,
    },
    {
      chave: 'acoes',
      titulo: GESTAO_VENDAS_COLUNA_ACOES,
      ocultarTitulo: true,
      alinhamento: 'direita',
      classe: 'relative',
      renderizar: (n) => <Acao negociacao={n} {...props} />,
    },
  ];

  return (
    <>
      <div className="hidden md:block">
        <Tabela<Negociacao>
          colunas={colunas}
          dados={itens}
          obterChave={(n) => n.idPropostaCompra}
          legenda={GESTAO_VENDAS_LEGENDA_TABELA}
          carregando={carregando}
          vazio={vazio}
        />
      </div>
      <div className="md:hidden">
        {carregando ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <Esqueleto className="h-32 w-full" />
            <Esqueleto className="h-32 w-full" />
          </div>
        ) : itens.length === 0 ? (
          vazio
        ) : (
          <ul className="divide-y divide-borda" aria-label={GESTAO_VENDAS_LEGENDA_TABELA}>
            {itens.map((n) => (
              <li key={n.idPropostaCompra} className="flex flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <Veiculo negociacao={n} />
                  <Etiqueta rotulo={ROTULO_ETAPA[n.etapa]} tom={TOM_ETAPA[n.etapa]} />
                </div>
                <Cliente negociacao={n} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Valor negociacao={n} />
                  <Pagamento negociacao={n} />
                </div>
                <div className="flex justify-end">
                  <Acao negociacao={n} {...props} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
