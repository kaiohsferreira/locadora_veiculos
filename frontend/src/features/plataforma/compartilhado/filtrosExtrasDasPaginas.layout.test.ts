import { describe, expect, it } from 'vitest';
// Código-fonte das quatro telas de compras lido como texto (Vite, ?raw). Trava de classe (R14): cada página tem o
// envoltório dos filtros extras em w-full sm:w-56, e nenhum w-56 solto.
import locacoes from '../alugueis/pages/LocacoesPlataformaPagina.tsx?raw';
import reservas from '../alugueis/pages/ReservasPlataformaPagina.tsx?raw';
import propostas from '../vendas/pages/PropostasPlataformaPagina.tsx?raw';
import vendas from '../vendas/pages/VendasPlataformaPagina.tsx?raw';

const ENVOLTORIO_NOVO = '<div className="w-full sm:w-56">';
const ENVOLTORIO_ANTIGO = '<div className="w-56">';

function ocorrencias(fonte: string, trecho: string): number {
  return fonte.split(trecho).length - 1;
}

describe('Filtros extras das telas de compras (R10-C e R14)', () => {
  it('locações: um envoltório w-full sm:w-56 e nenhum w-56 solto', () => {
    expect(ocorrencias(locacoes, ENVOLTORIO_NOVO)).toBe(1);
    expect(ocorrencias(locacoes, ENVOLTORIO_ANTIGO)).toBe(0);
  });

  it('reservas: um envoltório w-full sm:w-56 e nenhum w-56 solto', () => {
    expect(ocorrencias(reservas, ENVOLTORIO_NOVO)).toBe(1);
    expect(ocorrencias(reservas, ENVOLTORIO_ANTIGO)).toBe(0);
  });

  it('propostas: um envoltório w-full sm:w-56 e nenhum w-56 solto', () => {
    expect(ocorrencias(propostas, ENVOLTORIO_NOVO)).toBe(1);
    expect(ocorrencias(propostas, ENVOLTORIO_ANTIGO)).toBe(0);
  });

  it('vendas: os dois filtros (estágio e forma) em w-full sm:w-56 e nenhum w-56 solto', () => {
    expect(ocorrencias(vendas, ENVOLTORIO_NOVO)).toBe(2);
    expect(ocorrencias(vendas, ENVOLTORIO_ANTIGO)).toBe(0);
  });
});
