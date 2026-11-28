import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { criarReserva } from '@/api/reservas';
import { CHAVE_RESERVAS } from '@/features/area-cliente/hooks/useMinhasReservas';
import { ErroApi } from '@/types/api';
import { useCriarReserva } from './useCriarReserva';

vi.mock('@/api/reservas', () => ({ criarReserva: vi.fn(), listarReservas: vi.fn() }));

describe('useCriarReserva', () => {
  it.each([
    [0, true],
    [500, true],
    [409, false],
  ])('invalida Minhas reservas quando a resposta do POST é incerta (%i)', async (status, invalida) => {
    const cliente = new QueryClient();
    const chave = [CHAVE_RESERVAS, 'lista'];
    cliente.setQueryData(chave, []);
    const erro = new ErroApi({ status, mensagem: 'Falha no teste.' });
    vi.mocked(criarReserva).mockRejectedValueOnce(erro);
    const observar = vi.fn<(mutacao: ReturnType<typeof useCriarReserva>) => void>();
    function Teste() {
      observar(useCriarReserva());
      return null;
    }
    renderToStaticMarkup(<QueryClientProvider client={cliente}><Teste /></QueryClientProvider>);

    const { mutateAsync } = observar.mock.calls[0][0];
    await expect(mutateAsync({
      idVeiculo: 7, dataRetirada: '2099-06-10', dataDevolucao: '2099-06-14',
    })).rejects.toBe(erro);
    expect(cliente.getQueryState(chave)?.isInvalidated).toBe(invalida);
    cliente.clear();
  });
});
