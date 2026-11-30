import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, useQuery } from '@tanstack/react-query';
import { listarAvariasPaginadas } from '@/api/avarias';
import { chaveAvarias, chaveAvariasPaginadas, useAvariasPaginadasVistoria } from './useAvariasVistoria';

const estado = vi.hoisted(() => ({ valor: undefined as unknown }));
vi.mock('react', async importar => ({
  ...await importar<typeof import('react')>(),
  useState: (inicial: unknown) => {
    if (estado.valor === undefined) estado.valor = inicial;
    return [estado.valor, (novo: unknown) => { estado.valor = novo; }];
  },
}));
vi.mock('@tanstack/react-query', async importar => ({ ...await importar<typeof import('@tanstack/react-query')>(), useQuery: vi.fn() }));
vi.mock('@/api/avarias', () => ({ listarAvarias: vi.fn(), listarAvariasPaginadas: vi.fn(), registrarAvaria: vi.fn(), enviarFotoAvaria: vi.fn() }));
vi.mock('@/api/veiculos', () => ({ buscarVeiculo: vi.fn() }));

describe('paginação das avarias: seleção e cache', () => {
  beforeEach(() => {
    vi.clearAllMocks(); estado.valor = undefined;
    vi.mocked(useQuery).mockReturnValue({ isPending: true, isError: false, isFetching: true, data: undefined } as never);
  });
  it('navegação consulta outra chave e outra página sem placeholder da anterior', () => {
    useAvariasPaginadasVistoria(2).aoMudarPagina(2);
    const atual = useAvariasPaginadasVistoria(2);
    expect(atual.pagina).toBe(2);
    const opcoes = vi.mocked(useQuery).mock.calls.at(-1)![0];
    expect(opcoes).toMatchObject({ queryKey: ['vistoria-avarias', 2, 'paginadas', 2, 20], retry: false });
    expect(opcoes.placeholderData).toBeUndefined();
    (opcoes.queryFn as () => unknown)();
    expect(listarAvariasPaginadas).toHaveBeenCalledWith(2, 2, 20);
  });
  it('troca de vistoria consulta a primeira página imediatamente e desabilita id nulo', () => {
    useAvariasPaginadasVistoria(2).aoMudarPagina(4);
    expect(useAvariasPaginadasVistoria(3).pagina).toBe(1);
    expect(vi.mocked(useQuery).mock.calls.at(-1)![0].queryKey).toEqual(chaveAvariasPaginadas(3, 1));
    useAvariasPaginadasVistoria(null);
    expect(vi.mocked(useQuery).mock.calls.at(-1)![0].enabled).toBe(false);
  });
  it.each([0, 21])('total reduzido a %s corrige página sem mostrar a resposta fora do limite', total => {
    useAvariasPaginadasVistoria(2).aoMudarPagina(4);
    vi.mocked(useQuery).mockReturnValueOnce({ isPending: false, isError: false, data: { itens: [], pagina: 4, tamanhoPagina: 20, total } } as never);
    const atual = useAvariasPaginadasVistoria(2);
    expect(atual.data).toBeUndefined(); expect(atual.isPending).toBe(true);
    const corrigida = total === 0 ? 1 : 2;
    const proxima = useAvariasPaginadasVistoria(2);
    expect(proxima.pagina).toBe(corrigida);
    expect(proxima.data).toBeUndefined();
    expect(proxima.isPending).toBe(true);
    expect(vi.mocked(useQuery).mock.calls.at(-1)![0].queryKey).toEqual(chaveAvariasPaginadas(2, corrigida));
    const dados = { itens: [], pagina: corrigida, tamanhoPagina: 20, total };
    vi.mocked(useQuery).mockReturnValue({ isPending: false, isError: false, data: dados } as never);
    const carregada = useAvariasPaginadasVistoria(2);
    expect(carregada.pagina).toBe(corrigida);
    expect(carregada.data).toBe(dados);
    expect(carregada.isPending).toBe(false);
  });
  it('falha na página com cache antigo não devolve seus itens como página válida', () => {
    vi.mocked(useQuery).mockReturnValue({ isPending: false, isError: true, data: { itens: ['antiga'], total: 1 } } as never);
    expect(useAvariasPaginadasVistoria(2).data).toBeUndefined();
  });
  it('prefixo legado invalida snapshot e todas as páginas, sem afetar outra vistoria', async () => {
    const cliente = new QueryClient();
    cliente.setQueryData(chaveAvarias(2), []);
    cliente.setQueryData(chaveAvariasPaginadas(2, 1), {});
    cliente.setQueryData(chaveAvariasPaginadas(2, 2), {});
    cliente.setQueryData(chaveAvariasPaginadas(3, 1), {});
    await cliente.invalidateQueries({ queryKey: chaveAvarias(2) });
    expect(cliente.getQueryCache().findAll({ queryKey: chaveAvarias(2) }).every(query => query.state.isInvalidated)).toBe(true);
    expect(cliente.getQueryState(chaveAvariasPaginadas(3, 1))?.isInvalidated).toBe(false);
    cliente.clear();
  });
});
