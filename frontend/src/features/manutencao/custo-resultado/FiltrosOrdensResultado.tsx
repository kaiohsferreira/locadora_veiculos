import type { ReactNode } from 'react';
import { Campo, Icone } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_CUSTO_BUSCA,
  MENSAGEM_CUSTO_BUSCA_ROTULO,
  MENSAGEM_CUSTO_TIPO_CORRETIVAS,
  MENSAGEM_CUSTO_TIPO_GRUPO,
  MENSAGEM_CUSTO_TIPO_PREVENTIVAS,
  mensagemCustoFiltroComTotal,
} from '@/lib/mensagensCustoResultadoFrota';
import { MENSAGEM_MANUTENCAO_TIPO_TODAS } from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_MANUTENCAO } from '@/features/manutencao/listagem/filtrosManutencao';
import type { ContagemOrdensPorTipo } from '@/features/manutencao/hooks/useContagemOrdensPorTipo';
import type { TipoManutencao } from '@/types/enums';

interface OpcaoTipo {
  valor: TipoManutencao | '';
  rotulo: string;
  total: number | null;
}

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
 * Busca e chips de tipo da tabela de ordens (desenho 10): busca por placa, OS ou modelo; chips Todas, Preventivas e
 * Corretivas, cada um com o número de ordens entre parênteses. Sem os chips de Sinistros e Garantia, que não existem no sistema.
 */
export function FiltrosOrdensResultado({
  busca,
  aoMudarBusca,
  tipo,
  aoMudarTipo,
  contagens,
  filtroLocadora,
}: FiltrosOrdensResultadoProps) {
  const opcoes: readonly OpcaoTipo[] = [
    { valor: '', rotulo: MENSAGEM_MANUTENCAO_TIPO_TODAS, total: contagens.todas },
    { valor: 'PREVENTIVA', rotulo: MENSAGEM_CUSTO_TIPO_PREVENTIVAS, total: contagens.preventivas },
    { valor: 'CORRETIVA', rotulo: MENSAGEM_CUSTO_TIPO_CORRETIVAS, total: contagens.corretivas },
  ];

  return (
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center">
      <div className="w-full md:w-80">
        <Campo
          variante="frota"
          type="search"
          rotulo={MENSAGEM_CUSTO_BUSCA_ROTULO}
          ocultarRotulo
          prefixo={<Icone nome="filter_list" tamanho={16} className="text-contorno" />}
          placeholder={MENSAGEM_CUSTO_BUSCA}
          maxLength={TAMANHO_MAXIMO_BUSCA_MANUTENCAO}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>

      {filtroLocadora !== undefined && <div className="w-full md:w-52">{filtroLocadora}</div>}

      <fieldset aria-label={MENSAGEM_CUSTO_TIPO_GRUPO} className="flex flex-wrap items-center gap-1">
        {opcoes.map((opcao) => {
          const ativo = opcao.valor === tipo;
          const totalTexto = opcao.total === null ? null : formatarNumero(opcao.total);
          return (
            <button
              key={opcao.rotulo}
              type="button"
              aria-pressed={ativo}
              onClick={() => aoMudarTipo(opcao.valor)}
              className={`h-9 whitespace-nowrap rounded px-3 text-rotulo transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-acao ${
                ativo ? 'bg-steel-suave font-semibold text-texto-desenho' : 'font-medium text-texto-apoio hover:bg-steel-fundo'
              }`}
            >
              {mensagemCustoFiltroComTotal(opcao.rotulo, totalTexto)}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
