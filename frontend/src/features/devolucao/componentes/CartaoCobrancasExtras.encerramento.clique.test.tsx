// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import type { ContextoDevolucao } from '@/types/devolucao';
import { useEncerrarLocacao } from '../hooks/useDevolucao';
import type { useSimulacaoEncerramento } from '../hooks/useSimulacaoEncerramento';
import { desfechoCaucaoPrevisto } from '../regras/regrasDevolucao';
import { CartaoCobrancasExtras } from './CartaoCobrancasExtras';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_ENCERRAR = '/api/locacoes/42/devolucao';

const contexto: ContextoDevolucao = {
  locacao: { idLocacao: 42, idReserva: 8, idVeiculo: 3, kmSaida: 1000, status: 'EM_ANDAMENTO', valorCaucao: 1200 },
  entrada: null, avariasEntrada: [], comparacao: null,
  placa: 'ABC1D23', marca: 'Fiat', modelo: 'Toro', diariasPrevistas: 2, valorDiaria: 100, valorDiariaStr: 'R$ 100,00',
  totalDiarias: 200, totalDiariasStr: 'R$ 200,00', totalExtras: 160, totalExtrasStr: 'R$ 160,00', valorTotalPrevisto: 360,
  valorTotalPrevistoStr: 'R$ 360,00', idConfiguracao: 3, versaoEsperada: 7, caucao: { situacao: 'PENDENTE', acao: null },
};
const desfecho = desfechoCaucaoPrevisto(1200, 160);

// Simulação parada: a memória do cálculo não é o foco deste teste.
const simulacaoParada = {
  isPending: false,
  isFetching: false,
  isError: false,
  data: undefined,
  refetch: async () => undefined,
} as unknown as ReturnType<typeof useSimulacaoEncerramento>;

/** Usa o gancho de encerramento de verdade (com a API de mentira por baixo). */
function CartaoComEncerramento() {
  const encerramento = useEncerrarLocacao(42);
  return (
    <CartaoCobrancasExtras
      contexto={contexto}
      simulacao={simulacaoParada}
      encerramento={encerramento}
      desfecho={desfecho}
    />
  );
}

function renderizar() {
  return render(
    <QueryClientProvider client={criarClienteTeste()}>
      <CartaoComEncerramento />
    </QueryClientProvider>,
  );
}

async function abrirCaixa(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(screen.getByRole('button', { name: M.encerrarBotao }));
  await screen.findByRole('heading', { name: M.caixa.titulo });
}

describe('encerramento da locação pelo cartão de cobranças (clique)', () => {
  it('sem marcar a confirmação, o botão fica desligado e nenhuma chamada sai', async () => {
    definirRota('POST', CAMINHO_ENCERRAR, respondeCom({ ok: true }));
    renderizar();
    const user = userEvent.setup();
    await abrirCaixa(user);

    const confirmar = screen.getByRole('button', { name: M.caixa.confirmar }) as HTMLButtonElement;
    expect(confirmar.disabled).toBe(true);
    await user.click(confirmar);
    expect(chamadasDe('POST', CAMINHO_ENCERRAR)).toHaveLength(0);
  });

  it('só chama a API depois de marcar a confirmação e clicar em confirmar, com o total do servidor', async () => {
    definirRota('POST', CAMINHO_ENCERRAR, respondeCom({ ok: true }));
    renderizar();
    const user = userEvent.setup();
    await abrirCaixa(user);

    await user.click(screen.getByRole('checkbox'));
    expect(chamadasDe('POST', CAMINHO_ENCERRAR)).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: M.caixa.confirmar }));
    await waitFor(() => expect(chamadasDe('POST', CAMINHO_ENCERRAR)).toHaveLength(1));
    expect(chamadasDe('POST', CAMINHO_ENCERRAR)[0].corpo).toEqual({
      idConfiguracao: 3,
      versaoEsperada: 7,
      totalConfirmado: 360,
    });
  });

  it('um erro da API aparece na tela e a caixa continua na tela', async () => {
    definirRota('POST', CAMINHO_ENCERRAR, falhaCom(502, 'Provedor de caução fora do ar.'));
    renderizar();
    const user = userEvent.setup();
    await abrirCaixa(user);

    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: M.caixa.confirmar }));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain('Provedor de caução fora do ar.');
    expect(alerta.textContent).toContain(M.complementoFalha);
    // O formulário não some: a caixa, a marcação e o botão de tentar de novo continuam.
    expect(screen.getByRole('heading', { name: M.caixa.titulo })).toBeTruthy();
    expect(screen.getByRole('checkbox')).toBeTruthy();
    expect(screen.getByRole('button', { name: M.tentarDeNovo })).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_ENCERRAR)).toHaveLength(1);
  });
});
