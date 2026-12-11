import { CelulaLocadora } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda, formatarNumero } from '@/lib/formatters';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import {
  MENSAGEM_COMPRAS_COLUNA_CODIGO,
  MENSAGEM_COMPRAS_DATA_RESERVA,
  MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA,
  MENSAGEM_COMPRAS_COLUNA_DIARIAS,
  MENSAGEM_COMPRAS_COLUNA_LOCADORA,
  MENSAGEM_COMPRAS_COLUNA_RETIRADA_PREVISTA,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_ESTIMADO,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_ABA_RESERVAS,
} from '@/lib/mensagens';
import { textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';
import type { LinhaReserva } from '@/types/plataformaCompras';
import {
  linhasVeiculo,
  rotuloSituacaoReserva,
  tomSituacaoReserva,
} from './apresentacaoAlugueis';

export interface TabelaReservasProps {
  itens: readonly LinhaReserva[];
  carregando: boolean;
  vazio?: ReactNode;
  /** Endereço que abre a gaveta da reserva (o link do código). */
  hrefGaveta: (idReserva: number) => string;
  /** Abre a gaveta; o link que foi clicado recebe o foco de volta quando ela fecha. */
  aoAbrir: (idReserva: number, gatilho: HTMLElement) => void;
}

/**
 * Lista de reservas de todas as locadoras. Só consulta: nenhum botão de ação. O código é o link que abre a gaveta (a placa
 * não aparece aqui, só na gaveta). Valor por linha; nenhuma soma.
 */
export function TabelaReservas({ itens, carregando, vazio, hrefGaveta, aoAbrir }: TabelaReservasProps) {
  const colunas: ColunaTabela<LinhaReserva>[] = [
    {
      chave: 'codigo',
      titulo: MENSAGEM_COMPRAS_COLUNA_CODIGO,
      classe: 'whitespace-nowrap',
      renderizar: (reserva) => (
        <a
          href={hrefGaveta(reserva.idReserva)}
          onClick={(evento) => {
            if (!ehCliqueSimples(evento)) return;
            evento.preventDefault();
            aoAbrir(reserva.idReserva, evento.currentTarget);
          }}
          className="inline-flex min-h-10 items-center font-semibold text-preto underline-offset-2 hover:underline"
        >
          {reserva.codigo}
        </a>
      ),
    },
    {
      chave: 'locadora',
      titulo: MENSAGEM_COMPRAS_COLUNA_LOCADORA,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (reserva) => (
        <CelulaLocadora nome={reserva.nomeLocadora} cidade={reserva.cidadeLocadora} uf={reserva.ufLocadora} desativada={reserva.locadoraDesativada} />
      ),
    },
    {
      chave: 'veiculo',
      titulo: MENSAGEM_COMPRAS_COLUNA_VEICULO,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (reserva) => {
        const veiculo = linhasVeiculo(reserva.marcaVeiculo, reserva.modeloVeiculo, reserva.nomeCategoria);
        return (
          <div className="flex min-w-0 flex-col">
            <span className="block truncate text-preto" title={veiculo.principal}>
              {textoOuAusente(veiculo.principal)}
            </span>
            <span className="block truncate text-corpo-denso text-texto-secundario">{textoOuAusente(veiculo.secundaria)}</span>
          </div>
        );
      },
    },
    {
      chave: 'dataReserva',
      titulo: MENSAGEM_COMPRAS_DATA_RESERVA,
      classe: 'whitespace-nowrap',
      renderizar: (reserva) => <span className="tabular-nums">{formatarDataHoraPlataforma(reserva.dataReserva)}</span>,
    },
    {
      chave: 'retirada',
      titulo: MENSAGEM_COMPRAS_COLUNA_RETIRADA_PREVISTA,
      classe: 'whitespace-nowrap',
      renderizar: (reserva) => <span className="tabular-nums">{formatarDataHoraPlataforma(reserva.dataRetiradaPrevista)}</span>,
    },
    {
      chave: 'devolucao',
      titulo: MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA,
      classe: 'whitespace-nowrap',
      renderizar: (reserva) => <span className="tabular-nums">{formatarDataHoraPlataforma(reserva.dataDevolucaoPrevista)}</span>,
    },
    {
      chave: 'diarias',
      titulo: MENSAGEM_COMPRAS_COLUNA_DIARIAS,
      alinhamento: 'direita',
      renderizar: (reserva) => <span className="tabular-nums">{formatarNumero(reserva.diarias)}</span>,
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_COMPRAS_COLUNA_SITUACAO,
      classe: 'whitespace-nowrap',
      renderizar: (reserva) => (
        <Etiqueta rotulo={rotuloSituacaoReserva(reserva.situacao)} tom={tomSituacaoReserva(reserva.situacao)} />
      ),
    },
    {
      chave: 'valorEstimado',
      titulo: MENSAGEM_COMPRAS_COLUNA_VALOR_ESTIMADO,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (reserva) => <span className="tabular-nums">{formatarMoeda(reserva.valorEstimado)}</span>,
    },
  ];

  return (
    <Tabela<LinhaReserva>
      colunas={colunas}
      dados={itens}
      obterChave={(reserva) => reserva.idReserva}
      legenda={MENSAGEM_COMPRAS_ABA_RESERVAS}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
