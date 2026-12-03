// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AbrirPorCodigo } from './AbrirPorCodigo';

const ROTULO = 'Abrir reserva pelo código';

describe('AbrirPorCodigo: erro do servidor', () => {
  afterEach(() => {
    cleanup();
  });

  it('o texto do servidor aparece junto ao campo e some quando a pessoa digita de novo', async () => {
    render(
      <AbrirPorCodigo
        rotulo={ROTULO}
        aceitaPrefixo
        aoAbrir={vi.fn()}
        erroServidor="A reserva não foi encontrada."
      />,
    );
    expect(screen.getByText('A reserva não foi encontrada.')).toBeTruthy();

    await userEvent.setup().type(screen.getByLabelText(ROTULO), '9');
    expect(screen.queryByText('A reserva não foi encontrada.')).toBeNull();
  });

  it('um erro novo do servidor volta a aparecer depois de ter sumido', async () => {
    const { rerender } = render(
      <AbrirPorCodigo rotulo={ROTULO} aceitaPrefixo aoAbrir={vi.fn()} erroServidor="Primeiro erro." />,
    );
    await userEvent.setup().type(screen.getByLabelText(ROTULO), '9');
    expect(screen.queryByText('Primeiro erro.')).toBeNull();

    rerender(<AbrirPorCodigo rotulo={ROTULO} aceitaPrefixo aoAbrir={vi.fn()} erroServidor="Segundo erro." />);
    expect(screen.getByText('Segundo erro.')).toBeTruthy();
  });
});
