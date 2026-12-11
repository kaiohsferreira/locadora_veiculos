// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderizarComoFuncionario } from '@/test/clique';
import { useAbrirLocacao, useRetirada } from '../hooks/useRetirada';
import { contextoRetiradaComCaucaoTeste as comCaucao, contextoRetiradaTeste as contexto } from '../retirada/contextoRetirada.fixture';
import { dadosDaCaucaoParaAbrir } from '../retirada/regrasCaucaoRetirada';
import RetiradaVeiculoPagina from './RetiradaVeiculoPagina';

vi.mock('../hooks/useRetirada', () => ({ useRetirada: vi.fn(), useAbrirLocacao: vi.fn() }));

const ROTA = '/retirada/:reservaId';
const CAMINHO = '/retirada/8';
const BOTAO = /Iniciar locação e ir para vistoria/;
const CNH = /CNH original física ou digital compatível/;
const TITULARIDADE = /Titularidade do cartão de crédito/;
const COMPROVANTE = /Comprovante de residência atualizado/;
const TERMO = /Termo de responsabilidade sobre multas/;
const APROVAR = /^Aprovar$/;

function preparar(dados = contexto, mutateAsync = vi.fn().mockResolvedValue({ idLocacao: 77 })) {
  vi.mocked(useRetirada).mockReturnValue({
    isPending: false, isError: false, isFetching: false, refetch: vi.fn(), data: dados,
  } as unknown as ReturnType<typeof useRetirada>);
  vi.mocked(useAbrirLocacao).mockReturnValue({
    isPending: false, isError: false, mutateAsync,
  } as unknown as ReturnType<typeof useAbrirLocacao>);
  return renderizarComoFuncionario(<RetiradaVeiculoPagina memoriaInicial={null} />, { cargo: 'ATENDENTE', rota: CAMINHO, padraoRota: ROTA });
}

function botao() {
  return screen.getByRole('button', { name: BOTAO });
}

beforeEach(() => vi.clearAllMocks());

describe('tela 16: atestados da conferência (clique)', () => {
  it('sem caução: cada um dos três atestados marca e desmarca, e o contador acompanha', async () => {
    const user = userEvent.setup();
    preparar();
    const cnh = await screen.findByRole('checkbox', { name: CNH });
    const comprovante = screen.getByRole('checkbox', { name: COMPROVANTE });
    const termo = screen.getByRole('checkbox', { name: TERMO });
    expect(screen.getByText('0/3 confirmados')).toBeTruthy();

    await user.click(cnh);
    expect((cnh as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText('1/3 confirmados')).toBeTruthy();
    await user.click(cnh);
    expect((cnh as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText('0/3 confirmados')).toBeTruthy();

    await user.click(comprovante);
    expect((comprovante as HTMLInputElement).checked).toBe(true);
    await user.click(comprovante);
    expect((comprovante as HTMLInputElement).checked).toBe(false);

    await user.click(termo);
    expect((termo as HTMLInputElement).checked).toBe(true);
    await user.click(termo);
    expect((termo as HTMLInputElement).checked).toBe(false);
  });

  it('sem caução: o botão fica desabilitado até os três marcados, e volta a desabilitar ao desmarcar um', async () => {
    const user = userEvent.setup();
    preparar();
    const cnh = await screen.findByRole('checkbox', { name: CNH });
    const comprovante = screen.getByRole('checkbox', { name: COMPROVANTE });
    const termo = screen.getByRole('checkbox', { name: TERMO });
    expect(botao().hasAttribute('disabled')).toBe(true);

    await user.click(cnh);
    await user.click(comprovante);
    expect(botao().hasAttribute('disabled')).toBe(true);

    await user.click(termo);
    expect(screen.getByText('3/3 confirmados')).toBeTruthy();
    expect(botao().hasAttribute('disabled')).toBe(false);

    await user.click(comprovante);
    expect(botao().hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Falta 1 item do checklist para liberar a retirada.')).toBeTruthy();
  });

  it('com caução: os quatro atestados marcados ainda não liberam o botão sem uma saída da simulação', async () => {
    const user = userEvent.setup();
    preparar(comCaucao);
    const cnh = await screen.findByRole('checkbox', { name: CNH });
    await user.click(cnh);
    await user.click(screen.getByRole('checkbox', { name: TITULARIDADE }));
    await user.click(screen.getByRole('checkbox', { name: COMPROVANTE }));
    await user.click(screen.getByRole('checkbox', { name: TERMO }));
    expect(screen.getByText('4/4 confirmados')).toBeTruthy();
    expect(botao().hasAttribute('disabled')).toBe(true);

    await user.click(screen.getByRole('radio', { name: APROVAR }));
    expect(botao().hasAttribute('disabled')).toBe(false);
  });

  it('com caução: desmarcar a titularidade desliga o botão, mesmo com a saída escolhida', async () => {
    const user = userEvent.setup();
    preparar(comCaucao);
    const titularidade = await screen.findByRole('checkbox', { name: TITULARIDADE });
    await user.click(screen.getByRole('checkbox', { name: CNH }));
    await user.click(titularidade);
    await user.click(screen.getByRole('checkbox', { name: COMPROVANTE }));
    await user.click(screen.getByRole('checkbox', { name: TERMO }));
    await user.click(screen.getByRole('radio', { name: APROVAR }));
    expect(botao().hasAttribute('disabled')).toBe(false);

    await user.click(titularidade);
    expect((titularidade as HTMLInputElement).checked).toBe(false);
    expect(botao().hasAttribute('disabled')).toBe(true);
  });

  it('com caução: a saída da simulação é escolhida com um clique e a anterior deixa de estar marcada', async () => {
    const user = userEvent.setup();
    preparar(comCaucao);
    const aprovar = await screen.findByRole('radio', { name: APROVAR });
    const recusar = screen.getByRole('radio', { name: /^Recusar$/ });
    await user.click(aprovar);
    expect((aprovar as HTMLInputElement).checked).toBe(true);
    await user.click(recusar);
    expect((recusar as HTMLInputElement).checked).toBe(true);
    expect((aprovar as HTMLInputElement).checked).toBe(false);
  });

  it('o grupo de atestados fica dentro de uma fieldset com legenda própria', async () => {
    preparar();
    const cnh = await screen.findByRole('checkbox', { name: CNH });
    const grupo = cnh.closest('fieldset');
    expect(grupo).not.toBeNull();
    expect(within(grupo as HTMLElement).getByText('Documentos apresentados pelo cliente')).toBeTruthy();
  });
});

describe('tela 16: iniciar a locação (clique até a API)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('(a) com o checklist incompleto, o botão está bloqueado e clicar não chama a API', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ idLocacao: 77 });
    preparar(contexto, mutateAsync);
    const user = userEvent.setup();
    await screen.findByRole('checkbox', { name: CNH });
    expect(botao().hasAttribute('disabled')).toBe(true);

    await user.click(botao());
    await user.click(screen.getByRole('checkbox', { name: CNH }));
    await user.click(screen.getByRole('checkbox', { name: COMPROVANTE }));
    expect(screen.getByText('2/3 confirmados')).toBeTruthy();
    expect(botao().hasAttribute('disabled')).toBe(true);
    await user.click(botao());

    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('(a) com caução exigida, os quatro atestados marcados e sem saída da simulação, o botão segue bloqueado e a API não é chamada', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ idLocacao: 77 });
    preparar(comCaucao, mutateAsync);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('checkbox', { name: CNH }));
    await user.click(screen.getByRole('checkbox', { name: TITULARIDADE }));
    await user.click(screen.getByRole('checkbox', { name: COMPROVANTE }));
    await user.click(screen.getByRole('checkbox', { name: TERMO }));
    expect(botao().hasAttribute('disabled')).toBe(true);
    await user.click(botao());

    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('(b) com o checklist completo, clicar chama a API de iniciar uma vez, com a reserva da rota', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ idLocacao: 77 });
    preparar(contexto, mutateAsync);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('checkbox', { name: CNH }));
    await user.click(screen.getByRole('checkbox', { name: COMPROVANTE }));
    await user.click(screen.getByRole('checkbox', { name: TERMO }));
    expect(botao().hasAttribute('disabled')).toBe(false);

    await user.click(botao());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    // Sem caução, a API recebe null (nenhum dado de cartão). A reserva é a da rota: o hook de abertura foi criado com ela.
    expect(mutateAsync).toHaveBeenCalledWith(null);
    expect(vi.mocked(useAbrirLocacao).mock.calls.at(-1)?.[0]).toBe(8);
  });

  it('(b) com a caução exigida e uma saída escolhida, a API é chamada uma vez com a saída enviada', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({ idLocacao: 77 });
    preparar(comCaucao, mutateAsync);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('checkbox', { name: CNH }));
    await user.click(screen.getByRole('checkbox', { name: TITULARIDADE }));
    await user.click(screen.getByRole('checkbox', { name: COMPROVANTE }));
    await user.click(screen.getByRole('checkbox', { name: TERMO }));
    await user.click(screen.getByRole('radio', { name: APROVAR }));
    expect(botao().hasAttribute('disabled')).toBe(false);

    await user.click(botao());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    // Saída "Aprovar": o token é "FAKE-" mais um valor aleatório, e os demais campos são os de dadosDaCaucaoParaAbrir
    // (bandeira da simulação, sem emissor nem dispositivo). Não é null: a caução vai junto com o POST.
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      caucaoTokenCartao: expect.stringMatching(/^FAKE-[0-9a-f]+$/),
      caucaoMetodoPagamentoId: dadosDaCaucaoParaAbrir('FAKE-x').caucaoMetodoPagamentoId,
      caucaoEmissorId: null,
      caucaoIdentificadorDispositivo: null,
    }));
    expect(mutateAsync.mock.calls[0]?.[0]).not.toBeNull();
    expect(vi.mocked(useAbrirLocacao).mock.calls.at(-1)?.[0]).toBe(8);
  });
});
