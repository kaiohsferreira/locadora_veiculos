// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CobrancaPix } from '@/types/pagamentos';
import { ConteudoPixPronto } from './ConteudoPixPagamento';

const COBRANCA: CobrancaPix = {
  idPagamento: 77,
  forma: 'PIX',
  valor: 395.6,
  valorStr: 'R$ 395,60',
  qrCodeBase64: 'iVBORw0KGgoAAAANSUhEUgAAAMgAAADICAIAAAAiOjnJ',
  copiaECola: '00020126580014BR.GOV.BCB.PIX0136FAKE-COPIA-PAG-77',
  expiraEmStr: '20/11/2026 15:30:00',
  segundosParaExpirar: 900,
};

let escreverNaArea: ReturnType<typeof vi.fn>;

beforeEach(() => {
  escreverNaArea = vi.fn().mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

describe('ConteudoPixPronto: copiar o código (clique)', () => {
  it('o botão Copiar grava o copia e cola na área de transferência e confirma na tela', async () => {
    // O userEvent.setup() instala a sua própria área de transferência: a simulada da tela é posta depois dele.
    const usuario = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: escreverNaArea },
    });
    render(<ConteudoPixPronto cobranca={COBRANCA} aoGerarNovo={vi.fn()} />);

    expect(screen.queryByText('Código copiado')).toBeNull();
    await usuario.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(escreverNaArea).toHaveBeenCalledWith(COBRANCA.copiaECola);
    expect(await screen.findByText('Código copiado')).toBeTruthy();
  });

  it('o botão Copiar tem o alvo de 44 px (mesmo componente Botao do sistema)', () => {
    render(<ConteudoPixPronto cobranca={COBRANCA} aoGerarNovo={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Copiar' }).className).toContain('min-h-11');
  });
});
