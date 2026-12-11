import {
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS,
  MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS,
  MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS,
  MENSAGEM_COMPRAS_VISAO_VENDAS_FEITAS,
  MENSAGEM_COMPRAS_VISAO_VER_LOCACOES,
  MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS,
  MENSAGEM_COMPRAS_VISAO_VER_RESERVAS,
  MENSAGEM_COMPRAS_VISAO_VER_VENDAS,
  ROTULO_COMPRAS_ESTAGIO_VENDA,
  ROTULO_COMPRAS_SITUACAO_PROPOSTA,
} from '@/lib/mensagens';
import { ROTULO_STATUS_LOCACAO, ROTULO_STATUS_RESERVA } from '@/types/enums';
import type { PeriodoCompras, VisaoPeriodo } from '@/types/plataformaCompras';
import { CartaoPeriodo } from './CartaoQuantidade';
import { destinoLocacoes, destinoPropostas, destinoReservas, destinoVendas } from './visaoGeralParametros';

export interface SecaoNoPeriodoProps {
  visao: VisaoPeriodo;
  /** Período que o servidor aplicou: cada link leva estas datas. */
  periodo: PeriodoCompras;
}

/**
 * Números do período (protótipo PlVisao.html, `.dg2`, dentro do cartão preto). Cada número é igual ao total da lista com as
 * mesmas datas; cada linha abre a lista com a situação (ou o estágio) e as datas. A página põe esta grade dentro do cartão
 * preto, com o título e o formulário de período (o `aria-busy` fica no cartão).
 */
export function SecaoNoPeriodo({ visao, periodo }: SecaoNoPeriodoProps) {
  return (
    <div className="grid grid-cols-2 gap-x-7">
      <CartaoPeriodo
        titulo={MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS}
        quantidade={visao.reservasTotal}
        destino={{ para: destinoReservas(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_RESERVAS }}
        linhas={visao.reservas.map((contagem) => ({
          rotulo: ROTULO_STATUS_RESERVA[contagem.situacao],
          quantidade: contagem.quantidade,
          para: destinoReservas(contagem.situacao, periodo),
        }))}
      />
      <CartaoPeriodo
        titulo={MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS}
        quantidade={visao.locacoes.total}
        destino={{ para: destinoLocacoes(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_LOCACOES }}
        linhas={[
          {
            rotulo: MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO,
            quantidade: visao.locacoes.emAndamento,
            para: destinoLocacoes('EM_ANDAMENTO', periodo),
          },
          {
            rotulo: MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
            quantidade: visao.locacoes.dasQuaisAtrasadas,
            para: destinoLocacoes('ATRASADA', periodo),
          },
          {
            rotulo: ROTULO_STATUS_LOCACAO.FINALIZADA,
            quantidade: visao.locacoes.finalizadas,
            para: destinoLocacoes('FINALIZADA', periodo),
          },
          {
            rotulo: ROTULO_STATUS_LOCACAO.CANCELADA,
            quantidade: visao.locacoes.canceladas,
            para: destinoLocacoes('CANCELADA', periodo),
          },
        ]}
      />
      <CartaoPeriodo
        titulo={MENSAGEM_COMPRAS_VISAO_VENDAS_FEITAS}
        quantidade={visao.vendasTotal}
        destino={{ para: destinoVendas(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_VENDAS }}
        linhas={visao.vendas.map((contagem) => ({
          rotulo: ROTULO_COMPRAS_ESTAGIO_VENDA[contagem.situacao],
          quantidade: contagem.quantidade,
          para: destinoVendas(contagem.situacao, periodo),
        }))}
      />
      <CartaoPeriodo
        titulo={MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS}
        quantidade={visao.propostasTotal}
        destino={{ para: destinoPropostas(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS }}
        linhas={visao.propostas.map((contagem) => ({
          rotulo: ROTULO_COMPRAS_SITUACAO_PROPOSTA[contagem.situacao],
          quantidade: contagem.quantidade,
          para: destinoPropostas(contagem.situacao, periodo),
        }))}
      />
    </div>
  );
}
