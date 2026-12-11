import type { ReactNode } from 'react';
import { Campo, FiltroSegmentado } from '@/components/ui';
import {
  MENSAGEM_CUSTO_BUSCA,
  MENSAGEM_CUSTO_BUSCA_ROTULO,
  MENSAGEM_CUSTO_TIPO_CORRETIVAS,
  MENSAGEM_CUSTO_TIPO_GRUPO,
  MENSAGEM_CUSTO_TIPO_PREVENTIVAS,
  mensagemCustoFiltroComTotal,
} from '@/lib/mensagensCustoResultadoFrota';
import { formatarNumero } from '@/lib/formatters';
import { MENSAGEM_MANUTENCAO_TIPO_TODAS } from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_MANUTENCAO } from '@/features/manutencao/listagem/filtrosManutencao';
import type { ContagemOrdensPorTipo } from '@/features/manutencao/hooks/useContagemOrdensPorTipo';
import type { TipoManutencao } from '@/types/enums';

/** Valor do grupo "Todas" (o estado usa string vazia para "sem filtro de tipo"). */
const VALOR_TODAS = 'TODAS';

export interface FiltrosOrdensResultadoProps {
  busca: string;
  aoMudarBusca: (busca: string) => void;
  tipo: TipoManutencao | '';
  aoMudarTipo: (tipo: TipoManutencao | '') => void;
  /** Números dos filtros (com a busca aplicada). Nulo enquanto carrega ou quando a contagem falhou: o filtro sem número. */
  contagens: ContagemOrdensPorTipo;
  /** Filtro "Locadora" da equipe da plataforma. Ausente para as locadoras: a barra fica como antes. */
  filtroLocadora?: ReactNode;
}

/**
 * Busca e grupo de tipo da tabela de ordens (protótipo BoCustos.html): busca por placa, OS ou modelo e o grupo Todas,
 * Preventivas e Corretivas, cada um com o número de ordens entre parênteses. Sem Sinistros e Garantia, que não existem no
 * sistema.
 */
export function FiltrosOrdensResultado({
  busca,
  aoMudarBusca,
  tipo,
  aoMudarTipo,
  contagens,
  filtroLocadora,
}: FiltrosOrdensResultadoProps) {
  const opcoes = [
    { valor: VALOR_TODAS, rotulo: mensagemCustoFiltroComTotal(MENSAGEM_MANUTENCAO_TIPO_TODAS, rotuloTotal(contagens.todas)) },
    {
      valor: 'PREVENTIVA',
      rotulo: mensagemCustoFiltroComTotal(MENSAGEM_CUSTO_TIPO_PREVENTIVAS, rotuloTotal(contagens.preventivas)),
    },
    {
      valor: 'CORRETIVA',
      rotulo: mensagemCustoFiltroComTotal(MENSAGEM_CUSTO_TIPO_CORRETIVAS, rotuloTotal(contagens.corretivas)),
    },
  ];

  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <div className="w-full md:w-80">
        <Campo
          type="search"
          rotulo={MENSAGEM_CUSTO_BUSCA_ROTULO}
          ocultarRotulo
          iconeInicial="search"
          altura="filtro"
          placeholder={MENSAGEM_CUSTO_BUSCA}
          maxLength={TAMANHO_MAXIMO_BUSCA_MANUTENCAO}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>

      {filtroLocadora !== undefined && <div className="w-full md:w-56">{filtroLocadora}</div>}

      <FiltroSegmentado
        rotuloGrupo={MENSAGEM_CUSTO_TIPO_GRUPO}
        opcoes={opcoes}
        valor={tipo === '' ? VALOR_TODAS : tipo}
        aoMudar={(valor) => aoMudarTipo(valor === 'PREVENTIVA' || valor === 'CORRETIVA' ? valor : '')}
      />
    </div>
  );
}

/** Número do filtro em texto, ou nulo quando a contagem ainda não chegou (o filtro fica sem número). */
function rotuloTotal(total: number | null): string | null {
  return total === null ? null : formatarNumero(total);
}
