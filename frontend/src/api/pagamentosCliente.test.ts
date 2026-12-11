import { describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import {
  caminhoGerarPixMeuPagamento,
  gerarPixMeuPagamento,
  montarParametrosMeusPagamentos,
  montarParametrosResumoMeusPagamentos,
  obterResumoMeusPagamentos,
} from '@/api/pagamentosCliente';
import type { CobrancaPix, FiltroMeusPagamentos, ResumoMeusPagamentos } from '@/types/pagamentos';

// O cliente HTTP vira dublê: ele lê o navegador ao carregar, que não existe nos testes.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

const COBRANCA_PIX: CobrancaPix = {
  idPagamento: 77,
  forma: 'PIX',
  valor: 395.6,
  valorStr: 'R$ 395,60',
  qrCodeBase64: 'iVBORw0KGgo=',
  copiaECola: 'FAKE-COPIA-PAG-77',
  expiraEmStr: '20/11/2026 15:30:00',
  segundosParaExpirar: 900,
};

describe('POST /api/pagamentos/meus/{id}/pix (gerar ou reabrir o PIX do cliente)', () => {
  it('monta o caminho com o id da cobrança', () => {
    expect(caminhoGerarPixMeuPagamento(77)).toBe('/api/pagamentos/meus/77/pix');
  });

  it('chama a rota sem corpo: nenhum argumento além do caminho', () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: COBRANCA_PIX });
    return gerarPixMeuPagamento(77).then((cobranca) => {
      expect(api.post).toHaveBeenLastCalledWith('/api/pagamentos/meus/77/pix');
      expect(vi.mocked(api.post).mock.lastCall).toHaveLength(1);
      expect(cobranca).toEqual(COBRANCA_PIX);
    });
  });
});

describe('parâmetros de GET /api/pagamentos/meus', () => {
  it('manda aba, periodo, pagina e tamanhoPagina', () => {
    const filtro: FiltroMeusPagamentos = { aba: 'PENDENTES', periodo: 'SEIS_MESES', pagina: 2, tamanhoPagina: 10 };
    expect(montarParametrosMeusPagamentos(filtro)).toEqual({
      aba: 'PENDENTES',
      periodo: 'SEIS_MESES',
      pagina: 2,
      tamanhoPagina: 10,
    });
  });

  it('não manda busca nem campo fora do contrato', () => {
    const parametros = montarParametrosMeusPagamentos({
      aba: 'TODOS',
      periodo: 'TUDO',
      pagina: 1,
      tamanhoPagina: 10,
    });
    expect(Object.keys(parametros).sort()).toEqual(['aba', 'pagina', 'periodo', 'tamanhoPagina']);
  });
});

describe('parâmetros de GET /api/pagamentos/meus/resumo', () => {
  it('manda só o período', () => {
    expect(montarParametrosResumoMeusPagamentos('ANO_ATUAL')).toEqual({ periodo: 'ANO_ATUAL' });
  });
});

/** Os oito campos antigos do resumo; os campos de vencimento são acrescentados por cada caso. */
const RESUMO_ANTIGO: ResumoMeusPagamentos = {
  anoExercicio: 2026,
  totalLiquidadoAno: 4763.85,
  totalLiquidadoAnoStr: 'R$ 4.763,85',
  quantidadeQuitadasAno: 4,
  totalPendente: 395.6,
  totalPendenteStr: 'R$ 395,60',
  quantidadePendentes: 1,
  quantidadeAbaPendentes: 1,
  quantidadeAbaPagos: 4,
};

describe('GET /api/pagamentos/meus/resumo: campos de vencimento (aditivos)', () => {
  it('devolve os três campos de vencimento quando a API os manda', async () => {
    const comCampos: ResumoMeusPagamentos = {
      ...RESUMO_ANTIGO,
      proximoVencimento: '2026-12-12',
      proximoVencimentoStr: '12/12/2026',
      diasParaProximoVencimento: 1,
    };
    vi.mocked(api.get).mockResolvedValueOnce({ data: comCampos });

    const resumo = await obterResumoMeusPagamentos('TUDO');
    expect(resumo.proximoVencimento).toBe('2026-12-12');
    expect(resumo.proximoVencimentoStr).toBe('12/12/2026');
    expect(resumo.diasParaProximoVencimento).toBe(1);
    expect(resumo).toEqual(comCampos);
  });

  it('API antiga, sem os campos: a função devolve o resumo sem inventar vencimento', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: RESUMO_ANTIGO });

    const resumo = await obterResumoMeusPagamentos('TUDO');
    expect(resumo.proximoVencimento).toBeUndefined();
    expect(resumo.proximoVencimentoStr).toBeUndefined();
    expect(resumo.diasParaProximoVencimento).toBeUndefined();
    expect(resumo).toEqual(RESUMO_ANTIGO);
  });

  it('sem cobrança pendente, a API manda os campos nulos e a função devolve nulos', async () => {
    const semPendente: ResumoMeusPagamentos = {
      ...RESUMO_ANTIGO,
      quantidadePendentes: 0,
      totalPendente: 0,
      totalPendenteStr: 'R$ 0,00',
      proximoVencimento: null,
      proximoVencimentoStr: null,
      diasParaProximoVencimento: null,
    };
    vi.mocked(api.get).mockResolvedValueOnce({ data: semPendente });

    const resumo = await obterResumoMeusPagamentos('TUDO');
    expect(resumo.proximoVencimento).toBeNull();
    expect(resumo.proximoVencimentoStr).toBeNull();
    expect(resumo.diasParaProximoVencimento).toBeNull();
  });

  it('chama a rota do resumo só com o período', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: RESUMO_ANTIGO });
    await obterResumoMeusPagamentos('SEIS_MESES');
    expect(api.get).toHaveBeenLastCalledWith('/api/pagamentos/meus/resumo', { params: { periodo: 'SEIS_MESES' } });
  });
});
