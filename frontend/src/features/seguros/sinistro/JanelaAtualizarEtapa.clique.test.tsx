// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/test/clique';
import { MENSAGEM_CONFLITO } from '@/lib/mensagens';
import {
  SINISTRO_JANELA_CANCELAR,
  SINISTRO_JANELA_OBSERVACAO,
  SINISTRO_JANELA_TITULO,
} from '@/lib/mensagensSinistro';
import { ErroApi } from '@/types/api';
import type { StatusSinistro } from '@/types/enums';
import { JanelaAtualizarEtapa, type JanelaAtualizarEtapaProps } from './JanelaAtualizarEtapa';

const OPCOES_A_PARTIR_DE_EM_ANALISE: readonly StatusSinistro[] = ['APROVADO', 'NEGADO'];

function propsPadrao(sobrescritas: Partial<JanelaAtualizarEtapaProps> = {}): JanelaAtualizarEtapaProps {
  return {
    aberta: true,
    opcoes: OPCOES_A_PARTIR_DE_EM_ANALISE,
    enviando: false,
    erro: null,
    aoConfirmar: vi.fn(),
    aoFechar: vi.fn(),
    ...sobrescritas,
  };
}

function caixaDoDialogo(): HTMLElement {
  return screen.getByRole('dialog', { name: SINISTRO_JANELA_TITULO });
}

describe('JanelaAtualizarEtapa (tela 07) em clique', () => {
  it('durante o envio, X, Esc, clique no fundo e Cancelar não fecham; sem envio, o Esc fecha (controle)', async () => {
    const aoFechar = vi.fn();
    const { rerender } = render(<JanelaAtualizarEtapa {...propsPadrao({ enviando: true, aoFechar })} />);
    const user = userEvent.setup();
    const dialogo = caixaDoDialogo();

    expect(screen.getByRole('button', { name: 'Fechar' }).hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    fireEvent(dialogo, new Event('cancel', { cancelable: true }));
    fireEvent.click(dialogo);
    expect(screen.getByRole('button', { name: SINISTRO_JANELA_CANCELAR }).hasAttribute('disabled')).toBe(true);
    expect(aoFechar).not.toHaveBeenCalled();

    rerender(<JanelaAtualizarEtapa {...propsPadrao({ enviando: false, aoFechar })} />);
    fireEvent(caixaDoDialogo(), new Event('cancel', { cancelable: true }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('um erro (409) aparece dentro da janela, a janela segue aberta e a observação digitada fica', async () => {
    const aoFechar = vi.fn();
    const { rerender } = render(<JanelaAtualizarEtapa {...propsPadrao({ aoFechar })} />);
    const user = userEvent.setup();
    const observacao = screen.getByLabelText(SINISTRO_JANELA_OBSERVACAO);

    await user.type(observacao, 'Vistoria concluída');
    rerender(<JanelaAtualizarEtapa {...propsPadrao({ aoFechar, erro: new ErroApi({ status: 409, mensagem: MENSAGEM_CONFLITO }) })} />);

    const alerta = within(caixaDoDialogo()).getByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_CONFLITO)).toBeTruthy();
    expect(caixaDoDialogo()).toBeTruthy();
    expect((screen.getByLabelText(SINISTRO_JANELA_OBSERVACAO) as HTMLTextAreaElement).value).toBe('Vistoria concluída');
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('Cancelar com a janela livre chama o fechamento (controle do botão)', async () => {
    const aoFechar = vi.fn();
    render(<JanelaAtualizarEtapa {...propsPadrao({ aoFechar })} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: SINISTRO_JANELA_CANCELAR }));

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});
