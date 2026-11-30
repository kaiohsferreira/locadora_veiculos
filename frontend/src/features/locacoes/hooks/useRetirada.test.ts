vi.mock('@/lib/sessao', () => ({ obterUsuarioSessao: vi.fn() }));
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MutationObserver, QueryClient, QueryObserver, onlineManager } from '@tanstack/react-query';
import { abrirLocacao, buscarContextoRetirada } from '@/api/locacoes';
import { ErroApi } from '@/types/api';
import type { DadosCaucaoAbertura } from '@/types/retirada';
import { chaveRetirada, opcoesAbrirLocacao, opcoesRetirada } from './useRetirada';
import { chaveRetiradasDeHoje } from './chavesPainelOperacional';
import { contextoRetiradaComCaucaoTeste, contextoRetiradaTeste as contexto } from '../retirada/contextoRetirada.fixture';
vi.mock('@/api/locacoes', () => ({ abrirLocacao: vi.fn(), buscarContextoRetirada: vi.fn() }));

const CAUCAO: DadosCaucaoAbertura = {
  caucaoTokenCartao: 'FAKE-0123456789abcdef0123456789abcdef',
  caucaoMetodoPagamentoId: 'visa',
  caucaoEmissorId: null,
  caucaoIdentificadorDispositivo: null,
};

describe('consultas da retirada', () => {
  beforeEach(() => vi.clearAllMocks());
  it('id inválido não consulta', () => {
    const cliente = new QueryClient();
    const consulta = new QueryObserver(cliente, opcoesRetirada(null));
    const parar = consulta.subscribe(() => {});
    expect(buscarContextoRetirada).not.toHaveBeenCalled();
    parar(); cliente.clear();
  });
  it('sucesso memoriza locação sem afetar cache da vistoria', async () => {
    const cliente = new QueryClient();
    cliente.setQueryData(chaveRetirada(8), contexto);
    cliente.setQueryData(['vistoria-entrada', 42], { preservado: true });
    vi.mocked(abrirLocacao).mockResolvedValueOnce({ idLocacao: 42, idReserva: 8, kmSaida: 12000, status: 'EM_ANDAMENTO' });
    await new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8)).mutate(null);
    expect(cliente.getQueryData(chaveRetirada(8))).toEqual({ ...contexto, idLocacaoExistente: 42 });
    expect(cliente.getQueryData(['vistoria-entrada', 42])).toEqual({ preservado: true });
    cliente.clear();
  });
  it('sem caução, a mutação abre só com a reserva', async () => {
    const cliente = new QueryClient();
    vi.mocked(abrirLocacao).mockResolvedValueOnce({ idLocacao: 42, idReserva: 8, kmSaida: 12000, status: 'EM_ANDAMENTO' });
    await new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8)).mutate(null);
    expect(abrirLocacao).toHaveBeenCalledWith({ idReserva: 8 });
    cliente.clear();
  });
  it('com caução, a mutação repassa os campos do cartão como vieram', async () => {
    const cliente = new QueryClient();
    cliente.setQueryData(chaveRetirada(8), contextoRetiradaComCaucaoTeste);
    vi.mocked(abrirLocacao).mockResolvedValueOnce({ idLocacao: 42, idReserva: 8, kmSaida: 12000, status: 'EM_ANDAMENTO' });
    await new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8)).mutate(CAUCAO);
    expect(abrirLocacao).toHaveBeenCalledTimes(1);
    expect(abrirLocacao).toHaveBeenCalledWith({ idReserva: 8, caucao: CAUCAO });
    expect(cliente.getQueryData(chaveRetirada(8))).toEqual({ ...contextoRetiradaComCaucaoTeste, idLocacaoExistente: 42 });
    cliente.clear();
  });
  it('sucesso invalida a lista de retiradas de hoje (família do painel operacional) e as reservas', async () => {
    const cliente = new QueryClient();
    cliente.setQueryData(chaveRetirada(8), contexto);
    cliente.setQueryData(chaveRetiradasDeHoje(), { retiradas: [] });
    cliente.setQueryData(['reservas'], { lista: [] });
    vi.mocked(abrirLocacao).mockResolvedValueOnce({ idLocacao: 42, idReserva: 8, kmSaida: 12000, status: 'EM_ANDAMENTO' });
    await new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8)).mutate(null);
    expect(cliente.getQueryState(chaveRetiradasDeHoje())?.isInvalidated).toBe(true);
    expect(cliente.getQueryState(['reservas'])?.isInvalidated).toBe(true);
    cliente.clear();
  });
  it.each([0, 409])('falha %s refaz contexto e recupera abertura existente sem repetir POST', async (status) => {
    const cliente = new QueryClient();
    vi.mocked(buscarContextoRetirada).mockResolvedValue(contexto);
    const consulta = new QueryObserver(cliente, opcoesRetirada(8));
    const parar = consulta.subscribe(() => {});
    await consulta.refetch();
    vi.mocked(buscarContextoRetirada).mockResolvedValue({ ...contexto, idLocacaoExistente: 42 });
    const erro = new ErroApi({ status, mensagem: 'Não foi possível confirmar.' });
    vi.mocked(abrirLocacao).mockRejectedValueOnce(erro);
    await expect(new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8)).mutate(null)).rejects.toBe(erro);
    expect(abrirLocacao).toHaveBeenCalledTimes(1);
    expect(cliente.getQueryData(chaveRetirada(8))).toEqual({ ...contexto, idLocacaoExistente: 42 });
    parar(); cliente.clear();
  });
  it.each([0, 409, 429, 502, 504])('com caução, falha %s refaz o contexto e não repete o POST', async (status) => {
    const cliente = new QueryClient();
    vi.mocked(buscarContextoRetirada).mockResolvedValue(contextoRetiradaComCaucaoTeste);
    const consulta = new QueryObserver(cliente, opcoesRetirada(8));
    const parar = consulta.subscribe(() => {});
    await consulta.refetch();
    expect(buscarContextoRetirada).toHaveBeenCalledTimes(1);
    const erro = new ErroApi({ status, mensagem: 'Não foi possível confirmar.' });
    vi.mocked(abrirLocacao).mockRejectedValueOnce(erro);
    await expect(new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8)).mutate(CAUCAO)).rejects.toBe(erro);
    expect(abrirLocacao).toHaveBeenCalledTimes(1);
    expect(abrirLocacao).toHaveBeenCalledWith({ idReserva: 8, caucao: CAUCAO });
    expect(buscarContextoRetirada).toHaveBeenCalledTimes(2);
    parar(); cliente.clear();
  });
});

describe('abertura explícita sem fila offline', () => {
  it('offline falha agora e reconnect não repete automaticamente POST', async () => {
    const cliente = new QueryClient();
    onlineManager.setOnline(false);
    vi.mocked(abrirLocacao).mockRejectedValueOnce(new ErroApi({ status: 0, mensagem: 'Sem conexão.' }));
    try {
      const observer = new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8));
      await expect(observer.mutate(CAUCAO)).rejects.toBeInstanceOf(ErroApi);
      expect(observer.getCurrentResult().isPaused).toBe(false);
      const chamadas = vi.mocked(abrirLocacao).mock.calls.length;
      onlineManager.setOnline(true);
      await Promise.resolve();
      expect(abrirLocacao).toHaveBeenCalledTimes(chamadas);
    } finally { onlineManager.setOnline(true); cliente.clear(); }
  });
  it('resposta antiga não atualiza cache de retirada depois de perder o vínculo', async () => {
    const cliente = new QueryClient();
    cliente.setQueryData(chaveRetirada(8), contexto);
    let vigente = true;
    let concluir: ((locacao: Awaited<ReturnType<typeof abrirLocacao>>) => void) | undefined;
    vi.mocked(abrirLocacao).mockImplementationOnce(() => new Promise((resolve) => { concluir = resolve; }));
    const pendente = new MutationObserver(cliente, opcoesAbrirLocacao(cliente, 8, () => vigente)).mutate(CAUCAO);
    await vi.waitFor(() => expect(concluir).toBeTypeOf('function'));
    vigente = false;
    concluir?.({ idLocacao: 42, idReserva: 8, kmSaida: 12000, status: 'EM_ANDAMENTO' });
    await pendente;
    expect(cliente.getQueryData(chaveRetirada(8))).toBe(contexto);
    cliente.clear();
  });
});
