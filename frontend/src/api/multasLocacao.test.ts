import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './client';
import { buscarMultasLocacao, consultarMultasLocacao } from './multasLocacao';
import { ErroApi } from '@/types/api';

vi.mock('./client', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

describe('contrato RF24 de multas', () => {
  beforeEach(() => vi.clearAllMocks());
  it('consulta explicitamente com corpo vazio, sem placa nem datas, e impede cache HTTP', async () => {
    const resposta = { simulacao: true, quantidadeLancada: 0 };
    vi.mocked(api.post).mockResolvedValueOnce({ data: resposta });
    expect(await consultarMultasLocacao(42)).toBe(resposta);
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/api/locacoes/42/multas/consulta', {}, { headers: { 'Cache-Control': 'no-store' } });
    expect(api.get).not.toHaveBeenCalled();
  });
  it('pagina com padrão 20, máximo 100 e sinal de cancelamento', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 } });
    await buscarMultasLocacao(42);
    expect(api.get).toHaveBeenLastCalledWith('/api/locacoes/42/multas', { params: { pagina: 1, tamanhoPagina: 20 }, signal: undefined, headers: { 'Cache-Control': 'no-store' } });
    const signal = new AbortController().signal;
    await buscarMultasLocacao(42, 2, 200, signal);
    expect(api.get).toHaveBeenLastCalledWith('/api/locacoes/42/multas', { params: { pagina: 2, tamanhoPagina: 100 }, signal, headers: { 'Cache-Control': 'no-store' } });
  });
  it.each([0, 400, 401, 403, 404, 409, 502, 500])('propaga erro %s, sem confundir com histórico vazio ou repetir POST', async status => {
    const erro = new ErroApi({ status, mensagem: 'Falha na consulta.' });
    vi.mocked(api.get).mockRejectedValueOnce(erro);
    vi.mocked(api.post).mockRejectedValueOnce(erro);
    await expect(buscarMultasLocacao(42)).rejects.toBe(erro);
    await expect(consultarMultasLocacao(42)).rejects.toBe(erro);
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});
