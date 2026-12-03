// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UseQueryResult } from '@tanstack/react-query';
import { createRef } from 'react';
import { MENSAGEM_FALHA_CONEXAO, MENSAGEM_TEMPO_ESGOTADO } from '@/lib/mensagens';
import { ErroApi } from '@/types/api';
import { GavetaCompras } from './GavetaCompras';

afterEach(() => cleanup());

// O navegador simulado (jsdom) não tem showModal/close no <dialog>: a gaveta precisa deles, como no auxiliar de clique.
const protoDialogo = HTMLDialogElement.prototype as unknown as { showModal?: () => void; close?: () => void };
if (typeof protoDialogo.showModal !== 'function') {
  protoDialogo.showModal = function showModal(this: HTMLDialogElement): void {
    this.open = true;
  };
}
if (typeof protoDialogo.close !== 'function') {
  protoDialogo.close = function close(this: HTMLDialogElement): void {
    this.open = false;
  };
}

/** Consulta do detalhe em erro com o erro dado (ErroApi com status, ou erro sem resposta do servidor). */
function consultaComErro(erro: ErroApi | Error, refetch: () => void) {
  return {
    isPending: false,
    isError: true,
    isFetching: false,
    isSuccess: false,
    error: erro,
    refetch,
  } as unknown as UseQueryResult<unknown, ErroApi | Error>;
}

function renderizarGavetaComErro(erro: ErroApi | Error, refetch: () => void) {
  return render(
    <GavetaCompras<unknown>
      consulta={consultaComErro(erro, refetch)}
      refGatilho={createRef<HTMLElement>() as { current: HTMLElement | null }}
      aoFechar={vi.fn()}
      icone="event"
      tituloCarregando="Reserva"
      tituloDetalhe={() => 'Reserva'}
      tituloErro="Não foi possível carregar a reserva."
      renderizarDetalhe={() => null}
    />,
  );
}

function renderizarGaveta(status: number, refetch: () => void) {
  return renderizarGavetaComErro(new ErroApi({ status, mensagem: 'Resposta do servidor.' }), refetch);
}

describe('GavetaCompras: "Tentar novamente" depende do status do erro', () => {
  it('429 (limite de pedidos) mostra "Tentar novamente", e o clique refaz a consulta', async () => {
    const refetch = vi.fn();
    renderizarGaveta(429, refetch);

    expect(screen.getByText('Não foi possível carregar a reserva.')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('408 (tempo esgotado) mostra "Tentar novamente", porque o pedido pode dar certo ao repetir', async () => {
    const refetch = vi.fn();
    renderizarGaveta(408, refetch);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('404 (registro não encontrado) não mostra "Tentar novamente"', () => {
    renderizarGaveta(404, vi.fn());

    expect(screen.getByText('Não foi possível carregar a reserva.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).toBeNull();
  });

  it.each([400, 401, 403])('%i (erro definitivo do pedido) não mostra "Tentar novamente"', (status) => {
    renderizarGaveta(status, vi.fn());

    expect(screen.getByText('Não foi possível carregar a reserva.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).toBeNull();
  });

  it.each([500, 503])('%i (falha do servidor) mostra "Tentar novamente", e o clique refaz a consulta', async (status) => {
    const refetch = vi.fn();
    renderizarGaveta(status, refetch);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  // Sem resposta do servidor, o cliente da API devolve ErroApi com status 0 (converterParaErroApi).
  it.each([[MENSAGEM_FALHA_CONEXAO], [MENSAGEM_TEMPO_ESGOTADO]])(
    'sem resposta do servidor (status 0: "%s") mostra "Tentar novamente", e o clique refaz a consulta',
    async (mensagem) => {
      const refetch = vi.fn();
      renderizarGavetaComErro(new ErroApi({ status: 0, mensagem }), refetch);

      expect(screen.getByText(mensagem)).toBeTruthy();
      await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar novamente' }));
      expect(refetch).toHaveBeenCalledTimes(1);
    },
  );
});
