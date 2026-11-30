import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { criarReserva } from '@/api/reservas';
import { CHAVE_RESERVAS } from '@/features/area-cliente/hooks/useMinhasReservas';
import { ErroApi } from '@/types/api';
import { ehCadastroEmAnalise, useCriarReserva } from './useCriarReserva';

vi.mock('@/api/reservas', () => ({ criarReserva: vi.fn(), listarReservas: vi.fn() }));

describe('ehCadastroEmAnalise', () => {
  it('reconhece o 409 de cadastro em análise, com o texto do contrato (com o nome da locadora)', () => {
    expect(ehCadastroEmAnalise(new ErroApi({
      status: 409,
      mensagem: 'Seu cadastro está em análise pela locadora Locadora Paulista. Seus dados de cadastro foram compartilhados com ela para a verificação. A reserva fica disponível após a aprovação.',
    }))).toBe(true);
  });

  it.each([
    [409, 'Este veículo já foi reservado neste período.'],
    [400, 'Seu cadastro está em análise pela locadora X.'],
    [404, 'Seu cadastro está em análise pela locadora X.'],
    [500, 'Seu cadastro está em análise pela locadora X.'],
  ])('não trata como cadastro em análise o erro %i com a mensagem "%s"', (status, mensagem) => {
    expect(ehCadastroEmAnalise(new ErroApi({ status, mensagem }))).toBe(false);
  });

  it('não reconhece erros que não são ErroApi', () => {
    expect(ehCadastroEmAnalise(new Error('Seu cadastro está em análise pela locadora X.'))).toBe(false);
    expect(ehCadastroEmAnalise(null)).toBe(false);
  });
});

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
