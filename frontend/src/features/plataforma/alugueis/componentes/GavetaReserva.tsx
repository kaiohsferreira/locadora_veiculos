import { LinhaLocadoraGaveta } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { MutableRefObject } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Etiqueta } from '@/components/ui';
import { formatarMoeda, formatarNumero, formatarPlaca, VALOR_AUSENTE } from '@/lib/formatters';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import {
  MENSAGEM_COMPRAS_ABA_RESERVAS,
  MENSAGEM_COMPRAS_CAMPO_ANO_MODELO,
  MENSAGEM_COMPRAS_CAMPO_CATEGORIA,
  MENSAGEM_COMPRAS_CAMPO_COR,
  MENSAGEM_COMPRAS_CAMPO_LOCACAO_ORIGINADA,
  MENSAGEM_COMPRAS_CAMPO_PLACA,
  MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA,
  MENSAGEM_COMPRAS_COLUNA_DIARIAS,
  MENSAGEM_COMPRAS_COLUNA_RETIRADA_PREVISTA,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_ESTIMADO,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_CAMPO_DATA_RESERVA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA,
  MENSAGEM_COMPRAS_GAVETA_DADOS_RESERVA,
  mensagemComprasGavetaReserva,
  mensagemComprasLocacaoOriginada,
} from '@/lib/mensagens';
import { textoOuAusente, juntarPartes } from '@/features/plataforma/compartilhado/apresentacao';
import type { ErroApi } from '@/types/api';
import type { DetalheReserva } from '@/types/plataformaCompras';
import { ROTULO_STATUS_LOCACAO } from '@/types/enums';
import { LinhaGaveta, SecaoGaveta } from '@/features/plataforma/compartilhado/ElementosGaveta';
import { GavetaCompras } from '@/features/plataforma/compartilhado/GavetaCompras';
import { rotuloSituacaoReserva, tomSituacaoReserva } from './apresentacaoAlugueis';

export interface GavetaReservaProps {
  /** Consulta do detalhe da reserva aberta. */
  consulta: UseQueryResult<DetalheReserva, ErroApi | Error>;
  /** Link que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
}

/** Conteúdo com o detalhe carregado. Só leitura: nenhum botão de ação. */
function Detalhes({ detalhe }: { detalhe: DetalheReserva }) {
  const locacaoOriginada =
    detalhe.idLocacaoOriginada !== null && detalhe.situacaoLocacaoOriginada !== null
      ? mensagemComprasLocacaoOriginada(
          detalhe.idLocacaoOriginada,
          ROTULO_STATUS_LOCACAO[detalhe.situacaoLocacaoOriginada],
        )
      : null;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SecaoGaveta titulo={MENSAGEM_COMPRAS_GAVETA_DADOS_RESERVA}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaLocadoraGaveta nome={detalhe.nomeLocadora} cidade={detalhe.cidadeLocadora} uf={detalhe.ufLocadora} desativada={detalhe.locadoraDesativada} />
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
            {textoOuAusente(juntarPartes([detalhe.marcaVeiculo, detalhe.modeloVeiculo], ' '))}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_DATA_RESERVA}>{formatarDataHoraPlataforma(detalhe.dataReserva)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_RETIRADA_PREVISTA}>
            {formatarDataHoraPlataforma(detalhe.dataRetiradaPrevista)}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA}>
            {formatarDataHoraPlataforma(detalhe.dataDevolucaoPrevista)}
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_DIARIAS}>{formatarNumero(detalhe.diarias)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_SITUACAO}>
            <Etiqueta rotulo={rotuloSituacaoReserva(detalhe.situacao)} tom={tomSituacaoReserva(detalhe.situacao)} />
          </LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_VALOR_ESTIMADO}>{formatarMoeda(detalhe.valorEstimado)}</LinhaGaveta>
        </dl>
      </SecaoGaveta>

      <SecaoGaveta titulo={MENSAGEM_COMPRAS_COLUNA_VEICULO}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_PLACA}>{formatarPlaca(detalhe.placa)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_ANO_MODELO}>{String(detalhe.anoModelo)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_CATEGORIA}>{textoOuAusente(detalhe.nomeCategoria)}</LinhaGaveta>
          <LinhaGaveta rotulo={MENSAGEM_COMPRAS_CAMPO_COR}>{textoOuAusente(detalhe.cor)}</LinhaGaveta>
        </dl>
      </SecaoGaveta>

      <SecaoGaveta titulo={MENSAGEM_COMPRAS_CAMPO_LOCACAO_ORIGINADA}>
        <p className="text-corpo-denso text-preto">{locacaoOriginada ?? VALOR_AUSENTE}</p>
      </SecaoGaveta>
    </div>
  );
}

/**
 * Gaveta de detalhe da reserva (só leitura). Título "Reserva {código}" com o detalhe carregado; enquanto carrega, o nome da
 * aba. O 404 e os erros mostram o texto do servidor (sem gaveta vazia). Nenhum dado de pessoa aparece aqui.
 */
export function GavetaReserva({ consulta, refGatilho, aoFechar }: GavetaReservaProps) {
  return (
    <GavetaCompras<DetalheReserva>
      consulta={consulta}
      refGatilho={refGatilho}
      aoFechar={aoFechar}
      icone="event_note"
      tituloCarregando={MENSAGEM_COMPRAS_ABA_RESERVAS}
      tituloDetalhe={(detalhe) => mensagemComprasGavetaReserva(detalhe.codigo)}
      tituloErro={MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA}
      renderizarDetalhe={(detalhe) => <Detalhes detalhe={detalhe} />}
    />
  );
}
