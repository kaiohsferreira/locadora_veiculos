export type SituacaoEtapa = 'concluida' | 'atual' | 'futura';

export interface EtapaTrilha {
  numero: number;
  situacao: SituacaoEtapa;
}

/** Etapas da trilha da tela 19 (nomes da tela 16, N11.1). A vistoria é a etapa 2. */
export function etapasDaTrilha(vistoriaRegistrada: boolean): EtapaTrilha[] {
  return [
    { numero: 1, situacao: 'concluida' },
    { numero: 2, situacao: vistoriaRegistrada ? 'concluida' : 'atual' },
    { numero: 3, situacao: vistoriaRegistrada ? 'atual' : 'futura' },
    { numero: 4, situacao: 'futura' },
  ];
}
