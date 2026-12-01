import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_CUSTO_TIPO_CORRETIVAS, MENSAGEM_CUSTO_TIPO_PREVENTIVAS } from '@/lib/mensagensCustoResultadoFrota';
import { MENSAGEM_MANUTENCAO_TIPO_TODAS } from '@/lib/mensagens';
import { FiltrosOrdensResultado } from './FiltrosOrdensResultado';

function renderizar(tipo: 'PREVENTIVA' | 'CORRETIVA' | '', busca = ''): string {
  return renderToStaticMarkup(
    <FiltrosOrdensResultado busca={busca} aoMudarBusca={vi.fn()} tipo={tipo} aoMudarTipo={vi.fn()} />,
  );
}

/** Marca de um chip: o botão com o rótulo dado e seu aria-pressed. */
function chip(marcado: string, rotulo: string): string | null {
  const achado = new RegExp(`<button[^>]*aria-pressed="(true|false)"[^>]*>${rotulo}</button>`).exec(marcado);
  return achado ? achado[1] : null;
}

describe('FiltrosOrdensResultado', () => {
  it('os três chips são Todas, Preventivas e Corretivas, sem Sinistros nem Garantia', () => {
    const marcado = renderizar('');
    expect(chip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe('true');
    expect(chip(marcado, MENSAGEM_CUSTO_TIPO_PREVENTIVAS)).toBe('false');
    expect(chip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe('false');
    expect(marcado).not.toContain('Sinistros');
    expect(marcado).not.toContain('Garantia');
  });

  it('o chip do tipo escolhido fica pressionado, e só ele', () => {
    const marcado = renderizar('CORRETIVA');
    expect(chip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe('true');
    expect(chip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe('false');
  });

  it('a busca mostra o valor digitado e o nome acessível', () => {
    const marcado = renderizar('', 'bra2e19');
    expect(marcado).toContain('value="bra2e19"');
    expect(marcado).toContain('Buscar por placa, OS ou modelo');
  });
});
