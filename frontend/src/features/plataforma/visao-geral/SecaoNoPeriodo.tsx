import {
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS,
  MENSAGEM_COMPRAS_VISAO_NO_PERIODO,
  MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS,
  MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS,
  MENSAGEM_COMPRAS_VISAO_TOTAL,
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
import { CartaoQuantidade } from './CartaoQuantidade';
import { destinoLocacoes, destinoPropostas, destinoReservas, destinoVendas } from './visaoGeralParametros';

export interface SecaoNoPeriodoProps {
  visao: VisaoPeriodo;
  /** Período que o servidor aplicou: cada link leva estas datas. */
  periodo: PeriodoCompras;
  /** Nova busca em curso: os números mostrados são do período anterior até a resposta chegar. */
  buscando?: boolean;
}

/**
 * Seção "No período": cada número é igual ao total da lista com as mesmas datas e a mesma situação. O total de cada cartão
 * abre a lista só com as datas; cada linha abre a lista com a situação (ou o estágio) e as datas.
 */
export function SecaoNoPeriodo({ visao, periodo, buscando = false }: SecaoNoPeriodoProps) {
  return (
    <section aria-labelledby="visao-no-periodo" aria-busy={buscando || undefined} className="flex flex-col gap-3">
      <h2 id="visao-no-periodo" className="text-subtitulo text-navy">
        {MENSAGEM_COMPRAS_VISAO_NO_PERIODO}
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS}
          quantidade={visao.reservasTotal}
          legendaNumero={MENSAGEM_COMPRAS_VISAO_TOTAL}
          destino={{ para: destinoReservas(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_RESERVAS }}
          linhas={visao.reservas.map((contagem) => ({
            rotulo: ROTULO_STATUS_RESERVA[contagem.situacao],
            quantidade: contagem.quantidade,
            para: destinoReservas(contagem.situacao, periodo),
          }))}
        />
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS}
          quantidade={visao.locacoes.total}
          legendaNumero={MENSAGEM_COMPRAS_VISAO_TOTAL}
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
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_VENDAS_FEITAS}
          quantidade={visao.vendasTotal}
          legendaNumero={MENSAGEM_COMPRAS_VISAO_TOTAL}
          destino={{ para: destinoVendas(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_VENDAS }}
          linhas={visao.vendas.map((contagem) => ({
            rotulo: ROTULO_COMPRAS_ESTAGIO_VENDA[contagem.situacao],
            quantidade: contagem.quantidade,
            para: destinoVendas(contagem.situacao, periodo),
          }))}
        />
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS}
          quantidade={visao.propostasTotal}
          legendaNumero={MENSAGEM_COMPRAS_VISAO_TOTAL}
          destino={{ para: destinoPropostas(undefined, periodo), verbo: MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS }}
          linhas={visao.propostas.map((contagem) => ({
            rotulo: ROTULO_COMPRAS_SITUACAO_PROPOSTA[contagem.situacao],
            quantidade: contagem.quantidade,
            para: destinoPropostas(contagem.situacao, periodo),
          }))}
        />
      </div>
    </section>
  );
}
