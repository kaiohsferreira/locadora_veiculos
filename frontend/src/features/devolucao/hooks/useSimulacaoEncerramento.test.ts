import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UseQueryOptions } from '@tanstack/react-query';
import { api } from '@/api/client';
import { ErroApi } from '@/types/api';
import type { CalculoCobrancasExtras } from '@/types/cobrancasExtras';
import { useSimulacaoEncerramento } from './useSimulacaoEncerramento';

const capturado = vi.hoisted(() => ({
  opcoes: {} as UseQueryOptions<CalculoCobrancasExtras>,
  resultado: { data: undefined as CalculoCobrancasExtras | undefined, isFetching: false, isError: false },
}));
vi.mock('@tanstack/react-query', () => ({ useQuery: vi.fn(opcoes => { capturado.opcoes = opcoes; return capturado.resultado; }) }));
// Mantém o helper real de apuração para verificar também a distinção entre 404 e falhas.
vi.mock('@/api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

const signal = new AbortController().signal;
async function consultar() {
  const executar = capturado.opcoes.queryFn;
  if (typeof executar !== 'function') throw new Error('Consulta não configurada');
  return executar({ signal } as never);
}

describe('memória de cobranças no encerramento', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    capturado.resultado = { data: undefined, isFetching: false, isError: false };
    useSimulacaoEncerramento(42, 2, true);
  });

  it.each([0, 160])('usa o snapshot registrado com total %s sem consultar tarifas atuais', async total => {
    const calculo = { total, simulacao: false, provisorio: false, configuracao: { versao: 1 } };
    vi.mocked(api.get).mockResolvedValueOnce({ data: { calculo, total } });
    // Uma política editada produziria outro total se o POST fosse executado.
    vi.mocked(api.post).mockResolvedValueOnce({ data: { total: 999, configuracao: { versao: 2 } } });
    expect(await consultar()).toBe(calculo);
    expect(api.get).toHaveBeenCalledExactlyOnceWith('/api/locacoes/42/cobrancas-extras/apuracao', { signal });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('simula com corpo vazio somente depois do GET 404', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(new ErroApi({ status: 404, mensagem: 'Sem apuração' }));
    const previa = { total: 3, simulacao: true, provisorio: true };
    vi.mocked(api.post).mockResolvedValueOnce({ data: previa });
    expect(await consultar()).toBe(previa);
    expect(vi.mocked(api.get).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(api.post).mock.invocationCallOrder[0]);
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/api/locacoes/42/cobrancas-extras/simulacao', {});
  });

  it('simula quando o helper retorna ausência nula', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: null });
    const previa = { total: 0, simulacao: true, provisorio: true };
    vi.mocked(api.post).mockResolvedValueOnce({ data: previa });
    expect(await consultar()).toBe(previa);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it.each([0, 401, 403, 409, 500])('propaga falha %s do GET sem substituir o snapshot por cálculo atual', async status => {
    const erro = new ErroApi({ status, mensagem: 'Não foi possível consultar as cobranças.' });
    vi.mocked(api.get).mockRejectedValueOnce(erro);
    await expect(consultar()).rejects.toBe(erro);
    expect(api.post).not.toHaveBeenCalled();
    expect(capturado.opcoes.retry).toBe(false);
  });

  it('propaga falha da simulação e não repete o POST', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: null });
    const erro = new ErroApi({ status: 409, mensagem: 'Confira a configuração.' });
    vi.mocked(api.post).mockRejectedValueOnce(erro);
    await expect(consultar()).rejects.toBe(erro);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(capturado.opcoes.retry).toBe(false);
  });

  it.each([[null, true], [2, false]] as const)('não habilita consulta sem saída ou permissão (%s, %s)', (saida, habilitada) => {
    useSimulacaoEncerramento(42, saida, habilitada);
    expect(capturado.opcoes.enabled).toBe(false);
  });

  it.each(['isFetching', 'isError'] as const)('não entrega memória antiga a nenhum consumidor quando %s', estado => {
    const memoria = { total: 160, simulacao: false, provisorio: false } as CalculoCobrancasExtras;
    capturado.resultado = { data: memoria, isFetching: false, isError: false, [estado]: true };
    expect(useSimulacaoEncerramento(42, 2, true).data).toBeUndefined();
    // O cache permanece intacto para a recuperação; só a exibição é suspensa.
    expect(capturado.resultado.data).toBe(memoria);
  });

  it('entrega a memória após terminar a atualização com sucesso', () => {
    const memoria = { total: 0, simulacao: false, provisorio: false } as CalculoCobrancasExtras;
    capturado.resultado = { data: memoria, isFetching: false, isError: false };
    expect(useSimulacaoEncerramento(42, 2, true).data).toBe(memoria);
  });
});
