import type { FormEvent } from 'react';
import { FiltroSegmentado, Select } from '@/components/ui';
import {
  MENSAGEM_EQUIPE_CARGO_ROTULO,
  MENSAGEM_EQUIPE_CARGO_TODOS,
  MENSAGEM_EQUIPE_SITUACAO_GRUPO,
  MENSAGEM_FUNCIONARIOS_BUSCA,
  MENSAGEM_FUNCIONARIOS_COLUNA_LOCADORA,
  MENSAGEM_FUNCIONARIOS_DICA_BUSCA,
  MENSAGEM_FUNCIONARIOS_FILTRO_LOCADORA,
} from '@/lib/mensagens';
import { CARGO_FUNCIONARIO, ROTULO_CARGO_FUNCIONARIO, type CargoFuncionario } from '@/types/enums';
import { CampoBuscaPessoa } from './CampoBuscaPessoa';
import {
  OPCOES_SITUACAO_FUNCIONARIOS,
  type FiltrosFuncionarios,
  type SituacaoFiltroFuncionarios,
} from '../listagem/parametros';

const OPCOES_CARGO = CARGO_FUNCIONARIO.map((cargo) => ({ valor: cargo, rotulo: ROTULO_CARGO_FUNCIONARIO[cargo] }));

/** Valor do select de cargo: um dos cargos do enum, ou vazio para todos. */
function paraCargo(valor: string): CargoFuncionario | '' {
  return (CARGO_FUNCIONARIO as readonly string[]).includes(valor) ? (valor as CargoFuncionario) : '';
}

export interface FiltrosFuncionariosProps {
  termo: string;
  /** A dica quando o último envio foi recusado (termo inválido). */
  termoRecusado: boolean;
  aoMudarTermo: (termo: string) => void;
  aoEnviarBusca: (evento: FormEvent<HTMLFormElement>) => void;
  filtros: FiltrosFuncionarios;
  aoMudarFiltros: (parcial: Partial<FiltrosFuncionarios>) => void;
  /** Locadoras para o select (vindas de GET /api/plataforma/locadoras?tamanhoPagina=100). */
  opcoesLocadora: readonly { valor: string; rotulo: string }[];
}

/**
 * Busca de funcionários (envio explícito), locadora, cargo e situação. Os três filtros aplicam na hora (a tela refaz a
 * consulta sem envio); a busca só sai no Enter ou no botão Buscar.
 */
export function FiltrosFuncionarios({
  termo,
  termoRecusado,
  aoMudarTermo,
  aoEnviarBusca,
  filtros,
  aoMudarFiltros,
  opcoesLocadora,
}: FiltrosFuncionariosProps) {
  return (
    <CampoBuscaPessoa
      rotuloBusca={MENSAGEM_FUNCIONARIOS_BUSCA}
      dicaAjuda={MENSAGEM_FUNCIONARIOS_DICA_BUSCA}
      dicaRecusa={termoRecusado ? MENSAGEM_FUNCIONARIOS_DICA_BUSCA : undefined}
      valor={termo}
      aoMudar={aoMudarTermo}
      aoEnviar={aoEnviarBusca}
      filtros={
        <>
          <div className="w-full sm:w-64">
            <Select
              rotulo={MENSAGEM_FUNCIONARIOS_COLUNA_LOCADORA}
              altura="filtro"
              opcaoVazia={MENSAGEM_FUNCIONARIOS_FILTRO_LOCADORA}
              opcoes={opcoesLocadora}
              value={filtros.idLocadora === null ? '' : String(filtros.idLocadora)}
              onChange={(evento) =>
                aoMudarFiltros({ idLocadora: evento.target.value === '' ? null : Number(evento.target.value) })
              }
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              rotulo={MENSAGEM_EQUIPE_CARGO_ROTULO}
              altura="filtro"
              opcaoVazia={MENSAGEM_EQUIPE_CARGO_TODOS}
              opcoes={OPCOES_CARGO}
              value={filtros.cargo}
              onChange={(evento) => aoMudarFiltros({ cargo: paraCargo(evento.target.value) })}
            />
          </div>
          <div className="flex w-full flex-col gap-1 sm:w-auto">
            <span className="text-corpo-denso font-semibold text-texto-secundario">{MENSAGEM_EQUIPE_SITUACAO_GRUPO}</span>
            <FiltroSegmentado
              rotuloGrupo={MENSAGEM_EQUIPE_SITUACAO_GRUPO}
              opcoes={OPCOES_SITUACAO_FUNCIONARIOS}
              valor={filtros.situacao}
              aoMudar={(valor) => aoMudarFiltros({ situacao: valor as SituacaoFiltroFuncionarios })}
            />
          </div>
        </>
      }
    />
  );
}
