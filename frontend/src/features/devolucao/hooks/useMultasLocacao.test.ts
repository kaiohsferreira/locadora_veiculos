import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type UseMutationOptions, type UseQueryOptions } from '@tanstack/react-query';
import { buscarMultasLocacao, consultarMultasLocacao } from '@/api/multasLocacao';
import type { ResultadoConsultaMultasLocacao } from '@/types/multasLocacao';
import { useMultasLocacao } from './useMultasLocacao';

let cliente: QueryClient;
let consulta: UseQueryOptions;
let mutacao: UseMutationOptions<ResultadoConsultaMultasLocacao, Error, void>;
const executar = vi.fn<() => Promise<ResultadoConsultaMultasLocacao>>();
vi.mock('react', async importar => {
  const real = await importar<typeof import('react')>();
  return { ...real, useRef: () => ({ current: false }) };
});
vi.mock('@tanstack/react-query', async importar => {
  const real = await importar<typeof import('@tanstack/react-query')>();
  return {
    ...real,
    useQueryClient: () => cliente,
    useQuery: (opcoes: typeof consulta) => { consulta = opcoes; return opcoes; },
    useMutation: (opcoes: typeof mutacao) => { mutacao = opcoes; return { mutateAsync: executar }; },
  };
});
vi.mock('@/api/multasLocacao', () => ({ buscarMultasLocacao: vi.fn(), consultarMultasLocacao: vi.fn(), TAMANHO_PAGINA_MULTAS: 20 }));

describe('hook isolado de multas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cliente = new QueryClient();
  });
  it('montar não consulta provedor, não repete automaticamente e isola página/locação', () => {
    useMultasLocacao(42, 2, true);
    expect(consulta.queryKey).toEqual(['multas-locacao', 42, 2]);
    expect(consulta.retry).toBe(false);
    expect(consulta.refetchOnWindowFocus).toBe(false);
    expect(consulta.refetchOnReconnect).toBe(false);
    expect(mutacao.retry).toBe(false);
    expect(consultarMultasLocacao).not.toHaveBeenCalled();
    expect(buscarMultasLocacao).not.toHaveBeenCalled();
    expect(executar).not.toHaveBeenCalled();
    useMultasLocacao(43, 1, false);
    expect(consulta.queryKey).toEqual(['multas-locacao', 43, 1]);
  });
  it('bloqueia clique duplo síncrono até terminar a requisição e permite nova consulta explícita', async () => {
    let terminar!: () => void;
    executar.mockImplementationOnce(() => new Promise(resolve => { terminar = () => resolve({} as ResultadoConsultaMultasLocacao); }));
    const hook = useMultasLocacao(42, 1, true);
    const primeira = hook.consultar();
    await hook.consultar();
    expect(executar).toHaveBeenCalledTimes(1);
    terminar();
    await primeira;
    executar.mockResolvedValueOnce({} as ResultadoConsultaMultasLocacao);
    await hook.consultar();
    expect(executar).toHaveBeenCalledTimes(2);
  });
  it('impede consulta sem permissão operacional, inclusive durante atualização', async () => {
    await useMultasLocacao(42, 1, false).consultar();
    expect(executar).not.toHaveBeenCalled();
  });
  it('libera trava após falha, sem repetir automaticamente', async () => {
    executar.mockRejectedValueOnce(new Error('Falha'));
    const hook = useMultasLocacao(42, 1, true);
    await hook.consultar();
    expect(executar).toHaveBeenCalledTimes(1);
    executar.mockResolvedValueOnce({} as ResultadoConsultaMultasLocacao);
    await hook.consultar();
    expect(executar).toHaveBeenCalledTimes(2);
  });
  it('recupera histórico após resposta ou falha sem invalidar fechamento, pagamentos ou apuração', async () => {
    const cancelar = vi.spyOn(cliente, 'cancelQueries').mockResolvedValue();
    const invalidar = vi.spyOn(cliente, 'invalidateQueries').mockResolvedValue();
    useMultasLocacao(42, 1, true);
    await mutacao.onSettled?.(undefined, new Error('Resposta perdida'), undefined, undefined, {} as never);
    expect(cancelar).toHaveBeenCalledExactlyOnceWith({ queryKey: ['multas-locacao', 42] });
    expect(invalidar).toHaveBeenCalledExactlyOnceWith({ queryKey: ['multas-locacao', 42] });
    expect(consultarMultasLocacao).not.toHaveBeenCalled();
  });
});
