import { Esqueleto } from '@/components/ui';
import { IndicadoresBackOffice, type ItemIndicadorBackOffice } from '@/components/backoffice';
import type { CartaoIndicador } from '@/features/visao-geral/indicadores';
import { MENSAGEM_VISAO_CARREGANDO } from '@/lib/mensagensPainel';

export interface IndicadoresVisaoProps {
  /** Modelos dos cartões (ver `montarCartoesIndicadores`). Ausente enquanto a consulta carrega. */
  cartoes: readonly CartaoIndicador[] | undefined;
}

/**
 * Adaptador: os cartões de indicador de `indicadores.ts` (primeiro acesso, tela 40) desenhados com a peça comum
 * `IndicadoresBackOffice`. O número vai no valor; a variação e o detalhe, no apoio. Sem permissão de valores, o texto
 * de permissão ocupa o lugar do número.
 */
export function IndicadoresVisao({ cartoes }: IndicadoresVisaoProps) {
  if (cartoes === undefined) {
    return (
      <div aria-busy="true">
        <IndicadoresBackOffice
          itens={[{ chave: 'carregando-1', rotulo: MENSAGEM_VISAO_CARREGANDO,valor: <Esqueleto className="h-7 w-28" /> }]}
        />
      </div>
    );
  }

  return <IndicadoresBackOffice itens={cartoes.map(itemDeCartao)} />;
}

function itemDeCartao(cartao: CartaoIndicador): ItemIndicadorBackOffice {
  const apoio = [cartao.variacao, cartao.detalhe].filter((parte): parte is string => parte !== null).join(', ');
  return {
    chave: cartao.chave,
    rotulo: cartao.titulo,
    valor: cartao.valor ?? cartao.semValor ?? '',
    apoio: apoio === '' ? undefined : apoio,
    destaque: cartao.destacarValor,
  };
}
