// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BotoesRapidos } from './BotoesRapidos';

const opcoes = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'sete', rotulo: '7 dias' },
];

function RapidosComEstado({ aoMudar }: { aoMudar: (valor: string) => void }) {
  const [valor, setValor] = useState('hoje');
  return (
    <BotoesRapidos
      opcoes={opcoes}
      valor={valor}
      aoMudar={(novo) => {
        setValor(novo);
        aoMudar(novo);
      }}
      rotuloGrupo="Período"
    />
  );
}

afterEach(cleanup);

describe('BotoesRapidos (clique)', () => {
  it('ao clicar num botão, devolve o valor dele', async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<BotoesRapidos opcoes={opcoes} valor="hoje" aoMudar={aoMudar} rotuloGrupo="Período" />);

    await usuario.click(screen.getByRole('button', { name: '7 dias' }));

    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(aoMudar).toHaveBeenCalledWith('sete');
  });

  it('o botão clicado fica marcado por aria-pressed, e o anterior deixa de ficar', async () => {
    const usuario = userEvent.setup();
    render(<RapidosComEstado aoMudar={() => undefined} />);
    const hoje = screen.getByRole('button', { name: 'Hoje' });
    const sete = screen.getByRole('button', { name: '7 dias' });
    expect(hoje.getAttribute('aria-pressed')).toBe('true');

    await usuario.click(sete);

    expect(sete.getAttribute('aria-pressed')).toBe('true');
    expect(hoje.getAttribute('aria-pressed')).toBe('false');
  });
});
