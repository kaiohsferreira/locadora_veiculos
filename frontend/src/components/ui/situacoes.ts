/**
 * As cinco situações do redesign (DESIGN.md): disponível, neutra, reservada, pendente e atraso.
 * Os mapas guardam as classes COMPLETAS (literais), porque o Tailwind só gera classes que aparecem escritas no código.
 * Quem usa escolhe a situação; o texto do selo é sempre obrigatório (cor nunca é o único sinal).
 */
export type SituacaoVisual = 'disponivel' | 'neutra' | 'reservada' | 'pendente' | 'atraso';

/** Classe da bolinha de cada situação. */
export const CLASSES_BOLINHA_SITUACAO: Readonly<Record<SituacaoVisual, string>> = {
  disponivel: 'bg-situacao-disponivel-bolinha',
  neutra: 'bg-situacao-neutra-bolinha',
  reservada: 'bg-situacao-reservada-bolinha',
  pendente: 'bg-situacao-pendente-bolinha',
  atraso: 'bg-situacao-atraso-bolinha',
};

/** Classe do fundo do selo de cada situação. */
export const CLASSES_FUNDO_SITUACAO: Readonly<Record<SituacaoVisual, string>> = {
  disponivel: 'bg-situacao-disponivel-fundo',
  neutra: 'bg-situacao-neutra-fundo',
  reservada: 'bg-situacao-reservada-fundo',
  pendente: 'bg-situacao-pendente-fundo',
  atraso: 'bg-situacao-atraso-fundo',
};

/** Classe do texto do selo de cada situação. */
export const CLASSES_TEXTO_SITUACAO: Readonly<Record<SituacaoVisual, string>> = {
  disponivel: 'text-situacao-disponivel-texto',
  neutra: 'text-situacao-neutra-texto',
  reservada: 'text-situacao-reservada-texto',
  pendente: 'text-situacao-pendente-texto',
  atraso: 'text-situacao-atraso-texto',
};

/** Classe da faixa proporcional de cada situação (só a reservada tem cor de barra própria; as outras usam a bolinha). */
export const CLASSES_BARRA_SITUACAO: Readonly<Record<SituacaoVisual, string>> = {
  disponivel: 'bg-situacao-disponivel-bolinha',
  neutra: 'bg-situacao-neutra-bolinha',
  reservada: 'bg-situacao-reservada-barra',
  pendente: 'bg-situacao-pendente-bolinha',
  atraso: 'bg-situacao-atraso-bolinha',
};
