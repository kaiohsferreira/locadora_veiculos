import type { FormEvent } from 'react';
import { Select } from '@/components/ui';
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
import { OPCOES_SITUACAO_FUNCIONARIOS, type FiltrosFuncionarios } from '../listagem/parametros';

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
      dicaRecusa={termoRecusado ? MENSAGEM_FUNCIONARIOS_DICA_BUSCA : undefined}
      valor={termo}
      aoMudar={aoMudarTermo}
      aoEnviar={aoEnviarBusca}
      filtros={
        <>
          <div className="w-full sm:w-56">
            <Select
              rotulo={MENSAGEM_FUNCIONARIOS_COLUNA_LOCADORA}
              ocultarRotulo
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
              ocultarRotulo
              opcaoVazia={MENSAGEM_EQUIPE_CARGO_TODOS}
              opcoes={OPCOES_CARGO}
              value={filtros.cargo}
              onChange={(evento) => aoMudarFiltros({ cargo: paraCargo(evento.target.value) })}
            />
          </div>
          <fieldset className="flex min-w-0 shrink-0 items-center gap-1 self-start rounded-md bg-offwhite p-1">
            <legend className="sr-only">{MENSAGEM_EQUIPE_SITUACAO_GRUPO}</legend>
            {OPCOES_SITUACAO_FUNCIONARIOS.map((opcao) => {
              const selecionada = filtros.situacao === opcao.valor;
              return (
                <button
                  key={opcao.valor}
                  type="button"
                  aria-pressed={selecionada}
                  onClick={() => aoMudarFiltros({ situacao: opcao.valor })}
                  className={`rounded px-4 py-1.5 text-corpo-denso transition-colors ${
                    selecionada ? 'bg-branco font-semibold text-navy shadow-cartao' : 'text-texto-suave hover:text-navy'
                  }`}
                >
                  {opcao.rotulo}
                </button>
              );
            })}
          </fieldset>
        </>
      }
    />
  );
}
