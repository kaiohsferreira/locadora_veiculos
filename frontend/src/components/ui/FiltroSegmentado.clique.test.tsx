// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FiltroSegmentado } from './FiltroSegmentado';

const opcoes = [
  { valor: 'todas', rotulo: 'Todos' },
  { valor: 'disponiveis', rotulo: 'Disponíveis' },
];

function FiltroComEstado({ aoMudar }: { aoMudar: (valor: string) => void }) {
  const [valor, setValor] = useState('todas');
  return (
    <FiltroSegmentado
      opcoes={opcoes}
      valor={valor}
      aoMudar={(novo) => {
        setValor(novo);
        aoMudar(novo);
      }}
      rotuloGrupo="Situação"
    />
  );
}

afterEach(cleanup);

describe('FiltroSegmentado (clique)', () => {
  it('ao clicar numa opção, devolve o valor dela', async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<FiltroComEstado aoMudar={aoMudar} />);

    await usuario.click(screen.getByRole('button', { name: /Disponíveis/ }));

    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(aoMudar).toHaveBeenCalledWith('disponiveis');
  });

  it('a opção clicada fica marcada por aria-pressed, e a anterior deixa de ficar', async () => {
    const usuario = userEvent.setup();
    render(<FiltroComEstado aoMudar={() => undefined} />);
    const todas = screen.getByRole('button', { name: /Todos/ });
    const disponiveis = screen.getByRole('button', { name: /Disponíveis/ });
    expect(todas.getAttribute('aria-pressed')).toBe('true');

    await usuario.click(disponiveis);

    expect(disponiveis.getAttribute('aria-pressed')).toBe('true');
    expect(todas.getAttribute('aria-pressed')).toBe('false');
  });
});
