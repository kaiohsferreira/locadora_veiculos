import { Modal } from '@/components/ui';
import { textoAnos } from '@/features/vendas/proposta/textosProposta';
import { VALOR_AUSENTE, formatarDataHora, formatarPlaca } from '@/lib/formatters';
import {
  GESTAO_VENDAS_COLUNA_VENDEDOR,
  GESTAO_VENDAS_SEM_VENDEDOR,
  GESTAO_VENDAS_DETALHE_ANO,
  GESTAO_VENDAS_DETALHE_COR,
  GESTAO_VENDAS_DETALHE_CPF,
  GESTAO_VENDAS_DETALHE_DATA_PROPOSTA,
  GESTAO_VENDAS_DETALHE_DATA_VENDA,
  GESTAO_VENDAS_DETALHE_ETAPA,
  GESTAO_VENDAS_DETALHE_DESCRICAO,
  GESTAO_VENDAS_DETALHE_ENTRADA,
  GESTAO_VENDAS_DETALHE_NOTA,
  GESTAO_VENDAS_DETALHE_PARCELAS,
  GESTAO_VENDAS_DETALHE_PLACA,
  GESTAO_VENDAS_DETALHE_TITULO,
  GESTAO_VENDAS_JANELA_ROTULO_CLIENTE,
  GESTAO_VENDAS_JANELA_ROTULO_VALOR,
  GESTAO_VENDAS_JANELA_ROTULO_VEICULO,
  GESTAO_VENDAS_ROTULO_FORMA,
  ROTULO_ETAPA,
  ROTULO_FORMA_PAGAMENTO,
  textoParcelas,
} from '@/lib/mensagensGestaoVendas';
import type { Negociacao } from '@/types/gestaoVendas';

export interface JanelaDetalheNegociacaoProps {
  /** Linha aberta na janela; nula quando a janela está fechada. */
  negociacao: Negociacao | null;
  aoFechar: () => void;
}

interface CampoDetalhe {
  rotulo: string;
  valor: string;
}

/**
 * Os campos da janela, na ordem do pedido, só com o que a linha já tem (não chama a API). Campo nulo (proposta que ainda não
 * virou venda) mostra o valor ausente do projeto. A data da venda vem do servidor já formatada (não há o instante dela na
 * linha).
 */
function camposDetalhe(n: Negociacao): CampoDetalhe[] {
  return [
    { rotulo: GESTAO_VENDAS_JANELA_ROTULO_VEICULO, valor: `${n.marca} ${n.modelo}` },
    { rotulo: GESTAO_VENDAS_DETALHE_PLACA, valor: formatarPlaca(n.placaVeiculo) },
    { rotulo: GESTAO_VENDAS_DETALHE_ANO, valor: textoAnos(n.anoFabricacao, n.anoModelo) },
    { rotulo: GESTAO_VENDAS_DETALHE_COR, valor: n.cor ?? VALOR_AUSENTE },
    { rotulo: GESTAO_VENDAS_JANELA_ROTULO_CLIENTE, valor: n.nomeCliente },
    { rotulo: GESTAO_VENDAS_DETALHE_CPF, valor: n.cpfClienteMascarado },
    { rotulo: GESTAO_VENDAS_JANELA_ROTULO_VALOR, valor: n.valorVendaStr },
    { rotulo: GESTAO_VENDAS_DETALHE_ENTRADA, valor: n.valorEntradaStr },
    { rotulo: GESTAO_VENDAS_DETALHE_PARCELAS, valor: textoParcelas(n.numeroParcelas, n.valorParcelaStr) },
    {
      rotulo: GESTAO_VENDAS_ROTULO_FORMA,
      valor: n.formaPagamento ? ROTULO_FORMA_PAGAMENTO[n.formaPagamento] : VALOR_AUSENTE,
    },
    { rotulo: GESTAO_VENDAS_DETALHE_NOTA, valor: n.numeroNotaFiscal ?? VALOR_AUSENTE },
    // Sem vendedor (proposta ainda não efetivada), o mesmo texto da tabela (AJ9).
    { rotulo: GESTAO_VENDAS_COLUNA_VENDEDOR, valor: n.nomeVendedor ?? GESTAO_VENDAS_SEM_VENDEDOR },
    { rotulo: GESTAO_VENDAS_DETALHE_DATA_PROPOSTA, valor: formatarDataHora(n.dataProposta) },
    { rotulo: GESTAO_VENDAS_DETALHE_DATA_VENDA, valor: n.dataVendaStr ?? VALOR_AUSENTE },
    { rotulo: GESTAO_VENDAS_DETALHE_ETAPA, valor: ROTULO_ETAPA[n.etapa] },
  ];
}

/** Janela só de leitura da negociação (N2, "Ver detalhes da negociação"): os dados que a linha já tem, sem chamar a API. */
export function JanelaDetalheNegociacao({ negociacao, aoFechar }: JanelaDetalheNegociacaoProps) {
  return (
    <Modal
      aberto={negociacao !== null}
      aoFechar={aoFechar}
      titulo={GESTAO_VENDAS_DETALHE_TITULO}
      descricao={GESTAO_VENDAS_DETALHE_DESCRICAO}
      tamanho="medio"
    >
      {negociacao && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {camposDetalhe(negociacao).map((campo) => (
            <div key={campo.rotulo} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-legenda text-texto-apoio">{campo.rotulo}</dt>
              <dd className="break-words text-corpo-denso font-medium text-texto-desenho tabular-nums">{campo.valor}</dd>
            </div>
          ))}
        </dl>
      )}
    </Modal>
  );
}
