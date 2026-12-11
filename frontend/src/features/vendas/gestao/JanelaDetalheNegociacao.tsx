import type { ReactNode } from 'react';
import { Modal } from '@/components/ui';
import { CelulaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/CelulaLocadoraConsulta';
import type { ConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { montarLocadoraDaLinha } from '@/features/consulta-plataforma/montarLocadoraDaLinha';
import { textoAnos } from '@/features/vendas/proposta/textosProposta';
import { VALOR_AUSENTE, formatarDataHora, formatarPlaca } from '@/lib/formatters';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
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
import { locadoraDaNegociacao } from './regrasGestaoVendas';

export interface JanelaDetalheNegociacaoProps {
  /** Linha aberta na janela; nula quando a janela está fechada. */
  negociacao: Negociacao | null;
  aoFechar: () => void;
  /** Filtro "Locadora" da equipe da plataforma: com `ativo`, a janela mostra a locadora da venda (campo a mais). */
  consultaLocadora?: ConsultaPlataforma;
}

interface CampoDetalhe {
  rotulo: string;
  valor: string;
  /** Conteúdo próprio do campo (ex.: a célula da locadora, com cidade e marca de desativada). Sem ele, mostra `valor`. */
  conteudo?: ReactNode;
}

/**
 * Os campos da janela, na ordem do pedido, só com o que a linha já tem (não chama a API). Campo nulo (proposta que ainda não
 * virou venda) mostra o valor ausente do projeto. A data da venda vem do servidor já formatada (não há o instante dela na
 * linha). Com `locadora` (só na equipe da plataforma), a locadora entra logo depois do veículo, como na coluna da tabela.
 */
function camposDetalhe(n: Negociacao, locadora: ReturnType<typeof montarLocadoraDaLinha>): CampoDetalhe[] {
  const campos: CampoDetalhe[] = [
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
  if (locadora !== null) {
    campos.splice(1, 0, {
      rotulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA,
      valor: locadora.nomeFantasia,
      conteudo: <CelulaLocadoraConsulta {...locadora} />,
    });
  }
  return campos;
}

/** Janela só de leitura da negociação (N2, "Ver detalhes da negociação"): os dados que a linha já tem, sem chamar a API. */
export function JanelaDetalheNegociacao({ negociacao, aoFechar, consultaLocadora }: JanelaDetalheNegociacaoProps) {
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
          {camposDetalhe(
            negociacao,
            consultaLocadora?.ativo
              ? montarLocadoraDaLinha(locadoraDaNegociacao(negociacao), consultaLocadora.opcoes.data?.itens)
              : null,
          ).map((campo) => (
            <div key={campo.rotulo} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-corpo-denso text-texto-secundario">{campo.rotulo}</dt>
              <dd className="break-words text-corpo-denso font-medium text-preto tabular-nums">{campo.conteudo ?? campo.valor}</dd>
            </div>
          ))}
        </dl>
      )}
    </Modal>
  );
}
