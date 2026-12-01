import { Campo, Icone } from '@/components/ui';
import {
  MENSAGEM_CUSTO_BUSCA,
  MENSAGEM_CUSTO_BUSCA_ROTULO,
  MENSAGEM_CUSTO_TIPO_CORRETIVAS,
  MENSAGEM_CUSTO_TIPO_GRUPO,
  MENSAGEM_CUSTO_TIPO_PREVENTIVAS,
} from '@/lib/mensagensCustoResultadoFrota';
import { MENSAGEM_MANUTENCAO_TIPO_TODAS } from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_MANUTENCAO } from '@/features/manutencao/listagem/filtrosManutencao';
import type { TipoManutencao } from '@/types/enums';

const OPCOES_TIPO: readonly { valor: TipoManutencao | ''; rotulo: string }[] = [
  { valor: '', rotulo: MENSAGEM_MANUTENCAO_TIPO_TODAS },
  { valor: 'PREVENTIVA', rotulo: MENSAGEM_CUSTO_TIPO_PREVENTIVAS },
  { valor: 'CORRETIVA', rotulo: MENSAGEM_CUSTO_TIPO_CORRETIVAS },
];

export interface FiltrosOrdensResultadoProps {
  busca: string;
  aoMudarBusca: (busca: string) => void;
  tipo: TipoManutencao | '';
  aoMudarTipo: (tipo: TipoManutencao | '') => void;
}

/**
 * Busca e chips de tipo da tabela de ordens (desenho 10): busca por placa, OS ou modelo; chips Todas, Preventivas e
 * Corretivas. Sem os chips de Sinistros e Garantia, que não existem no sistema.
 */
export function FiltrosOrdensResultado({ busca, aoMudarBusca, tipo, aoMudarTipo }: FiltrosOrdensResultadoProps) {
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

      <fieldset aria-label={MENSAGEM_CUSTO_TIPO_GRUPO} className="flex flex-wrap items-center gap-1">
        {OPCOES_TIPO.map((opcao) => {
          const ativo = opcao.valor === tipo;
          return (
            <button
              key={opcao.rotulo}
              type="button"
              aria-pressed={ativo}
              onClick={() => aoMudarTipo(opcao.valor)}
              className={`h-9 rounded px-3 text-rotulo transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-acao ${
                ativo ? 'bg-steel-suave font-semibold text-texto-desenho' : 'font-medium text-texto-apoio hover:bg-steel-fundo'
              }`}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
