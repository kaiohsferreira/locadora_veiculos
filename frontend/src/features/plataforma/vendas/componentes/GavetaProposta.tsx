import { LinhaLocadoraGaveta } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { MutableRefObject } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { formatarMoeda, formatarPlaca } from '@/lib/formatters';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { ROTULO_STATUS_VEICULO } from '@/types/enums';
import {
  MENSAGEM_COMPRAS_ABA_PROPOSTAS,
  MENSAGEM_COMPRAS_CAMPO_ANO_MODELO,
  MENSAGEM_COMPRAS_CAMPO_COR,
  MENSAGEM_COMPRAS_CAMPO_PLACA,
  MENSAGEM_COMPRAS_CAMPO_SITUACAO_VEICULO,
  MENSAGEM_COMPRAS_CAMPO_ULTIMA_PARCELA,
  MENSAGEM_COMPRAS_COLUNA_DATA_PROPOSTA,
  MENSAGEM_COMPRAS_COLUNA_ENTRADA,
  MENSAGEM_COMPRAS_COLUNA_PARCELAS,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_VEICULO,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA,
  MENSAGEM_COMPRAS_GAVETA_DADOS_PROPOSTA,
  ROTULO_COMPRAS_SITUACAO_PROPOSTA,
  mensagemComprasGavetaProposta,
  mensagemComprasParcelas,
} from '@/lib/mensagens';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { LinhaGaveta, SecaoGaveta } from '@/features/plataforma/compartilhado/ElementosGaveta';
import { GavetaCompras } from '@/features/plataforma/compartilhado/GavetaCompras';
import type { ErroApi } from '@/types/api';
import type { DetalheProposta } from '@/types/plataformaCompras';

export interface GavetaPropostaProps {
  /** Consulta do detalhe da proposta aberta. */
  consulta: UseQueryResult<DetalheProposta, ErroApi | Error>;
  /** Link que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
}

/** Conteúdo com o detalhe carregado. Só leitura: nenhum botão de ação. A placa aparece só aqui. */
function Detalhes({ detalhe }: { detalhe: DetalheProposta }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SecaoGaveta titulo={MENSAGEM_COMPRAS_GAVETA_DADOS_PROPOSTA}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaLocadoraGaveta nome={detalhe.nomeLocadora} cidade={detalhe.cidadeLocadora} uf={detalhe.ufLocadora} desativada={detalhe.locadoraDesativada} />
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
            {textoOuAusente(juntarPartes([detalhe.marcaVeiculo, detalhe.modeloVeiculo, String(detalhe.anoModelo)], ' '))}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DATA_PROPOSTA}>{formatarDataHoraPlataforma(detalhe.dataProposta)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_SITUACAO}>{ROTULO_COMPRAS_SITUACAO_PROPOSTA[detalhe.situacao]}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VALOR_VEICULO}>{formatarMoeda(detalhe.valorVenda)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_ENTRADA}>{formatarMoeda(detalhe.valorEntrada)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_PARCELAS}>
            {mensagemComprasParcelas(detalhe.numeroParcelas, formatarMoeda(detalhe.valorParcela))}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_ULTIMA_PARCELA}>{formatarMoeda(detalhe.valorUltimaParcela)}</LinhaGaveta>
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
 * Gaveta de detalhe da proposta de compra (só leitura). Título "Proposta nº {n}" com o detalhe carregado; enquanto carrega,
 * o nome da aba. O 404 e os erros mostram o texto do servidor. Nenhum dado de pessoa aparece aqui.
 */
export function GavetaProposta({ consulta, refGatilho, aoFechar }: GavetaPropostaProps) {
  return (
    <GavetaCompras<DetalheProposta>
      consulta={consulta}
      refGatilho={refGatilho}
      aoFechar={aoFechar}
      icone="request_quote"
      tituloCarregando={MENSAGEM_COMPRAS_ABA_PROPOSTAS}
      tituloDetalhe={(detalhe) => mensagemComprasGavetaProposta(detalhe.idPropostaCompra)}
      tituloErro={MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA}
      renderizarDetalhe={(detalhe) => <Detalhes detalhe={detalhe} />}
    />
  );
}
