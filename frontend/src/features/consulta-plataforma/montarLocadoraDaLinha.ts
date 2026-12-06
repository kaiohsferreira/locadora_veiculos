import type { LocadoraCruaDaLinha, LocadoraDaLinha, OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';

/**
 * Dados da célula "Locadora" a partir do que a linha traz do servidor (id e nome) e das opções carregadas.
 * Com o id nas opções, o nome vem da linha (ou da opção, se a linha vier sem nome) e cidade, UF e desativada vêm da opção.
 * Fora das opções, ou sem opções (carregando ou com erro), fica só o nome da linha, sem cidade/UF e sem marca.
 * Sem nome nenhum, devolve null: a célula fica vazia.
 */
export function montarLocadoraDaLinha(
  crua: LocadoraCruaDaLinha,
  opcoes: readonly OpcaoLocadoraConsulta[] | undefined,
): LocadoraDaLinha | null {
  const nomeDaLinha = crua.nomeLocadora?.trim() ?? '';
  const opcao =
    crua.idLocadora !== null && crua.idLocadora !== undefined && opcoes !== undefined
      ? opcoes.find((item) => item.idLocadora === crua.idLocadora)
      : undefined;
  const nome = nomeDaLinha !== '' ? nomeDaLinha : (opcao?.nomeFantasia ?? '');
  if (nome === '') return null;
  if (opcao === undefined) return { nomeFantasia: nome };
  return { nomeFantasia: nome, cidade: opcao.cidade, uf: opcao.uf, desativada: opcao.desativada };
}
