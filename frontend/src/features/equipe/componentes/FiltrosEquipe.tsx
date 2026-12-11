import type { RefObject } from 'react';
import { Campo, FiltroSegmentado, Select } from '@/components/ui';
import {
  MENSAGEM_EQUIPE_BUSCA_PLACEHOLDER,
  MENSAGEM_EQUIPE_BUSCA_ROTULO,
  MENSAGEM_EQUIPE_CARGO_ROTULO,
  MENSAGEM_EQUIPE_CARGO_TODOS,
  MENSAGEM_EQUIPE_SITUACAO_GRUPO,
} from '@/lib/mensagens';
import { CARGO_FUNCIONARIO, ROTULO_CARGO_FUNCIONARIO, type CargoFuncionario } from '@/types/enums';
import {
  OPCOES_SITUACAO_EQUIPE,
  TAMANHO_MAXIMO_BUSCA_EQUIPE,
  type EstadoFiltrosEquipe,
  type SituacaoFiltroEquipe,
} from '../listagem/parametrosListagem';

const OPCOES_CARGO = CARGO_FUNCIONARIO.map((cargo) => ({ valor: cargo, rotulo: ROTULO_CARGO_FUNCIONARIO[cargo] }));

/** Valor do select de cargo: um dos seis cargos, ou vazio para "Todos os cargos". */
function paraCargoFiltro(valor: string): CargoFuncionario | '' {
  return (CARGO_FUNCIONARIO as readonly string[]).includes(valor) ? (valor as CargoFuncionario) : '';
}

export interface FiltrosEquipeProps {
  filtros: EstadoFiltrosEquipe;
  aoMudarBusca: (busca: string) => void;
  aoMudarCargo: (cargo: CargoFuncionario | '') => void;
  aoMudarSituacao: (situacao: SituacaoFiltroEquipe) => void;
  /** Campo de busca: a página leva o foco a ele quando o botão que abriu uma ação saiu da lista. */
  refBusca: RefObject<HTMLInputElement>;
}

/** Busca, cargo e situação, acima da tabela. A busca é atrasada pelo pai (espera antes de consultar). */
export function FiltrosEquipe({ filtros, aoMudarBusca, aoMudarCargo, aoMudarSituacao, refBusca }: FiltrosEquipeProps) {
  return (
    <section aria-label="Filtros da equipe" className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] xl:flex xl:items-end">
        <div className="min-w-0 xl:w-80">
          <Campo
            ref={refBusca}
            rotulo={MENSAGEM_EQUIPE_BUSCA_ROTULO}
            ocultarRotulo
            type="search"
            iconeInicial="search"
            altura="filtro"
            placeholder={MENSAGEM_EQUIPE_BUSCA_PLACEHOLDER}
            maxLength={TAMANHO_MAXIMO_BUSCA_EQUIPE}
            autoComplete="off"
            value={filtros.busca}
            onChange={(evento) => aoMudarBusca(evento.target.value)}
          />
        </div>
        <div className="min-w-0 xl:w-56">
          <Select
            rotulo={MENSAGEM_EQUIPE_CARGO_ROTULO}
            ocultarRotulo
            altura="filtro"
            opcaoVazia={MENSAGEM_EQUIPE_CARGO_TODOS}
            opcoes={OPCOES_CARGO}
            value={filtros.cargo}
            onChange={(evento) => aoMudarCargo(paraCargoFiltro(evento.target.value))}
          />
        </div>
      </div>

      <div className="min-w-0 max-w-full overflow-x-auto">
        <FiltroSegmentado
          rotuloGrupo={MENSAGEM_EQUIPE_SITUACAO_GRUPO}
          valor={filtros.situacao}
          aoMudar={(valor) => aoMudarSituacao(valor as SituacaoFiltroEquipe)}
          opcoes={OPCOES_SITUACAO_EQUIPE.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
        />
      </div>
    </section>
  );
}
