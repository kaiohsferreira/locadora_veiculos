import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver, useQuery, type MutationObserverOptions } from '@tanstack/react-query';
import { assinarContratoLocacao, buscarContratoLocacao } from '@/api/contratoLocacao';
import { ErroApi } from '@/types/api';
import type { AssinarContratoLocacao, ContratoLocacao } from '@/types/contratoLocacao';
import { chaveContratoLocacao, useAssinarContratoLocacao, useContratoLocacao } from './useContratoLocacao';
import { CONTRATO_PENDENTE } from './contratoLocacao.fixture';

interface ContextoAssinatura {
  token: string | null;
}

const estado = vi.hoisted(() => ({ token: 'sessao-a' as string | null, cliente: null as QueryClient | null }));
vi.mock('@/lib/sessao', () => ({ obterToken: () => estado.token }));
vi.mock('@/api/contratoLocacao', () => ({ assinarContratoLocacao: vi.fn(), buscarContratoLocacao: vi.fn() }));
vi.mock('@tanstack/react-query', async importar => {
  const real = await importar<typeof import('@tanstack/react-query')>();
  return {
    ...real,
    useQueryClient: () => estado.cliente,
    useQuery: vi.fn(),
    // Executa o ciclo real da mutation sem introduzir um renderizador de DOM.
    useMutation: (opcoes: MutationObserverOptions<ContratoLocacao, Error, AssinarContratoLocacao, ContextoAssinatura>) => {
      const observador = new real.MutationObserver(estado.cliente!, opcoes);
      return { mutateAsync: observador.mutate.bind(observador) };
    },
  };
});

function pendente<T>() {
  let resolver!: (valor: T) => void;
  let rejeitar!: (erro: Error) => void;
  const promessa = new Promise<T>((resolve, reject) => { resolver = resolve; rejeitar = reject; });
  return { promessa, resolver, rejeitar };
}

const dados: AssinarContratoLocacao = {
  hashDocumentoEsperadoSha256: 'b'.repeat(64), nomeAssinante: 'Cliente A', assinaturaPngBase64: 'png', aceiteCondicoesGerais: true, aceitePoliticaCombustivel: true,
};
const contrato = { situacao: 'ASSINADO' } as ContratoLocacao;

function assinatura(id: number) {
  // oxlint-disable-next-line react-hooks/rules-of-hooks -- Os adaptadores dos hooks estão simulados; MutationObserver executa o ciclo real.
  return useAssinarContratoLocacao(id);
}

describe('assinatura: cache pertence à sessão que iniciou a operação', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    estado.token = 'sessao-a';
    estado.cliente = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } });
  });

  it.each(['sessao-a', null])('atualiza somente o contrato da mesma sessão (%s)', async token => {
    estado.token = token;
    vi.mocked(assinarContratoLocacao).mockResolvedValueOnce(contrato);
    const cancelar = vi.spyOn(estado.cliente!, 'cancelQueries');
    await assinatura(21).mutateAsync(dados);
    expect(assinarContratoLocacao).toHaveBeenCalledExactlyOnceWith(21, dados);
    expect(cancelar).toHaveBeenCalledExactlyOnceWith({ queryKey: chaveContratoLocacao(21) });
    expect(estado.cliente!.getQueryData(chaveContratoLocacao(21))).toBe(contrato);
    expect(estado.cliente!.getQueryData(chaveContratoLocacao(22))).toBeUndefined();
  });

  it.each(['sessao-b', null])('resposta antiga não cancela nem preenche cache após sessão virar %s', async token => {
    const resposta = pendente<ContratoLocacao>();
    vi.mocked(assinarContratoLocacao).mockReturnValueOnce(resposta.promessa);
    const cancelar = vi.spyOn(estado.cliente!, 'cancelQueries');
    const gravar = vi.spyOn(estado.cliente!, 'setQueryData');
    const envio = assinatura(21).mutateAsync(dados);
    await vi.waitFor(() => expect(assinarContratoLocacao).toHaveBeenCalledTimes(1));
    estado.cliente!.clear();
    estado.token = token;
    resposta.resolver(contrato);
    await envio;
    expect(cancelar).not.toHaveBeenCalled();
    expect(gravar).not.toHaveBeenCalled();
    expect(estado.cliente!.getQueryData(chaveContratoLocacao(21))).toBeUndefined();
  });

  it('reconfere a sessão quando cancelQueries termina', async () => {
    vi.mocked(assinarContratoLocacao).mockResolvedValueOnce(contrato);
    const cancelamento = pendente<void>();
    const cancelar = vi.spyOn(estado.cliente!, 'cancelQueries').mockReturnValueOnce(cancelamento.promessa);
    const gravar = vi.spyOn(estado.cliente!, 'setQueryData');
    const envio = assinatura(21).mutateAsync(dados);
    await vi.waitFor(() => expect(cancelar).toHaveBeenCalledTimes(1));
    estado.token = 'sessao-b';
    estado.cliente!.clear();
    cancelamento.resolver();
    await envio;
    expect(gravar).not.toHaveBeenCalled();
  });

  it.each([false, true])('409 descarta minuta somente enquanto a sessão permanece igual (troca=%s)', async troca => {
    const resposta = pendente<ContratoLocacao>();
    vi.mocked(assinarContratoLocacao).mockReturnValueOnce(resposta.promessa);
    const invalidar = vi.spyOn(estado.cliente!, 'resetQueries');
    const envio = assinatura(21).mutateAsync(dados);
    const resultado = expect(envio).rejects.toMatchObject({ status: 409 });
    await vi.waitFor(() => expect(assinarContratoLocacao).toHaveBeenCalledTimes(1));
    if (troca) estado.token = 'sessao-b';
    resposta.rejeitar(new ErroApi({ status: 409, mensagem: 'Contrato já assinado.' }));
    await resultado;
    if (troca) expect(invalidar).not.toHaveBeenCalled();
    else expect(invalidar).toHaveBeenCalledExactlyOnceWith({ queryKey: chaveContratoLocacao(21), exact: true });
  });

  it('mantém o AbortSignal da consulta GET', async () => {
    // oxlint-disable-next-line react-hooks/rules-of-hooks -- useQuery está simulado para inspecionar e executar a função da consulta.
    useContratoLocacao(21);
    const opcoes = vi.mocked(useQuery).mock.calls[0][0];
    const controle = new AbortController();
    expect(opcoes.queryKey).toEqual(chaveContratoLocacao(21));
    expect(opcoes.queryFn).toBeTypeOf('function');
    if (typeof opcoes.queryFn !== 'function') throw new Error('Consulta sem função.');
    await opcoes.queryFn({ signal: controle.signal, queryKey: opcoes.queryKey, client: estado.cliente!, meta: undefined });
    expect(buscarContratoLocacao).toHaveBeenCalledExactlyOnceWith(21, controle.signal);
  });

  it('409 descarta o documento recusado mesmo se a nova consulta falhar, sem repetir o POST', async () => {
    const cliente = estado.cliente!;
    cliente.setQueryData(chaveContratoLocacao(21), CONTRATO_PENDENTE);
    cliente.setQueryData(chaveContratoLocacao(22), CONTRATO_PENDENTE);
    const recarregar = vi.fn().mockRejectedValue(new ErroApi({ status: 500, mensagem: 'Não foi possível atualizar.' }));
    const observador = new QueryObserver<ContratoLocacao>(cliente, {
      queryKey: chaveContratoLocacao(21), queryFn: recarregar, retry: false, staleTime: Infinity,
    });
    const estados: Array<ContratoLocacao | undefined> = [];
    const sair = observador.subscribe(atual => { estados.push(atual.data); });
    vi.mocked(assinarContratoLocacao).mockRejectedValueOnce(new ErroApi({ status: 409, mensagem: 'Confira o novo contrato.' }));
    try {
      await expect(assinatura(21).mutateAsync(dados)).rejects.toMatchObject({ status: 409 });
      await vi.waitFor(() => expect(observador.getCurrentResult().isError).toBe(true));
      expect(estados[0]).toBeUndefined();
      expect(observador.getCurrentResult().data).toBeUndefined();
      expect(cliente.getQueryData(chaveContratoLocacao(21))).toBeUndefined();
      expect(cliente.getQueryData(chaveContratoLocacao(22))).toBe(CONTRATO_PENDENTE);
      expect(assinarContratoLocacao).toHaveBeenCalledTimes(1);
      expect(recarregar).toHaveBeenCalledTimes(1);
    } finally { sair(); }
  });

  it('409 só torna disponível o contrato novamente após uma nova leitura válida', async () => {
    const cliente = estado.cliente!;
    cliente.setQueryData(chaveContratoLocacao(21), CONTRATO_PENDENTE);
    const resposta = pendente<ContratoLocacao>();
    const observador = new QueryObserver<ContratoLocacao>(cliente, {
      queryKey: chaveContratoLocacao(21), queryFn: () => resposta.promessa, retry: false, staleTime: Infinity,
    });
    const sair = observador.subscribe(() => undefined);
    vi.mocked(assinarContratoLocacao).mockRejectedValueOnce(new ErroApi({ status: 409, mensagem: 'Confira o novo contrato.' }));
    const envio = assinatura(21).mutateAsync(dados);
    const resultado = expect(envio).rejects.toMatchObject({ status: 409 });
    try {
      await vi.waitFor(() => expect(observador.getCurrentResult().isPending).toBe(true));
      expect(observador.getCurrentResult().data).toBeUndefined();
      const novo = { ...CONTRATO_PENDENTE, hashDocumentoPendenteSha256: 'c'.repeat(64) };
      resposta.resolver(novo);
      await resultado;
      expect(observador.getCurrentResult().data).toEqual(novo);
      expect(assinarContratoLocacao).toHaveBeenCalledTimes(1);
    } finally { sair(); }
  });
});

