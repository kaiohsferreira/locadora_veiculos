import { describe, expect, it } from 'vitest';
import { lerEstadoListagem, PARAMETRO_ATE, PARAMETRO_DE } from '@/features/plataforma/compartilhado/parametrosListagem';
import { PARAMETRO_LOCACAO, PARAMETRO_RESERVA, SITUACOES_LOCACAO, SITUACOES_RESERVA } from '@/features/plataforma/alugueis/listagem/parametros';
import { lerEstadoVendas, PARAMETRO_PROPOSTA, SITUACOES_PROPOSTA } from '@/features/plataforma/vendas/listagem/parametros';
import { PARAMETRO_URL_SITUACAO, situacaoDaUrl } from '@/features/plataforma/locadoras/listagem/parametros';
import {
  destinoLocacoes,
  destinoLocadoras,
  destinoPropostas,
  destinoReservas,
  destinoVendas,
  lerPeriodoVisao,
  montarEnderecoLista,
} from './visaoGeralParametros';

const PERIODO = { de: '2026-11-03', ate: '2026-12-02' };

/** Lê o endereço que a visão monta, como o navegador o recebe (caminho com query). */
function buscaDo(link: string): URLSearchParams {
  return new URL(link, 'http://localhost').searchParams;
}

describe('ida e volta: a lista de destino lê exatamente o que a visão montou', () => {
  it('agora: reservas ATIVA e CONFIRMADA sem datas', () => {
    const ativa = lerEstadoListagem(buscaDo(destinoReservas('ATIVA')), SITUACOES_RESERVA, PARAMETRO_RESERVA);
    const confirmada = lerEstadoListagem(buscaDo(destinoReservas('CONFIRMADA')), SITUACOES_RESERVA, PARAMETRO_RESERVA);
    expect(ativa).toMatchObject({ situacao: 'ATIVA', de: undefined, ate: undefined });
    expect(confirmada).toMatchObject({ situacao: 'CONFIRMADA', de: undefined, ate: undefined });
  });

  it('agora: locações EM_ANDAMENTO e ATRASADA sem datas', () => {
    const emAndamento = lerEstadoListagem(buscaDo(destinoLocacoes('EM_ANDAMENTO')), SITUACOES_LOCACAO, PARAMETRO_LOCACAO);
    const atrasadas = lerEstadoListagem(buscaDo(destinoLocacoes('ATRASADA')), SITUACOES_LOCACAO, PARAMETRO_LOCACAO);
    expect(emAndamento).toMatchObject({ situacao: 'EM_ANDAMENTO', de: undefined, ate: undefined });
    expect(atrasadas).toMatchObject({ situacao: 'ATRASADA', de: undefined, ate: undefined });
  });

  it('agora: propostas ENVIADA sem datas', () => {
    const enviadas = lerEstadoListagem(buscaDo(destinoPropostas('ENVIADA')), SITUACOES_PROPOSTA, PARAMETRO_PROPOSTA);
    expect(enviadas).toMatchObject({ situacao: 'ENVIADA', de: undefined, ate: undefined });
  });

  it('agora: locadoras ATIVAS e DESATIVADAS pela situação do endereço', () => {
    expect(situacaoDaUrl(buscaDo(destinoLocadoras('ATIVAS')).get(PARAMETRO_URL_SITUACAO))).toBe('ATIVAS');
    expect(situacaoDaUrl(buscaDo(destinoLocadoras('DESATIVADAS')).get(PARAMETRO_URL_SITUACAO))).toBe('DESATIVADAS');
  });

  it('no período: cada situação de reserva leva a situação e as datas aplicadas', () => {
    const lida = lerEstadoListagem(buscaDo(destinoReservas('CANCELADA', PERIODO)), SITUACOES_RESERVA, PARAMETRO_RESERVA);
    expect(lida).toMatchObject({ situacao: 'CANCELADA', de: PERIODO.de, ate: PERIODO.ate });
  });

  it('no período: o total de locações leva só as datas (lista "todas")', () => {
    const lida = lerEstadoListagem(buscaDo(destinoLocacoes(undefined, PERIODO)), SITUACOES_LOCACAO, PARAMETRO_LOCACAO);
    expect(lida).toMatchObject({ situacao: undefined, de: PERIODO.de, ate: PERIODO.ate });
  });

  it('no período: a locação atrasada leva ATRASADA e as datas', () => {
    const lida = lerEstadoListagem(buscaDo(destinoLocacoes('ATRASADA', PERIODO)), SITUACOES_LOCACAO, PARAMETRO_LOCACAO);
    expect(lida).toMatchObject({ situacao: 'ATRASADA', de: PERIODO.de, ate: PERIODO.ate });
  });

  it('no período: cada estágio de venda leva o estágio e as datas; o total leva só as datas', () => {
    const concluida = lerEstadoVendas(buscaDo(destinoVendas('CONCLUIDA', PERIODO)));
    const total = lerEstadoVendas(buscaDo(destinoVendas(undefined, PERIODO)));
    expect(concluida).toMatchObject({ estagio: 'CONCLUIDA', de: PERIODO.de, ate: PERIODO.ate });
    expect(total).toMatchObject({ estagio: undefined, de: PERIODO.de, ate: PERIODO.ate });
  });

  it('no período: cada situação de proposta leva a situação e as datas', () => {
    const recusada = lerEstadoListagem(buscaDo(destinoPropostas('RECUSADA', PERIODO)), SITUACOES_PROPOSTA, PARAMETRO_PROPOSTA);
    expect(recusada).toMatchObject({ situacao: 'RECUSADA', de: PERIODO.de, ate: PERIODO.ate });
  });
});

describe('montagem exata dos endereços', () => {
  it('a seção Agora nunca leva datas', () => {
    expect(destinoReservas('ATIVA')).not.toMatch(/[?&](de|ate)=/);
    expect(destinoLocacoes('EM_ANDAMENTO')).not.toMatch(/[?&](de|ate)=/);
    expect(destinoPropostas('ENVIADA')).not.toMatch(/[?&](de|ate)=/);
    expect(destinoLocadoras('ATIVAS')).not.toMatch(/[?&](de|ate)=/);
  });

  it('a ordem dos parâmetros é a da lista: situação e depois as datas', () => {
    expect(destinoLocacoes('ATRASADA', PERIODO)).toBe(
      '/back-office/plataforma/alugueis/locacoes?situacao=ATRASADA&de=2026-11-03&ate=2026-12-02',
    );
    expect(destinoVendas('PENDENTE', PERIODO)).toBe(
      '/back-office/plataforma/vendas/seminovos?estagio=PENDENTE&de=2026-11-03&ate=2026-12-02',
    );
    expect(destinoLocadoras('DESATIVADAS')).toBe('/back-office/plataforma/locadoras?situacao=DESATIVADAS');
  });

  it('montarEnderecoLista sem parâmetros devolve só o caminho', () => {
    expect(montarEnderecoLista('/x', {})).toBe('/x');
    expect(montarEnderecoLista('/x', { situacao: undefined, de: undefined })).toBe('/x');
  });
});

describe('ida e volta de todas as situações e estágios, com e sem período', () => {
  const lerReservas = (link: string) => lerEstadoListagem(buscaDo(link), SITUACOES_RESERVA, PARAMETRO_RESERVA);
  const lerLocacoes = (link: string) => lerEstadoListagem(buscaDo(link), SITUACOES_LOCACAO, PARAMETRO_LOCACAO);
  const lerPropostas = (link: string) => lerEstadoListagem(buscaDo(link), SITUACOES_PROPOSTA, PARAMETRO_PROPOSTA);

  it.each(['ATIVA', 'CONFIRMADA', 'CANCELADA', 'CONCLUIDA'] as const)('reserva %s', (situacao) => {
    expect(lerReservas(destinoReservas(situacao))).toMatchObject({ situacao, de: undefined, ate: undefined });
    expect(lerReservas(destinoReservas(situacao, PERIODO))).toMatchObject({ situacao, de: PERIODO.de, ate: PERIODO.ate });
  });

  it.each(['EM_ANDAMENTO', 'ATRASADA', 'FINALIZADA', 'CANCELADA'] as const)('locação %s', (situacao) => {
    expect(lerLocacoes(destinoLocacoes(situacao))).toMatchObject({ situacao, de: undefined, ate: undefined });
    expect(lerLocacoes(destinoLocacoes(situacao, PERIODO))).toMatchObject({ situacao, de: PERIODO.de, ate: PERIODO.ate });
  });

  it.each(['PENDENTE', 'EM_TRANSFERENCIA', 'CONCLUIDA'] as const)('estágio de venda %s', (estagio) => {
    expect(lerVendas(destinoVendas(estagio))).toMatchObject({ estagio, de: undefined, ate: undefined });
    expect(lerVendas(destinoVendas(estagio, PERIODO))).toMatchObject({ estagio, de: PERIODO.de, ate: PERIODO.ate });
  });

  it.each(['ENVIADA', 'ACEITA', 'RECUSADA', 'CANCELADA'] as const)('proposta %s', (situacao) => {
    expect(lerPropostas(destinoPropostas(situacao))).toMatchObject({ situacao, de: undefined, ate: undefined });
    expect(lerPropostas(destinoPropostas(situacao, PERIODO))).toMatchObject({ situacao, de: PERIODO.de, ate: PERIODO.ate });
  });

  it('total de cada lista (sem situação) volta só com as datas', () => {
    expect(lerReservas(destinoReservas(undefined, PERIODO))).toMatchObject({ situacao: undefined, de: PERIODO.de });
    expect(lerPropostas(destinoPropostas(undefined, PERIODO))).toMatchObject({ situacao: undefined, de: PERIODO.de });
    expect(lerVendas(destinoVendas(undefined, PERIODO))).toMatchObject({ estagio: undefined, de: PERIODO.de });
  });

  function lerVendas(link: string) {
    return lerEstadoVendas(buscaDo(link));
  }
});

describe('datas do link "no período": entram as duas, e só se as duas forem válidas', () => {
  it('duas datas válidas entram nos dois parâmetros', () => {
    expect(destinoLocacoes(undefined, PERIODO)).toContain(`${PARAMETRO_DE}=2026-11-03&${PARAMETRO_ATE}=2026-12-02`);
  });

  it.each(['2026-13-01', '02/12/2026', '2026-12-02T00:00', '<b>2026</b>'])(
    'com a data %s, nenhuma das duas entra no link',
    (ruim) => {
      expect(destinoLocacoes(undefined, { de: ruim, ate: PERIODO.ate })).not.toMatch(/[?&](de|ate)=/);
      expect(destinoLocacoes(undefined, { de: PERIODO.de, ate: ruim })).not.toMatch(/[?&](de|ate)=/);
    },
  );
});

describe('período da visão lido do endereço', () => {
  it('sem datas, ou só uma, não há período', () => {
    expect(lerPeriodoVisao(new URLSearchParams(''))).toEqual({});
    expect(lerPeriodoVisao(new URLSearchParams(`${PARAMETRO_DE}=2026-11-03`))).toEqual({});
  });

  it('o par válido vale; de depois de ate ou data inexistente cai no padrão', () => {
    expect(lerPeriodoVisao(new URLSearchParams(`${PARAMETRO_DE}=2026-11-03&${PARAMETRO_ATE}=2026-12-02`))).toEqual(PERIODO);
    expect(lerPeriodoVisao(new URLSearchParams(`${PARAMETRO_DE}=2026-12-03&${PARAMETRO_ATE}=2026-11-02`))).toEqual({});
    expect(lerPeriodoVisao(new URLSearchParams(`${PARAMETRO_DE}=2026-02-30&${PARAMETRO_ATE}=2026-03-02`))).toEqual({});
  });
});
