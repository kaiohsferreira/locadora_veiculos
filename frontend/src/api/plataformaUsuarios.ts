/**
 * Chamadas da área da plataforma para os usuários (contrato plataforma-usuarios v1). Só a empresa operadora consegue: o
 * servidor responde 401 sem token e 403 para quem não é ADMINISTRADOR da operadora. As telas usam estas funções pelos
 * hooks do TanStack Query, nunca direto.
 *
 * Busca é POST: o termo vai no corpo, nunca na URL.
 */
import { api } from './client';
import type {
  BuscaFuncionariosPlataforma,
  RespostaBuscaClientes,
  RespostaBuscaFuncionarios,
} from '@/types/plataformaUsuarios';

const CAMINHO_BUSCA_FUNCIONARIOS = '/api/plataforma/funcionarios/busca';
const CAMINHO_BUSCA_CLIENTES = '/api/plataforma/clientes/busca';
const CAMINHO_FUNCIONARIOS = '/api/plataforma/funcionarios';
const CAMINHO_CLIENTES = '/api/plataforma/clientes';

/** Corpo da busca de funcionários: o termo só vai quando existe (lista aberta não o manda). */
export function montarCorpoBuscaFuncionarios(busca: BuscaFuncionariosPlataforma): BuscaFuncionariosPlataforma {
  const corpo: BuscaFuncionariosPlataforma = { pagina: busca.pagina, tamanhoPagina: busca.tamanhoPagina };
  if (busca.termo !== undefined) corpo.termo = busca.termo;
  if (busca.idLocadora !== undefined) corpo.idLocadora = busca.idLocadora;
  if (busca.cargo !== undefined) corpo.cargo = busca.cargo;
  if (busca.ativo !== undefined) corpo.ativo = busca.ativo;
  return corpo;
}

/** Busca paginada de funcionários (POST, 200). */
export async function buscarFuncionariosPlataforma(
  busca: BuscaFuncionariosPlataforma,
): Promise<RespostaBuscaFuncionarios> {
  const resposta = await api.post<RespostaBuscaFuncionarios>(CAMINHO_BUSCA_FUNCIONARIOS, montarCorpoBuscaFuncionarios(busca));
  return resposta.data;
}

/** Busca de clientes por termo obrigatório (POST, 200, até 20 itens). */
export async function buscarClientesPlataforma(termo: string): Promise<RespostaBuscaClientes> {
  const resposta = await api.post<RespostaBuscaClientes>(CAMINHO_BUSCA_CLIENTES, { termo });
  return resposta.data;
}

/** Desativa (ativo = false) ou reativa (ativo = true) o acesso do funcionário (204). */
export async function alterarSituacaoFuncionarioPlataforma(idFuncionario: number, ativo: boolean): Promise<void> {
  await api.patch(`${CAMINHO_FUNCIONARIOS}/${idFuncionario}/situacao`, { ativo });
}

/** Bloqueia (ativo = false) ou desbloqueia (ativo = true) o cliente (204). */
export async function alterarSituacaoClientePlataforma(idCliente: number, ativo: boolean): Promise<void> {
  await api.patch(`${CAMINHO_CLIENTES}/${idCliente}/situacao`, { ativo });
}
