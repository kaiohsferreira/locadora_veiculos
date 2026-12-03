// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

afterEach(cleanup);
import { AbrirPorCodigo } from './AbrirPorCodigo';

const ERRO_RESERVA = 'Informe o código no formato AV-00123 ou apenas o número.';
const ERRO_NUMERO = 'Informe apenas o número.';

/** O envio passa pelo Zod (assíncrono): espera a fila de promessas esvaziar antes de olhar o resultado. */
async function digitarEEnviar(texto: string): Promise<void> {
  const campo = screen.getByLabelText('Abrir reserva pelo código');
  await userEvent.clear(campo);
  if (texto !== '') await userEvent.type(campo, texto);
  fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

describe('AbrirPorCodigo (reserva, com prefixo)', () => {
  it('aceita AV-00123 e av-123 e chama aoAbrir com o número', async () => {
    const aoAbrir = vi.fn();
    render(<AbrirPorCodigo rotulo="Abrir reserva pelo código" aceitaPrefixo aoAbrir={aoAbrir} />);
    await digitarEEnviar('AV-00123');
    await digitarEEnviar('av-123');
    expect(aoAbrir.mock.calls).toEqual([[123], [123]]);
  });

  it('formato errado: erro junto do campo e o servidor NÃO é chamado', async () => {
    const aoAbrir = vi.fn();
    render(<AbrirPorCodigo rotulo="Abrir reserva pelo código" aceitaPrefixo aoAbrir={aoAbrir} />);
    await digitarEEnviar('0');
    expect(aoAbrir).not.toHaveBeenCalled();
    expect(screen.getByText(ERRO_RESERVA)).toBeTruthy();
  });

  it('número acima do inteiro do banco é recusado sem chamar o servidor, e o texto digitado não aparece na mensagem', async () => {
    const aoAbrir = vi.fn();
    render(<AbrirPorCodigo rotulo="Abrir reserva pelo código" aceitaPrefixo aoAbrir={aoAbrir} />);
    await digitarEEnviar('2147483648');
    expect(aoAbrir).not.toHaveBeenCalled();
    expect(screen.getByText(ERRO_RESERVA)).toBeTruthy();
    expect(document.body.textContent).not.toContain('2147483648');
  });

  it('404 do servidor aparece junto do campo (texto do servidor)', () => {
    render(
      <AbrirPorCodigo
        rotulo="Abrir reserva pelo código"
        aceitaPrefixo
        aoAbrir={vi.fn()}
        erroServidor="A reserva não foi encontrada."
      />,
    );
    expect(screen.getByText('A reserva não foi encontrada.')).toBeTruthy();
  });
});

describe('AbrirPorCodigo (locação, venda e proposta, só o número)', () => {
  it('AV-5 é recusado: só o número nas demais abas', async () => {
    const aoAbrir = vi.fn();
    render(<AbrirPorCodigo rotulo="Abrir reserva pelo código" aceitaPrefixo={false} aoAbrir={aoAbrir} />);
    await digitarEEnviar('AV-5');
    expect(aoAbrir).not.toHaveBeenCalled();
    expect(screen.getByText(ERRO_NUMERO)).toBeTruthy();
  });
});
