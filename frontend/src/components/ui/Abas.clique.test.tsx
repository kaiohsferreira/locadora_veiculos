// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Abas } from './Abas';

const abas = [
  { valor: 'alugar', rotulo: 'Alugar veículo' },
  { valor: 'comprar', rotulo: 'Comprar seminovo' },
];

function AbasComEstado({ aoMudar }: { aoMudar: (valor: string) => void }) {
  const [valor, setValor] = useState('alugar');
  return (
    <Abas
      abas={abas}
      valor={valor}
      aoMudar={(novo) => {
        setValor(novo);
        aoMudar(novo);
      }}
      rotuloGrupo="Tipo de busca"
    />
  );
}

afterEach(cleanup);

describe('Abas (clique)', () => {
  it('ao clicar numa aba, devolve o valor dela', async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<Abas abas={abas} valor="alugar" aoMudar={aoMudar} rotuloGrupo="Tipo de busca" />);

    await usuario.click(screen.getByRole('button', { name: 'Comprar seminovo' }));

    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(aoMudar).toHaveBeenCalledWith('comprar');
  });

  it('a aba clicada passa a ser a marcada por aria-pressed, e a anterior deixa de ser', async () => {
    const usuario = userEvent.setup();
    render(<AbasComEstado aoMudar={() => undefined} />);
    const alugar = screen.getByRole('button', { name: 'Alugar veículo' });
    const comprar = screen.getByRole('button', { name: 'Comprar seminovo' });
    expect(alugar.getAttribute('aria-pressed')).toBe('true');
    expect(comprar.getAttribute('aria-pressed')).toBe('false');

    await usuario.click(comprar);

    expect(screen.getByRole('group', { name: 'Tipo de busca' })).toBeDefined();
    expect(comprar.getAttribute('aria-pressed')).toBe('true');
    expect(alugar.getAttribute('aria-pressed')).toBe('false');
  });
});
