// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RESERVA_ATIVA } from '@/features/area-cliente/reservas/fixturasReservas';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_RESERVAS_COPIADO, MENSAGEM_RESERVAS_COPIAR } from '@/lib/mensagens';
import type { DetalheReservaCliente } from '@/types/reservas';
import { VoucherReserva } from './VoucherReserva';

const RESERVA: DetalheReservaCliente = { ...RESERVA_ATIVA, diarias: 4 };

describe('VoucherReserva em clique', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('"Copiar código" grava o código na área de transferência e mostra a confirmação "Copiado!"', async () => {
    // O userEvent.setup() instala o próprio stub de navigator.clipboard: o mock vai depois dele.
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderizarComoFuncionario(<VoucherReserva reserva={RESERVA} nomeCondutor={null} aoFalharFoto={() => undefined} />);
    const botao = screen.getByRole('button', { name: new RegExp(MENSAGEM_RESERVAS_COPIAR) });

    await user.click(botao);

    expect(writeText).toHaveBeenCalledExactlyOnceWith(RESERVA.codigo);
    expect(await screen.findByText(MENSAGEM_RESERVAS_COPIADO)).toBeDefined();
  });
});
