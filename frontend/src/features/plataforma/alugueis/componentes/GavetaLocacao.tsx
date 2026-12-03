import { LinhaLocadoraGaveta } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { MutableRefObject } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Etiqueta } from '@/components/ui';
import { formatarMoeda, formatarPlaca, formatarQuilometragem, VALOR_AUSENTE } from '@/lib/formatters';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import {
  MENSAGEM_COMPRAS_ABA_LOCACOES,
  MENSAGEM_COMPRAS_CAMPO_ANO_MODELO,
  MENSAGEM_COMPRAS_CAMPO_COR,
  MENSAGEM_COMPRAS_CAMPO_KM_CHEGADA,
  MENSAGEM_COMPRAS_CAMPO_KM_SAIDA,
  MENSAGEM_COMPRAS_CAMPO_PLACA,
  MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_EFETIVA,
  MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA,
  MENSAGEM_COMPRAS_COLUNA_DIARIA,
  MENSAGEM_COMPRAS_COLUNA_RESERVA_ORIGEM,
  MENSAGEM_COMPRAS_COLUNA_RETIRADA,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_TOTAL,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO,
  MENSAGEM_COMPRAS_GAVETA_DADOS_LOCACAO,
  mensagemComprasGavetaLocacao,
} from '@/lib/mensagens';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import type { ErroApi } from '@/types/api';
import type { DetalheLocacao } from '@/types/plataformaCompras';
import { LinhaGaveta, SecaoGaveta } from '@/features/plataforma/compartilhado/ElementosGaveta';
import { GavetaCompras } from '@/features/plataforma/compartilhado/GavetaCompras';
import { rotuloSituacaoLocacao, tomSituacaoLocacao } from './apresentacaoAlugueis';

export interface GavetaLocacaoProps {
  /** Consulta do detalhe da locação aberta. */
  consulta: UseQueryResult<DetalheLocacao, ErroApi | Error>;
  /** Link que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
}

/** Conteúdo com o detalhe carregado. Só leitura: nenhum botão de ação. */
function Detalhes({ detalhe }: { detalhe: DetalheLocacao }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SecaoGaveta titulo={MENSAGEM_COMPRAS_GAVETA_DADOS_LOCACAO}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaLocadoraGaveta nome={detalhe.nomeLocadora} cidade={detalhe.cidadeLocadora} uf={detalhe.ufLocadora} desativada={detalhe.locadoraDesativada} />
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
            {textoOuAusente(juntarPartes([detalhe.marcaVeiculo, detalhe.modeloVeiculo], ' '))}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_RESERVA_ORIGEM}>{textoOuAusente(detalhe.codigoReserva)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_RETIRADA}>{formatarDataHoraPlataforma(detalhe.dataRetirada)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA}>
            {formatarDataHoraPlataforma(detalhe.dataDevolucaoPrevista)}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_EFETIVA}>
            {formatarDataHoraPlataforma(detalhe.dataDevolucaoEfetiva)}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_SITUACAO}>
            <Etiqueta rotulo={rotuloSituacaoLocacao(detalhe.situacao)} tom={tomSituacaoLocacao(detalhe.situacao)} />
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DIARIA}>{formatarMoeda(detalhe.valorDiaria)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VALOR_TOTAL}>{formatarMoeda(detalhe.valorTotal)}</LinhaGaveta>
        </dl>
      </SecaoGaveta>

      <SecaoGaveta titulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_PLACA}>{formatarPlaca(detalhe.placa)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_ANO_MODELO}>{String(detalhe.anoModelo)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_COR}>{textoOuAusente(detalhe.cor)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_KM_SAIDA}>{formatarQuilometragem(detalhe.kmSaida)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_KM_CHEGADA}>
            {detalhe.kmChegada === null ? VALOR_AUSENTE : formatarQuilometragem(detalhe.kmChegada)}
          </LinhaGaveta>
        </dl>
      </SecaoGaveta>
    </div>
  );
}

/**
 * Gaveta de detalhe da locação (só leitura). Título "Locação nº {n}" com o detalhe carregado; enquanto carrega, o nome da aba.
 * O 404 e os erros mostram o texto do servidor. Nenhum dado de pessoa, caução, vistoria ou contrato aparece aqui.
 */
export function GavetaLocacao({ consulta, refGatilho, aoFechar }: GavetaLocacaoProps) {
  return (
    <GavetaCompras<DetalheLocacao>
      consulta={consulta}
      refGatilho={refGatilho}
      aoFechar={aoFechar}
      icone="receipt_long"
      tituloCarregando={MENSAGEM_COMPRAS_ABA_LOCACOES}
      tituloDetalhe={(detalhe) => mensagemComprasGavetaLocacao(detalhe.idLocacao)}
      tituloErro={MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO}
      renderizarDetalhe={(detalhe) => <Detalhes detalhe={detalhe} />}
    />
  );
}
