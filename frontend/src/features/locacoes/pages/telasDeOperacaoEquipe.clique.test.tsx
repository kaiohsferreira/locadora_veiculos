// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { ConteudoDevolucao } from '@/features/devolucao/componentes/ConteudoDevolucao';
import { MENSAGEM_VISTORIA_REGISTRAR, MENSAGEM_VISTORIA_VOLTAR } from '@/lib/mensagensVistoriaAvarias';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { ContextoDevolucao, VistoriaDevolucao } from '@/types/devolucao';
import { CONTRATO_PENDENTE } from '../contrato/contratoLocacao.fixture';
import { contextoRetiradaComCaucaoTeste } from '../retirada/contextoRetirada.fixture';
import ContratoDigitalPagina from './ContratoDigitalPagina';
import RetiradaVeiculoPagina from './RetiradaVeiculoPagina';
import VistoriaAvariasPagina from './VistoriaAvariasPagina';

/**
 * Dublê da rede: o cliente HTTP inteiro. GET sem resposta cadastrada devolve 404 (ausência, como a API); POST, PUT, PATCH e
 * DELETE falham e ficam registrados. Assim, qualquer gravação que sair ao abrir a tela aparece em `rede.post`.
 */
const rede = vi.hoisted(() => {
  const respostas = new Map<string, unknown>();
  const erroNaoEncontrado = async (): Promise<never> => {
    const { ErroApi } = await import('@/types/api');
    throw new ErroApi({ status: 404, mensagem: 'Não encontrado.' });
  };
  const erroGravacao = async (): Promise<never> => {
    throw new Error('Gravação sem resposta de teste.');
  };
  return {
    respostas,
    get: vi.fn(async (url: string) => (respostas.has(url) ? { data: respostas.get(url) } : erroNaoEncontrado())),
    post: vi.fn(erroGravacao),
    put: vi.fn(erroGravacao),
    patch: vi.fn(erroGravacao),
    delete: vi.fn(erroGravacao),
  };
});

vi.mock('@/api/client', () => ({ api: rede }));

const LOCACAO = {
  idLocacao: 42, idReserva: 8, idCliente: 9, idVeiculo: 3, status: 'EM_ANDAMENTO',
  dataRetiradaStr: '17/11/2026 09:00', dataDevolucaoPrevistaStr: '19/11/2026 09:00', kmSaida: 12000,
};

const ENTRADA: VistoriaDevolucao = {
  idVistoria: 1, idLocacao: 42, idFuncionario: 3, tipo: 'ENTRADA', dataHoraStr: '18/11/2026 09:00', kmRegistrado: 1000,
  nivelCombustivel: 1, observacoes: null, operadorStr: 'Marina C.',
};
const SAIDA: VistoriaDevolucao = {
  ...ENTRADA, idVistoria: 2, tipo: 'SAIDA', dataHoraStr: '18/11/2026 10:15', kmRegistrado: 1920, nivelCombustivel: 0.5, operadorStr: 'Carlos M.',
};
const CONTEXTO_06 = {
  locacao: { idLocacao: 42, idReserva: 8, idVeiculo: 3, kmSaida: 1000, status: 'EM_ANDAMENTO', valorCaucao: 1200 },
  entrada: ENTRADA, avariasEntrada: [],
  comparacao: { entrada: ENTRADA, saida: SAIDA, comparacaoRealizada: true, avariasPreexistentes: [], avariasNovas: [], avariasIndeterminadas: [] },
  placa: 'ABC1D23', marca: 'Fiat', modelo: 'Toro', diariasPrevistas: 2, valorDiaria: 100, valorDiariaStr: 'R$ 100,00',
  totalDiarias: 200, totalDiariasStr: 'R$ 200,00', totalExtras: 160, totalExtrasStr: 'R$ 160,00', valorTotalPrevisto: 360,
  valorTotalPrevistoStr: 'R$ 360,00', idConfiguracao: 3, versaoEsperada: 7, caucao: { situacao: 'PENDENTE', acao: null },
} as unknown as ContextoDevolucao;

function sessao(equipe: boolean): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo: 'ATENDENTE', empresaNomeFantasia: 'AutoVia', equipeSuporteAutovia: equipe },
    autenticado: true, autenticacaoIgnorada: false, entrar: () => undefined, sair: () => undefined, possuiPerfil: () => true,
  };
}

function renderizar(tela: ReactNode, rota: string, caminho: string, equipe: boolean) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <AutenticacaoContexto.Provider value={sessao(equipe)}>
        <AvisoProvider>
          <MemoryRouter initialEntries={[rota]}>
            <Routes><Route path={caminho} element={tela} /></Routes>
          </MemoryRouter>
        </AvisoProvider>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
}

/** Caminhos chamados por GET até agora. */
function caminhosLidos(): string[] {
  return rede.get.mock.calls.map((chamada) => String(chamada[0]));
}

beforeEach(() => {
  rede.respostas.clear();
  rede.get.mockClear();
  rede.post.mockClear();
  rede.put.mockClear();
  rede.patch.mockClear();
  rede.delete.mockClear();
});

afterEach(() => { cleanup(); });

describe('telas de operação para a equipe da plataforma: nenhuma gravação ao abrir', () => {
  it('tela 16 (retirada): lê a reserva, não chama o cartão da caução e não tem o botão de iniciar', async () => {
    rede.respostas.set('/api/locacoes/retirada/8', contextoRetiradaComCaucaoTeste);
    renderizar(<RetiradaVeiculoPagina />, '/retirada/8', '/retirada/:reservaId', true);
    await screen.findByText(/Grupo SUV Médio/);
    expect(rede.post).not.toHaveBeenCalled();
    expect(caminhosLidos().some((caminho) => caminho.includes('/cartao'))).toBe(false);
    expect(screen.queryByText('Iniciar locação e ir para vistoria')).toBeNull();
  });

  it('tela 16 (prova contrária): a locadora vê o botão de iniciar', async () => {
    rede.respostas.set('/api/locacoes/retirada/8', contextoRetiradaComCaucaoTeste);
    renderizar(<RetiradaVeiculoPagina />, '/retirada/8', '/retirada/:reservaId', false);
    expect(await screen.findByText('Iniciar locação e ir para vistoria')).toBeTruthy();
  });

  it('tela 19 (vistoria sem registro): não envia nada e não mostra o registro', async () => {
    rede.respostas.set('/api/locacoes/42', LOCACAO);
    renderizar(<VistoriaAvariasPagina />, '/back-office/locacoes/42/vistoria', '/back-office/locacoes/:locacaoId/vistoria', true);
    await screen.findByText(MENSAGEM_VISTORIA_VOLTAR);
    expect(caminhosLidos()).toContain('/api/locacoes/42/vistorias/entrada');
    expect(rede.post).not.toHaveBeenCalled();
    expect(screen.queryByText(MENSAGEM_VISTORIA_REGISTRAR)).toBeNull();
  });

  it('tela 19 (prova contrária): a locadora vê o botão de registrar', async () => {
    rede.respostas.set('/api/locacoes/42', LOCACAO);
    renderizar(<VistoriaAvariasPagina />, '/back-office/locacoes/42/vistoria', '/back-office/locacoes/:locacaoId/vistoria', false);
    expect(await screen.findByText(MENSAGEM_VISTORIA_REGISTRAR)).toBeTruthy();
  });

  it('tela 08 (contrato pendente): lê o contrato e não tem o botão de assinar', async () => {
    rede.respostas.set('/api/locacoes/42/contrato', CONTRATO_PENDENTE);
    renderizar(<ContratoDigitalPagina />, '/back-office/locacoes/42/contrato', '/back-office/locacoes/:locacaoId/contrato', true);
    await screen.findByText('Emissão de Contrato Digital');
    expect(caminhosLidos()).toContain('/api/locacoes/42/contrato');
    expect(rede.post).not.toHaveBeenCalled();
    expect(screen.queryByText('Assinar contrato')).toBeNull();
  });

  it('tela 08 (prova contrária): a locadora vê o botão de assinar', async () => {
    rede.respostas.set('/api/locacoes/42/contrato', CONTRATO_PENDENTE);
    renderizar(<ContratoDigitalPagina />, '/back-office/locacoes/42/contrato', '/back-office/locacoes/:locacaoId/contrato', false);
    expect(await screen.findByText('Assinar contrato')).toBeTruthy();
  });

  it('tela 06 (devolução aberta): não consulta a apuração nem simula (nenhum POST) ao abrir', async () => {
    renderizar(<ConteudoDevolucao contexto={CONTEXTO_06} atualizando={false} />, '/', '/', true);
    // Espera o efeito do bloco de multas (que lê o histórico) para ter certeza de que a tela já montou.
    await waitFor(() => expect(caminhosLidos().some((caminho) => caminho.endsWith('/multas'))).toBe(true));
    expect(rede.post).not.toHaveBeenCalled();
    expect(caminhosLidos().some((caminho) => caminho.includes('/cobrancas-extras'))).toBe(false);
  });

  it('tela 06 (prova contrária): quem encerra simula ao abrir (POST da simulação)', async () => {
    renderizar(<ConteudoDevolucao contexto={CONTEXTO_06} atualizando={false} />, '/', '/', false);
    await waitFor(() => expect(rede.post).toHaveBeenCalledWith('/api/locacoes/42/cobrancas-extras/simulacao', {}));
  });
});
