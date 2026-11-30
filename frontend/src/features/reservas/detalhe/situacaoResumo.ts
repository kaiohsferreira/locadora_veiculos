import type { FetchStatus } from '@tanstack/react-query';

/**
 * Situação de consulta que o resumo recebe. Só a renovação das fotos com dados na tela é mascarada, e só quando a
 * consulta está "buscando": o total continua valendo e o resumo recebe "ocioso". Pausada (sem conexão), a situação real
 * segue, para o resumo continuar mostrando "aguardando conexão" e não liberar o checkout. Período novo (sem dados ainda)
 * também segue a situação real.
 */
export function situacaoParaResumo(renovandoFotos: boolean, temDados: boolean, situacao: FetchStatus): FetchStatus {
  return renovandoFotos && temDados && situacao === 'fetching' ? 'idle' : situacao;
}
