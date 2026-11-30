/** Como o diálogo tenta fechar: pela tecla Esc, pelo clique no fundo, ou pelo navegador (fechamento nativo). */
export type OrigemFechamentoDialogo = 'esc' | 'fundo' | 'nativo';

/** O que o Modal faz quando o diálogo tenta fechar. */
export type DecisaoFechamentoDialogo = 'fechar' | 'manter' | 'reabrir';

/**
 * Decide o que fazer quando o diálogo tenta fechar. `fechar`: avisa o pai (aoFechar). `manter`: não fecha. `reabrir`: o
 * fechamento nativo acontece mas a trava está ligada, então o diálogo volta a abrir (sem avisar o pai).
 */
export function decidirFechamentoDialogo(
  origem: OrigemFechamentoDialogo,
  opcoes: { fechamentoBloqueado: boolean; fecharAoClicarFora: boolean },
): DecisaoFechamentoDialogo {
  if (origem === 'esc') return opcoes.fechamentoBloqueado ? 'manter' : 'fechar';
  if (origem === 'fundo') return opcoes.fechamentoBloqueado || !opcoes.fecharAoClicarFora ? 'manter' : 'fechar';
  return opcoes.fechamentoBloqueado ? 'reabrir' : 'fechar';
}
