import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './client';
import { buscarIndicadoresFinanceiros, listarTitulosFinanceiros, montarParametrosTitulosFinanceiros } from './painelFinanceiro';
import type { FiltroTitulosFinanceiros } from '@/types/painelFinanceiro';

// Sem rede: o cliente HTTP vira um dublê, e o teste confere só a URL e os parâmetros que cada função manda.
vi.mock('./client', () => ({ api: { get: vi.fn() } }));

const CAMINHO_INDICADORES = '/api/painel/financeiro';
const CAMINHO_TITULOS = '/api/painel/financeiro/titulos';
const FILTRO: FiltroTitulosFinanceiros = { aba: 'EM_ATRASO', pagina: 2, tamanhoPagina: 20 };

describe('buscarIndicadoresFinanceiros: idLocadora só quando existe', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({ data: {} });
  });

  it('sem locadora (quem não é da equipe): a chamada é a de sempre, só com o caminho', async () => {
    await buscarIndicadoresFinanceiros();

    expect(api.get).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.get).mock.calls[0]).toEqual([CAMINHO_INDICADORES]);
  });

  it('"Todas" (null) também não manda parâmetro nenhum', async () => {
    await buscarIndicadoresFinanceiros(null);

    expect(vi.mocked(api.get).mock.calls[0]).toEqual([CAMINHO_INDICADORES]);
  });

  it('uma locadora manda idLocadora na query', async () => {
    await buscarIndicadoresFinanceiros(2);

    expect(vi.mocked(api.get).mock.calls[0]).toEqual([CAMINHO_INDICADORES, { params: { idLocadora: 2 } }]);
  });
});

describe('listarTitulosFinanceiros: a query da tabela', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({ data: {} });
  });

  it('sem locadora, os parâmetros são só aba, página e tamanho (como hoje), sem idLocadora', async () => {
    await listarTitulosFinanceiros(FILTRO);

    expect(vi.mocked(api.get).mock.calls[0]).toEqual([
      CAMINHO_TITULOS,
      { params: { aba: 'EM_ATRASO', pagina: 2, tamanhoPagina: 20 } },
    ]);
    expect(montarParametrosTitulosFinanceiros(FILTRO)).not.toHaveProperty('idLocadora');
  });

  it('"Todas" (null) não manda idLocadora nem idLocadora vazio', () => {
    const parametros = montarParametrosTitulosFinanceiros({ ...FILTRO, idLocadora: null });

    expect(parametros).toEqual({ aba: 'EM_ATRASO', pagina: 2, tamanhoPagina: 20 });
    expect(parametros).not.toHaveProperty('idLocadora');
  });

  it('uma locadora manda o número na query, junto dos demais parâmetros', () => {
    expect(montarParametrosTitulosFinanceiros({ ...FILTRO, idLocadora: 7 })).toEqual({
      aba: 'EM_ATRASO',
      pagina: 2,
      tamanhoPagina: 20,
      idLocadora: 7,
    });
  });
});
