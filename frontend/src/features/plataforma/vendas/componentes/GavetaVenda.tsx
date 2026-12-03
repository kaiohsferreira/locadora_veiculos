import { LinhaLocadoraGaveta } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { MutableRefObject } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { formatarMoeda, formatarPlaca } from '@/lib/formatters';
import { ROTULO_STATUS_VEICULO } from '@/types/enums';
import {
  MENSAGEM_COMPRAS_ABA_VENDAS,
  MENSAGEM_COMPRAS_CAMPO_ANO_MODELO,
  MENSAGEM_COMPRAS_CAMPO_COR,
  MENSAGEM_COMPRAS_CAMPO_PLACA,
  MENSAGEM_COMPRAS_CAMPO_SITUACAO_VEICULO,
  MENSAGEM_COMPRAS_COLUNA_DATA_VENDA,
  MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO,
  MENSAGEM_COMPRAS_COLUNA_FORMA,
  MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA,
  MENSAGEM_COMPRAS_GAVETA_DADOS_VENDA,
  ROTULO_COMPRAS_ESTAGIO_VENDA,
  ROTULO_COMPRAS_FORMA_VENDA,
  mensagemComprasGavetaVenda,
} from '@/lib/mensagens';
import { formatarDataPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { LinhaGaveta, SecaoGaveta } from '@/features/plataforma/compartilhado/ElementosGaveta';
import { GavetaCompras } from '@/features/plataforma/compartilhado/GavetaCompras';
import type { ErroApi } from '@/types/api';
import type { DetalheVenda } from '@/types/plataformaCompras';

export interface GavetaVendaProps {
  /** Consulta do detalhe da venda aberta. */
  consulta: UseQueryResult<DetalheVenda, ErroApi | Error>;
  /** Link que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
}

/** Conteúdo com o detalhe carregado. Só leitura: nenhum botão de ação. A placa aparece só aqui. */
function Detalhes({ detalhe }: { detalhe: DetalheVenda }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SecaoGaveta titulo={MENSAGEM_COMPRAS_GAVETA_DADOS_VENDA}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaLocadoraGaveta nome={detalhe.nomeLocadora} cidade={detalhe.cidadeLocadora} uf={detalhe.ufLocadora} desativada={detalhe.locadoraDesativada} />
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
            {textoOuAusente(juntarPartes([detalhe.marcaVeiculo, detalhe.modeloVeiculo, String(detalhe.anoModelo)], ' '))}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DATA_VENDA}>{formatarDataPlataforma(detalhe.dataVenda)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_FORMA}>{ROTULO_COMPRAS_FORMA_VENDA[detalhe.formaPagamento]}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO}>
            {ROTULO_COMPRAS_ESTAGIO_VENDA[detalhe.statusDocumentacao]}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA}>{formatarMoeda(detalhe.valorVenda)}</LinhaGaveta>
        </dl>
      </SecaoGaveta>

      <SecaoGaveta titulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_PLACA}>{formatarPlaca(detalhe.placa)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_ANO_MODELO}>{String(detalhe.anoModelo)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_COR}>{textoOuAusente(detalhe.cor)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_SITUACAO_VEICULO}>
            {ROTULO_STATUS_VEICULO[detalhe.statusVeiculo]}
          </LinhaGaveta>
        </dl>
      </SecaoGaveta>
    </div>
  );
}

/**
 * Gaveta de detalhe da venda (só leitura). Título "Venda nº {n}" com o detalhe carregado; enquanto carrega, o nome da aba.
 * O 404 e os erros mostram o texto do servidor. Nenhum dado de pessoa, nota fiscal, chassi ou pagamento aparece aqui.
 */
export function GavetaVenda({ consulta, refGatilho, aoFechar }: GavetaVendaProps) {
  return (
    <GavetaCompras<DetalheVenda>
      consulta={consulta}
      refGatilho={refGatilho}
      aoFechar={aoFechar}
      icone="sell"
      tituloCarregando={MENSAGEM_COMPRAS_ABA_VENDAS}
      tituloDetalhe={(detalhe) => mensagemComprasGavetaVenda(detalhe.idVenda)}
      tituloErro={MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA}
      renderizarDetalhe={(detalhe) => <Detalhes detalhe={detalhe} />}
    />
  );
}
