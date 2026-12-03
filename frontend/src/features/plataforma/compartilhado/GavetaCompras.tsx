import type { MutableRefObject, ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Esqueleto, EstadoErro, Gaveta } from '@/components/ui';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGEM_COMPRAS_GAVETA_FECHAR } from '@/lib/mensagens';
import { ErroApi } from '@/types/api';

/**
 * Erro 4xx definitivo (o 404 do registro, principalmente) não tem "Tentar novamente": repetir o pedido não muda a resposta.
 * O 429 (limite de pedidos) e o 408 (tempo esgotado) não são definitivos: o pedido recusado pelo limite não gasta a cota,
 * e tentar de novo depois de esperar, ou com o servidor livre, pode dar certo.
 */
function ehErroDefinitivo(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.status >= 400 && erro.status < 500 && erro.status !== 408 && erro.status !== 429;
}

export interface GavetaComprasProps<D> {
  /** Consulta do detalhe aberto. */
  consulta: UseQueryResult<D, ErroApi | Error>;
  /** Link que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
  /** Ícone da gaveta (nome do Material Symbols). */
  icone: string;
  /** Título enquanto o detalhe carrega: o nome da aba. */
  tituloCarregando: string;
  /** Título com o detalhe carregado (ex.: "Reserva AV-00007"). */
  tituloDetalhe: (detalhe: D) => string;
  /** Título do estado de erro. */
  tituloErro: string;
  /** Conteúdo com o detalhe carregado (só leitura). */
  renderizarDetalhe: (detalhe: D) => ReactNode;
}

/**
 * Casca da gaveta de detalhe das compras, igual nas quatro (reservas, locações, vendas e propostas): título, estado de
 * carregando (esqueleto com aria-busy), erro com "Tentar novamente" e fechar devolvendo o foco. Cada gaveta põe só os seus campos.
 */
export function GavetaCompras<D>({
  consulta,
  refGatilho,
  aoFechar,
  icone,
  tituloCarregando,
  tituloDetalhe,
  tituloErro,
  renderizarDetalhe,
}: GavetaComprasProps<D>) {
  const detalhe = consulta.data;
  return (
    <Gaveta
      titulo={detalhe !== undefined ? tituloDetalhe(detalhe) : tituloCarregando}
      icone={icone}
      bloqueada={false}
      aoFechar={aoFechar}
      refGatilho={refGatilho}
      rotuloFechar={MENSAGEM_COMPRAS_GAVETA_FECHAR}
    >
      {detalhe !== undefined ? (
        renderizarDetalhe(detalhe)
      ) : consulta.isError ? (
        <div className="px-6 py-6">
          <EstadoErro
            titulo={tituloErro}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={ehErroDefinitivo(consulta.error) ? undefined : () => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-6 py-6" aria-busy="true">
          <Esqueleto className="h-4 w-full" />
          <Esqueleto className="h-4 w-3/4" />
          <Esqueleto className="h-4 w-1/2" />
        </div>
      )}
    </Gaveta>
  );
}
