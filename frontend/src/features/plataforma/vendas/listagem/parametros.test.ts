import { describe, expect, it } from 'vitest';
import { montarFiltroLista } from '@/features/plataforma/compartilhado/parametrosListagem';
import type { FiltroPropostas, SituacaoPropostaCompra, SituacaoReserva } from '@/types/plataformaCompras';
import {
  FORMAS_VENDA,
  PARAMETRO_ESTAGIO,
  PARAMETRO_FORMA,
  PARAMETRO_PROPOSTA,
  PARAMETRO_VENDA,
  SITUACOES_PROPOSTA,
  ESTAGIOS_VENDA,
  lerEstadoVendas,
  montarFiltroVendas,
  temFiltroVendas,
  type EstadoVendas,
} from './parametros';

const SEM_FILTRO: EstadoVendas = {
  idLocadora: undefined,
  estagio: undefined,
  forma: undefined,
  de: undefined,
  ate: undefined,
  pagina: 1,
  idGaveta: null,
};

describe('vendas: leitura do endereço', () => {
  it('estágio e forma inválidos caem no padrão (todos)', () => {
    const busca = new URLSearchParams(`${PARAMETRO_ESTAGIO}=FECHADA&${PARAMETRO_FORMA}=PIX`);
    const estado = lerEstadoVendas(busca);
    expect(estado.estagio).toBeUndefined();
    expect(estado.forma).toBeUndefined();
  });

  it('estágio e forma válidos passam', () => {
    const busca = new URLSearchParams(`${PARAMETRO_ESTAGIO}=CONCLUIDA&${PARAMETRO_FORMA}=FINANCIAMENTO`);
    const estado = lerEstadoVendas(busca);
    expect(estado.estagio).toBe('CONCLUIDA');
    expect(estado.forma).toBe('FINANCIAMENTO');
  });

  it('período meio informado cai no padrão (sem datas)', () => {
    const estado = lerEstadoVendas(new URLSearchParams('de=2026-11-01'));
    expect(estado.de).toBeUndefined();
    expect(estado.ate).toBeUndefined();
  });

  it('página 0, 6 e texto caem na página 1; 5 passa', () => {
    expect(lerEstadoVendas(new URLSearchParams('pagina=0')).pagina).toBe(1);
    expect(lerEstadoVendas(new URLSearchParams('pagina=6')).pagina).toBe(1);
    expect(lerEstadoVendas(new URLSearchParams('pagina=abc')).pagina).toBe(1);
    expect(lerEstadoVendas(new URLSearchParams('pagina=5')).pagina).toBe(5);
  });

  it('gaveta fora da faixa não abre; id dentro da faixa abre', () => {
    expect(lerEstadoVendas(new URLSearchParams(`${PARAMETRO_VENDA}=0`)).idGaveta).toBeNull();
    expect(lerEstadoVendas(new URLSearchParams(`${PARAMETRO_VENDA}=2147483648`)).idGaveta).toBeNull();
    expect(lerEstadoVendas(new URLSearchParams(`${PARAMETRO_VENDA}=9`)).idGaveta).toBe(9);
  });

  it('a gaveta de proposta não vira gaveta de venda', () => {
    expect(lerEstadoVendas(new URLSearchParams(`${PARAMETRO_PROPOSTA}=9`)).idGaveta).toBeNull();
  });

  it('os valores de estágio, forma e situação são os das listas da aba', () => {
    expect(ESTAGIOS_VENDA).toEqual(['PENDENTE', 'EM_TRANSFERENCIA', 'CONCLUIDA']);
    expect(FORMAS_VENDA).toEqual(['A_VISTA', 'FINANCIAMENTO', 'CONSORCIO']);
    expect(SITUACOES_PROPOSTA).toEqual(['ENVIADA', 'ACEITA', 'RECUSADA', 'CANCELADA']);
  });
});

describe('vendas: montagem do filtro', () => {
  it('sem filtro, a lista de vendas só leva página e tamanho', () => {
    expect(montarFiltroVendas(SEM_FILTRO)).toEqual({ pagina: 1, tamanhoPagina: 20 });
  });

  it('estágio, forma e período entram no filtro de vendas', () => {
    const filtro = montarFiltroVendas({
      ...SEM_FILTRO,
      estagio: 'PENDENTE',
      forma: 'A_VISTA',
      de: '2026-11-01',
      ate: '2026-11-30',
      pagina: 2,
    });
    expect(filtro).toEqual({
      pagina: 2,
      tamanhoPagina: 20,
      estagio: 'PENDENTE',
      forma: 'A_VISTA',
      de: '2026-11-01',
      ate: '2026-11-30',
    });
  });

  it('o filtro de propostas leva a situação e nunca estágio ou forma', () => {
    const filtro: FiltroPropostas = montarFiltroLista<SituacaoPropostaCompra>({
      idLocadora: 3,
      situacao: 'CANCELADA',
      de: undefined,
      ate: undefined,
      pagina: 1,
      idGaveta: null,
    });
    expect(filtro).toEqual({ pagina: 1, tamanhoPagina: 20, idLocadora: 3, situacao: 'CANCELADA' });
  });

  it('a situação de reserva não entra no filtro de propostas: a tipagem recusa (ATIVA não é de proposta)', () => {
    // @ts-expect-error ATIVA é situação de reserva; o filtro de propostas não a aceita
    const errado: FiltroPropostas = montarFiltroLista<SituacaoReserva>({ ...SEM_FILTRO, situacao: 'ATIVA' });
    expect(errado.situacao).toBe('ATIVA');
  });

  it('propostas sem datas não manda de nem ate', () => {
    const filtro: FiltroPropostas = montarFiltroLista<SituacaoPropostaCompra>({ ...SEM_FILTRO, situacao: 'ENVIADA' });
    expect(filtro).not.toHaveProperty('de');
    expect(filtro).not.toHaveProperty('ate');
  });
});

describe('vendas: temFiltroVendas', () => {
  it('sem filtro é falso; cada filtro, sozinho, é verdadeiro', () => {
    expect(temFiltroVendas(SEM_FILTRO)).toBe(false);
    expect(temFiltroVendas({ ...SEM_FILTRO, idLocadora: 1 })).toBe(true);
    expect(temFiltroVendas({ ...SEM_FILTRO, estagio: 'CONCLUIDA' })).toBe(true);
    expect(temFiltroVendas({ ...SEM_FILTRO, forma: 'CONSORCIO' })).toBe(true);
    expect(temFiltroVendas({ ...SEM_FILTRO, ate: '2026-11-30' })).toBe(true);
  });

  it('página não conta como filtro', () => {
    expect(temFiltroVendas({ ...SEM_FILTRO, pagina: 4 })).toBe(false);
  });
});
