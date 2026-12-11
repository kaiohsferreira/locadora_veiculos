import type { ReactNode } from 'react';
import { Botao, Campo, FiltroSegmentado, Select, type OpcaoSelect } from '@/components/ui';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_MANUTENCAO_ATUALIZAR,
  MENSAGEM_MANUTENCAO_BUSCA,
  MENSAGEM_MANUTENCAO_FILTRO_STATUS,
  MENSAGEM_MANUTENCAO_FILTRO_TIPO,
  MENSAGEM_MANUTENCAO_LIMPAR_FILTROS,
  MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA,
  MENSAGEM_MANUTENCAO_STATUS_EXECUCAO,
  MENSAGEM_MANUTENCAO_STATUS_TODOS,
  MENSAGEM_MANUTENCAO_TIPO_TODAS,
} from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_MANUTENCAO } from '@/features/manutencao/listagem/filtrosManutencao';
import { ROTULO_TIPO_MANUTENCAO, type TipoManutencao } from '@/types/enums';
import type { SituacaoOrdemManutencao } from '@/types/manutencao';

/** Valor do grupo "Todas": a string vazia do estado não serve como valor de botão. */
const VALOR_TODAS = 'TODAS';

const OPCOES_TIPO = [
  { valor: VALOR_TODAS, rotulo: MENSAGEM_MANUTENCAO_TIPO_TODAS },
  { valor: 'PREVENTIVA', rotulo: ROTULO_TIPO_MANUTENCAO.PREVENTIVA },
  { valor: 'CORRETIVA', rotulo: ROTULO_TIPO_MANUTENCAO.CORRETIVA },
] as const;

/** Status do protótipo: "Em execução" é a ordem aberta; "Concluída", a encerrada. */
const OPCOES_SITUACAO: readonly OpcaoSelect[] = [
  { valor: 'ABERTA', rotulo: MENSAGEM_MANUTENCAO_STATUS_EXECUCAO },
  { valor: 'ENCERRADA', rotulo: MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA },
];

export interface BarraFiltrosManutencaoProps {
  /** Texto digitado na busca. */
  busca: string;
  aoMudarBusca: (busca: string) => void;
  tipo: TipoManutencao | '';
  aoMudarTipo: (tipo: TipoManutencao | '') => void;
  situacao: SituacaoOrdemManutencao | '';
  aoMudarSituacao: (situacao: SituacaoOrdemManutencao | '') => void;
  /** Há algum filtro aplicado: só então aparece o Limpar filtros. */
  podeLimpar: boolean;
  aoLimpar: () => void;
  /** Refaz as consultas da tela (Atualizar). */
  aoAtualizar: () => void;
  atualizando: boolean;
  /**
   * Filtro "Locadora" da equipe da plataforma (FiltroLocadoraConsulta). Ausente para as locadoras: a barra fica como antes.
   */
  filtroLocadora?: ReactNode;
}

/**
 * Barra de filtros da tabela da tela 14 (protótipo BoManutencao.html): busca por placa, modelo ou código OS, o grupo
 * Todas, Preventiva e Corretiva, o status e, à direita, Limpar filtros (só com filtro aplicado) e Atualizar (ícone).
 * Os rótulos dos campos ficam só para leitor de tela, como no protótipo.
 */
export function BarraFiltrosManutencao({
  busca,
  aoMudarBusca,
  tipo,
  aoMudarTipo,
  situacao,
  aoMudarSituacao,
  podeLimpar,
  aoLimpar,
  aoAtualizar,
  atualizando,
  filtroLocadora,
}: BarraFiltrosManutencaoProps) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="w-full sm:min-w-64 sm:flex-[2_1_280px]">
          <Campo
            type="search"
            rotulo={MENSAGEM_MANUTENCAO_BUSCA}
            ocultarRotulo
            iconeInicial="search"
            altura="filtro"
            placeholder={MENSAGEM_MANUTENCAO_BUSCA}
            maxLength={TAMANHO_MAXIMO_BUSCA_MANUTENCAO}
            autoComplete="off"
            value={busca}
            onChange={(evento) => aoMudarBusca(evento.target.value)}
          />
        </div>

        <FiltroSegmentado
          rotuloGrupo={MENSAGEM_MANUTENCAO_FILTRO_TIPO}
          opcoes={OPCOES_TIPO.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
          valor={tipo === '' ? VALOR_TODAS : tipo}
          aoMudar={(valor) => aoMudarTipo(valor === 'PREVENTIVA' || valor === 'CORRETIVA' ? valor : '')}
        />

        <div className="w-full sm:w-56">
          <Select
            rotulo={MENSAGEM_MANUTENCAO_FILTRO_STATUS}
            ocultarRotulo
            altura="filtro"
            opcaoVazia={MENSAGEM_MANUTENCAO_STATUS_TODOS}
            opcoes={OPCOES_SITUACAO}
            value={situacao}
            onChange={(evento) => {
              const valor = evento.target.value;
              aoMudarSituacao(valor === 'ABERTA' || valor === 'ENCERRADA' ? valor : '');
            }}
          />
        </div>

        {filtroLocadora !== undefined && (
          <div className="flex w-full flex-col gap-1 sm:w-56">
            <span className="text-corpo-denso font-semibold text-preto">{MENSAGEM_CONSULTA_ROTULO_LOCADORA}</span>
            {filtroLocadora}
          </div>
        )}
      </div>

      <div className="flex w-full flex-wrap items-center justify-end gap-2 md:w-auto">
        {podeLimpar && (
          <Botao variante="fantasma" tamanho="medio" icone="restart_alt" onClick={aoLimpar}>
            {MENSAGEM_MANUTENCAO_LIMPAR_FILTROS}
          </Botao>
        )}
        <Botao
          variante="secundario"
          tamanho="medio"
          icone="refresh"
          onClick={aoAtualizar}
          disabled={atualizando}
          title={MENSAGEM_MANUTENCAO_ATUALIZAR}
          aria-label={MENSAGEM_MANUTENCAO_ATUALIZAR}
        />
      </div>
    </div>
  );
}
