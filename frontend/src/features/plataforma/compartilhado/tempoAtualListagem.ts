/**
 * Tempo em que a lista de compras é tida como atual (ms). Curto, e sem nova busca ao voltar à janela: cada consulta gasta a
 * cota de leitura do operador (contrato plataforma-alugueis, cache). Vale para aluguéis e vendas.
 */
export const TEMPO_ATUAL_LISTAGEM_MS = 30_000;
