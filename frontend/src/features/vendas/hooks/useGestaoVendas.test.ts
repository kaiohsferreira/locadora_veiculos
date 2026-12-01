import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MutationObserver, QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { alterarDocumentacaoVenda, efetivarVenda } from '@/api/gestaoVendas';
import { ErroApi } from '@/types/api';
import type { RespostaNegociacoes, ResumoNegociacoes, Venda } from '@/types/gestaoVendas';
import {
  chaveNegociacoes,
  chaveResumoNegociacoes,
  opcoesAlterarDocumentacaoVenda,
  opcoesEfetivarVenda,
} from './useGestaoVendas';

// Sem rede: a API vira dublê. O QueryClient e o MutationObserver são reais (rodam no Node, sem DOM).
vi.mock('@/api/gestaoVendas', () => ({
  efetivarVenda: vi.fn(),
  alterarDocumentacaoVenda: vi.fn(),
  listarNegociacoes: vi.fn(),
  buscarResumoNegociacoes: vi.fn(),
}));

const FILTRO = { pagina: 1, tamanhoPagina: 20 };
const PAGINA: RespostaNegociacoes = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 };
const RESUMO: ResumoNegociacoes = {
  propostasEmAberto: 2,
  valorPropostasEmAberto: 200000,
  valorPropostasEmAbertoStr: 'R$ 200.000,00',
  emTransferencia: 0,
  vendasNoMes: 1,
  veiculosAVenda: 3,
};
const ERRO_409 = new ErroApi({ status: 409, mensagem: 'Veículo já vendido.' });

/** Cliente com a lista e os cartões já em cache, como a tela deixa. */
function clienteComConsultas(): QueryClient {
  const cliente = new QueryClient();
  cliente.setQueryData(chaveNegociacoes(FILTRO), PAGINA);
  cliente.setQueryData(chaveResumoNegociacoes(), RESUMO);
  return cliente;
}

function invalidada(cliente: QueryClient, chave: QueryKey): boolean {
  return cliente.getQueryState(chave)?.isInvalidated === true;
}

describe('efetivar venda: a lista e os cartões são refeitos também no erro (T7, L5)', () => {
  beforeEach(() => vi.mocked(efetivarVenda).mockReset());

  it('erro 409 (proposta já vendida) invalida a lista e o resumo, sem a tela fazer nada', async () => {
    const cliente = clienteComConsultas();
    vi.mocked(efetivarVenda).mockRejectedValueOnce(ERRO_409);
    const observador = new MutationObserver(cliente, opcoesEfetivarVenda(cliente));

    await observador.mutate({ idPropostaCompra: 1, formaPagamento: 'A_VISTA', numeroNotaFiscal: null }).catch(() => undefined);

    expect(invalidada(cliente, chaveNegociacoes(FILTRO))).toBe(true);
    expect(invalidada(cliente, chaveResumoNegociacoes())).toBe(true);
  });

  it('sucesso também invalida a lista e o resumo', async () => {
    const cliente = clienteComConsultas();
    vi.mocked(efetivarVenda).mockResolvedValueOnce({} as Venda);
    const observador = new MutationObserver(cliente, opcoesEfetivarVenda(cliente));

    await observador.mutate({ idPropostaCompra: 1, formaPagamento: 'A_VISTA', numeroNotaFiscal: null });

    expect(invalidada(cliente, chaveNegociacoes(FILTRO))).toBe(true);
    expect(invalidada(cliente, chaveResumoNegociacoes())).toBe(true);
  });

  it('no erro, a promessa rejeita SEM esperar o refetch: a lista ativa nunca termina e o erro chega mesmo assim (F2)', async () => {
    const cliente = new QueryClient();
    const listaAtiva = new QueryObserver(cliente, { queryKey: chaveNegociacoes(FILTRO), queryFn: () => new Promise<RespostaNegociacoes>(() => undefined) });
    const desligar = listaAtiva.subscribe(() => undefined);
    vi.mocked(efetivarVenda).mockRejectedValueOnce(ERRO_409);
    const observador = new MutationObserver(cliente, opcoesEfetivarVenda(cliente));

    await expect(observador.mutate({ idPropostaCompra: 1, formaPagamento: 'A_VISTA', numeroNotaFiscal: null })).rejects.toBe(ERRO_409);
    expect(invalidada(cliente, chaveNegociacoes(FILTRO))).toBe(true);
    desligar();
  });

  it('no sucesso, a promessa só resolve depois que a lista ativa é refeita (a tela não fica com a lista velha)', async () => {
    const cliente = new QueryClient();
    let liberar: () => void = () => undefined;
    const aguardando = new Promise<RespostaNegociacoes>((resolver) => {
      liberar = () => resolver(PAGINA);
    });
    // A consulta ativa só resolve quando o teste libera: a invalidação do sucesso fica pendente até lá.
    const listaAtiva = new QueryObserver(cliente, { queryKey: chaveNegociacoes(FILTRO), queryFn: () => aguardando });
    const desligar = listaAtiva.subscribe(() => undefined);
    vi.mocked(efetivarVenda).mockResolvedValueOnce({} as Venda);
    const observador = new MutationObserver(cliente, opcoesEfetivarVenda(cliente));
    let concluiu = false;

    const mutacao = observador.mutate({ idPropostaCompra: 1, formaPagamento: 'A_VISTA', numeroNotaFiscal: null }).then(() => {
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

describe('avanço da documentação: a lista e o resumo são refeitos também no erro (T7, L5)', () => {
  beforeEach(() => vi.mocked(alterarDocumentacaoVenda).mockReset());

  it('erro 409 (passo fora de ordem) invalida a lista e o resumo', async () => {
    const cliente = clienteComConsultas();
    vi.mocked(alterarDocumentacaoVenda).mockRejectedValueOnce(new ErroApi({ status: 409, mensagem: 'Só avança um passo por vez.' }));
    const observador = new MutationObserver(cliente, opcoesAlterarDocumentacaoVenda(cliente));

    await observador.mutate({ idVenda: 5, statusDocumentacao: 'EM_TRANSFERENCIA' }).catch(() => undefined);

    expect(vi.mocked(alterarDocumentacaoVenda)).toHaveBeenCalledWith(5, 'EM_TRANSFERENCIA');
    expect(invalidada(cliente, chaveNegociacoes(FILTRO))).toBe(true);
    expect(invalidada(cliente, chaveResumoNegociacoes())).toBe(true);
  });

  it('sucesso também invalida', async () => {
    const cliente = clienteComConsultas();
    vi.mocked(alterarDocumentacaoVenda).mockResolvedValueOnce({} as Venda);
    const observador = new MutationObserver(cliente, opcoesAlterarDocumentacaoVenda(cliente));

    await observador.mutate({ idVenda: 5, statusDocumentacao: 'CONCLUIDA' });

    expect(invalidada(cliente, chaveNegociacoes(FILTRO))).toBe(true);
    expect(invalidada(cliente, chaveResumoNegociacoes())).toBe(true);
  });

  it('no erro, a promessa rejeita SEM esperar o refetch: a lista ativa nunca termina e o erro chega mesmo assim (F2)', async () => {
    const cliente = new QueryClient();
    const listaAtiva = new QueryObserver(cliente, { queryKey: chaveNegociacoes(FILTRO), queryFn: () => new Promise<RespostaNegociacoes>(() => undefined) });
    const desligar = listaAtiva.subscribe(() => undefined);
    const erro = new ErroApi({ status: 409, mensagem: 'Só avança um passo por vez.' });
    vi.mocked(alterarDocumentacaoVenda).mockRejectedValueOnce(erro);
    const observador = new MutationObserver(cliente, opcoesAlterarDocumentacaoVenda(cliente));

    await expect(observador.mutate({ idVenda: 5, statusDocumentacao: 'EM_TRANSFERENCIA' })).rejects.toBe(erro);
    expect(invalidada(cliente, chaveNegociacoes(FILTRO))).toBe(true);
    desligar();
  });
});
