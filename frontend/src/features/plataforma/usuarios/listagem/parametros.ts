import type { CargoFuncionario } from '@/types/enums';
import type { BuscaFuncionariosPlataforma } from '@/types/plataformaUsuarios';
import { MENSAGEM_EQUIPE_SITUACAO_ATIVOS, MENSAGEM_EQUIPE_SITUACAO_INATIVOS, MENSAGEM_EQUIPE_SITUACAO_TODOS } from '@/lib/mensagens';

/** Linhas por página (padrão do contrato: até 20). */
export const TAMANHO_PAGINA_USUARIOS = 20;

/** Teto da lista de funcionários: no máximo 5 páginas (100 linhas) por combinação de termo e filtros. */
export const PAGINA_MAXIMA_FUNCIONARIOS = 5;

/** Linhas que a tela mostra no máximo (5 páginas de 20). O total exibido não passa disso. */
export const LINHAS_MAXIMAS_FUNCIONARIOS = PAGINA_MAXIMA_FUNCIONARIOS * TAMANHO_PAGINA_USUARIOS;

/**
 * Página pedida dentro da faixa da lista: de 1 até `PAGINA_MAXIMA_FUNCIONARIOS`. Abaixo de 1 vira 1; acima do teto vira o
 * teto (o servidor responde 400 para página acima de 5, e a tela nunca pede).
 */
export function limitarPaginaFuncionarios(pagina: number): number {
  return Math.min(Math.max(1, pagina), PAGINA_MAXIMA_FUNCIONARIOS);
}

/** Limite do termo no contrato (até 60 caracteres). */
export const TAMANHO_MAXIMO_TERMO = 60;

/** Situação escolhida: todos, só ativos ou só inativos (como na Equipe). */
export type SituacaoFiltroFuncionarios = 'todos' | 'ativos' | 'inativos';

export const OPCOES_SITUACAO_FUNCIONARIOS: readonly { valor: SituacaoFiltroFuncionarios; rotulo: string }[] = [
  { valor: 'todos', rotulo: MENSAGEM_EQUIPE_SITUACAO_TODOS },
  { valor: 'ativos', rotulo: MENSAGEM_EQUIPE_SITUACAO_ATIVOS },
  { valor: 'inativos', rotulo: MENSAGEM_EQUIPE_SITUACAO_INATIVOS },
];

/** Filtros aplicados na hora (sem o termo, que tem o seu próprio gatilho). */
export interface FiltrosFuncionarios {
  /** Id da locadora ou null para todas. */
  idLocadora: number | null;
  /** Cargo ou vazio para todos. */
  cargo: CargoFuncionario | '';
  situacao: SituacaoFiltroFuncionarios;
}

export const FILTROS_FUNCIONARIOS_INICIAIS: FiltrosFuncionarios = { idLocadora: null, cargo: '', situacao: 'todos' };

/** Situação da tela no parâmetro `ativo` do corpo: ausente para "todos". */
export function ativoDaSituacaoFuncionarios(situacao: SituacaoFiltroFuncionarios): boolean | undefined {
  if (situacao === 'ativos') return true;
  if (situacao === 'inativos') return false;
  return undefined;
}

/** Corpo da busca de funcionários para a página pedida, com o termo (ausente = lista aberta) e os filtros. */
export function montarBuscaFuncionarios(
  pagina: number,
  termo: string | undefined,
  filtros: FiltrosFuncionarios,
): BuscaFuncionariosPlataforma {
  const busca: BuscaFuncionariosPlataforma = { pagina, tamanhoPagina: TAMANHO_PAGINA_USUARIOS };
  if (termo !== undefined) busca.termo = termo;
  if (filtros.idLocadora !== null) busca.idLocadora = filtros.idLocadora;
  if (filtros.cargo !== '') busca.cargo = filtros.cargo;
  const ativo = ativoDaSituacaoFuncionarios(filtros.situacao);
  if (ativo !== undefined) busca.ativo = ativo;
  return busca;
}

/** Há algum filtro diferente do padrão (escolhe a mensagem do estado vazio). */
export function temFiltroFuncionarios(filtros: FiltrosFuncionarios, termo: string | undefined): boolean {
  return termo !== undefined || filtros.idLocadora !== null || filtros.cargo !== '' || filtros.situacao !== 'todos';
}
