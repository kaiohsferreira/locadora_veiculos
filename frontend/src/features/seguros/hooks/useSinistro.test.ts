import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MutationObserver, QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { alterarStatusSinistro } from '@/api/sinistros';
import { ErroApi } from '@/types/api';
import type { Sinistro } from '@/types/sinistros';
import { chaveFamiliaSinistro, chaveListaSinistros, opcoesAlterarStatusSinistro } from './useSinistro';

// Sem rede: a API vira dublê. O QueryClient e o MutationObserver são reais (rodam no Node, sem DOM).
vi.mock('@/api/sinistros', () => ({
  alterarStatusSinistro: vi.fn(),
  buscarHistoricoSinistro: vi.fn(),
  buscarSinistro: vi.fn(),
  sincronizarSinistro: vi.fn(),
}));

const ID = 7;
const DETALHE: QueryKey = [...chaveFamiliaSinistro(ID), 'detalhe'];
const HISTORICO: QueryKey = [...chaveFamiliaSinistro(ID), 'historico'];
const LISTA: QueryKey = chaveListaSinistros();
const REQUISICAO = { status: 'APROVADO' as const, observacao: null };
const ERRO_409 = new ErroApi({ status: 409, mensagem: 'O sinistro foi alterado por outra pessoa ao mesmo tempo.' });

/** Cliente com o detalhe, a linha do tempo e a lista já em cache, como a tela deixa. */
function clienteComConsultas(): QueryClient {
  const cliente = new QueryClient();
  cliente.setQueryData(DETALHE, {} as Sinistro);
  cliente.setQueryData(HISTORICO, []);
  cliente.setQueryData(LISTA, []);
  return cliente;
}

function invalidada(cliente: QueryClient, chave: QueryKey): boolean {
  return cliente.getQueryState(chave)?.isInvalidated === true;
}

describe('mudar o status do sinistro: detalhe, linha do tempo e lista são refeitos (F2)', () => {
  beforeEach(() => vi.mocked(alterarStatusSinistro).mockReset());

  it('erro 409 (outra pessoa mudou antes) invalida o detalhe, a linha do tempo e a lista', async () => {
    const cliente = clienteComConsultas();
    vi.mocked(alterarStatusSinistro).mockRejectedValueOnce(ERRO_409);
    const observador = new MutationObserver(cliente, opcoesAlterarStatusSinistro(cliente, ID));

    await observador.mutate(REQUISICAO).catch(() => undefined);

    expect(vi.mocked(alterarStatusSinistro)).toHaveBeenCalledWith(ID, REQUISICAO);
    expect(invalidada(cliente, DETALHE)).toBe(true);
    expect(invalidada(cliente, HISTORICO)).toBe(true);
    expect(invalidada(cliente, LISTA)).toBe(true);
  });

  it('sucesso também invalida o detalhe, a linha do tempo e a lista', async () => {
    const cliente = clienteComConsultas();
    vi.mocked(alterarStatusSinistro).mockResolvedValueOnce({} as Sinistro);
    const observador = new MutationObserver(cliente, opcoesAlterarStatusSinistro(cliente, ID));

    await observador.mutate(REQUISICAO);

    expect(invalidada(cliente, DETALHE)).toBe(true);
    expect(invalidada(cliente, HISTORICO)).toBe(true);
    expect(invalidada(cliente, LISTA)).toBe(true);
  });

  it('no erro, a promessa rejeita SEM esperar o refetch: a consulta ativa nunca termina e o erro chega mesmo assim', async () => {
    const cliente = new QueryClient();
    // Consulta ativa (com observador) cujo refetch nunca resolve: se a mutação esperasse, nunca rejeitaria.
    const consultaAtiva = new QueryObserver(cliente, { queryKey: DETALHE, queryFn: () => new Promise<Sinistro>(() => undefined) });
    const desligar = consultaAtiva.subscribe(() => undefined);
    vi.mocked(alterarStatusSinistro).mockRejectedValueOnce(ERRO_409);
    const observador = new MutationObserver(cliente, opcoesAlterarStatusSinistro(cliente, ID));

    await expect(observador.mutate(REQUISICAO)).rejects.toBe(ERRO_409);
    expect(invalidada(cliente, DETALHE)).toBe(true);
    desligar();
  });

  it('no sucesso, a promessa só resolve depois que o detalhe ativo é refeito (a tela não fica com dado velho)', async () => {
    const cliente = new QueryClient();
    let liberar: () => void = () => undefined;
    const aguardando = new Promise<Sinistro>((resolver) => {
      liberar = () => resolver({} as Sinistro);
    });
    // A consulta ativa só resolve quando o teste libera: a invalidação do sucesso fica pendente até lá.
    const consultaAtiva = new QueryObserver(cliente, { queryKey: DETALHE, queryFn: () => aguardando });
    const desligar = consultaAtiva.subscribe(() => undefined);
    vi.mocked(alterarStatusSinistro).mockResolvedValueOnce({} as Sinistro);
    const observador = new MutationObserver(cliente, opcoesAlterarStatusSinistro(cliente, ID));
    let concluiu = false;

    const mutacao = observador.mutate(REQUISICAO).then(() => {
      concluiu = true;
    });
    await new Promise((resolver) => setTimeout(resolver, 0));

    expect(concluiu).toBe(false);
    liberar();
    await mutacao;
    expect(concluiu).toBe(true);
    desligar();
  });
});
