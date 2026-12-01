import type { QueryKey } from '@tanstack/react-query';

/**
 * Família das consultas do painel operacional (GET /api/painel-operacional/hoje). Abrir a locação pela tela 16 invalida
 * esta raiz, para a lista de retiradas de hoje não mostrar como reserva o que já virou locação.
 */
export const CHAVE_PAINEL_OPERACIONAL = 'painel-operacional';

/** Raiz de todas as consultas do painel operacional: usada nas invalidações. */
export function chaveFamiliaPainelOperacional(): QueryKey {
  return [CHAVE_PAINEL_OPERACIONAL];
}

/** Prefixo do painel de hoje e sua chave de consulta, quando fornecida uma identidade de sessão. */
export function chaveRetiradasDeHoje(sessao?: number | null): QueryKey {
  const raiz = [CHAVE_PAINEL_OPERACIONAL, 'hoje'];
  return sessao === undefined ? raiz : [...raiz, sessao];
}
