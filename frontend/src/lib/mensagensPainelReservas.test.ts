import { describe, expect, it } from 'vitest';
import {
  mensagemReservasPainelConcluidas,
  mensagemReservasPainelCpf,
  mensagemReservasPainelEntreguesHoje,
  mensagemReservasPainelPalavraAgendadas,
  mensagemReservasPainelPalavraPendentesVistoria,
  mensagemReservasPainelPalavraPrevistas,
  mensagemReservasPainelRequerAcao,
  mensagemReservasPainelResumoDoDia,
  mensagemReservasPainelVistorias,
  partesResumoDoDia,
} from './mensagensPainelReservas';

const DATA = '30/11/2026';

describe('palavras dos cartões (o número sai à parte, na tela)', () => {
  it('"agendada" no singular e "agendadas" para zero e para dois ou mais', () => {
    expect(mensagemReservasPainelPalavraAgendadas(0)).toBe('agendadas');
    expect(mensagemReservasPainelPalavraAgendadas(1)).toBe('agendada');
    expect(mensagemReservasPainelPalavraAgendadas(2)).toBe('agendadas');
  });

  it('"prevista" no singular e "previstas" para zero e para dois ou mais', () => {
    expect(mensagemReservasPainelPalavraPrevistas(0)).toBe('previstas');
    expect(mensagemReservasPainelPalavraPrevistas(1)).toBe('prevista');
    expect(mensagemReservasPainelPalavraPrevistas(2)).toBe('previstas');
  });

  it('nenhuma palavra traz o número', () => {
    for (const quantidade of [0, 1, 2, 48]) {
      expect(mensagemReservasPainelPalavraAgendadas(quantidade)).not.toMatch(/\d/);
      expect(mensagemReservasPainelPalavraPrevistas(quantidade)).not.toMatch(/\d/);
    }
  });
});

describe('textos novos do lote 4 (tela 15): singular e plural', () => {
  it('"concluída" no singular e "concluídas" para zero e dois ou mais', () => {
    expect(mensagemReservasPainelConcluidas(0)).toBe('0 concluídas');
    expect(mensagemReservasPainelConcluidas(1)).toBe('1 concluída');
    expect(mensagemReservasPainelConcluidas(18)).toBe('18 concluídas');
  });

  it('"entregue hoje" no singular e "entregues hoje" para zero e dois ou mais', () => {
    expect(mensagemReservasPainelEntreguesHoje(0)).toBe('0 entregues hoje');
    expect(mensagemReservasPainelEntreguesHoje(1)).toBe('1 entregue hoje');
    expect(mensagemReservasPainelEntreguesHoje(3)).toBe('3 entregues hoje');
  });

  it('"requer ação" no singular e "requerem ação" para zero e dois ou mais', () => {
    expect(mensagemReservasPainelRequerAcao(0)).toBe('requerem ação');
    expect(mensagemReservasPainelRequerAcao(1)).toBe('requer ação');
    expect(mensagemReservasPainelRequerAcao(6)).toBe('requerem ação');
  });

  it('"vistoria" e "pendente" concordam com a quantidade', () => {
    expect(mensagemReservasPainelVistorias(0)).toBe('0 vistorias');
    expect(mensagemReservasPainelVistorias(1)).toBe('1 vistoria');
    expect(mensagemReservasPainelPalavraPendentesVistoria(0)).toBe('pendentes');
    expect(mensagemReservasPainelPalavraPendentesVistoria(1)).toBe('pendente');
    expect(mensagemReservasPainelPalavraPendentesVistoria(2)).toBe('pendentes');
  });

  it('CPF mascarado na linha do código: "CPF: 184.***.***-09"', () => {
    expect(mensagemReservasPainelCpf('184.***.***-09')).toBe('CPF: 184.***.***-09');
  });
});

describe('frase da faixa do topo (concordância com a quantidade)', () => {
  it('com zero itens, tudo no plural, inclusive "0 vistorias pendentes"', () => {
    expect(mensagemReservasPainelResumoDoDia(0, DATA, 0, 0)).toBe(
      '0 retiradas programadas para hoje (30/11/2026), 0 devoluções previstas e 0 vistorias pendentes.',
    );
  });

  it('com um item de cada, tudo no singular', () => {
    expect(mensagemReservasPainelResumoDoDia(1, DATA, 1, 1)).toBe(
      '1 retirada programada para hoje (30/11/2026), 1 devolução prevista e 1 vistoria pendente.',
    );
  });

  it('com dois itens de cada, tudo no plural', () => {
    expect(mensagemReservasPainelResumoDoDia(2, DATA, 2, 2)).toBe(
      '2 retiradas programadas para hoje (30/11/2026), 2 devoluções previstas e 2 vistorias pendentes.',
    );
  });

  it('a frase do desenho com os números de hoje: duas retiradas, uma devolução e uma vistoria', () => {
    expect(mensagemReservasPainelResumoDoDia(2, DATA, 1, 1)).toBe(
      '2 retiradas programadas para hoje (30/11/2026), 1 devolução prevista e 1 vistoria pendente.',
    );
  });

  it('o negrito fica só no número com a palavra (retiradas, devoluções e vistorias)', () => {
    const destacados = partesResumoDoDia(1, DATA, 1, 1)
      .filter((parte) => parte.destaque)
      .map((parte) => parte.texto);
    expect(destacados).toEqual(['1 retirada', '1 devolução', '1 vistoria']);
  });

  it('a parte das vistorias sai na cor laranja; as outras não', () => {
    const laranjas = partesResumoDoDia(1, DATA, 1, 2).filter((parte) => parte.tom === 'laranja');
    expect(laranjas.map((parte) => parte.texto)).toEqual(['2 vistorias']);
  });

  it('as partes juntas dão exatamente a frase (a tela não perde nem repete texto)', () => {
    for (const [retiradas, devolucoes, vistorias] of [
      [0, 0, 0],
      [1, 2, 0],
      [2, 1, 3],
    ] as const) {
      const juntas = partesResumoDoDia(retiradas, DATA, devolucoes, vistorias)
        .map((parte) => parte.texto)
        .join('');
      expect(juntas).toBe(mensagemReservasPainelResumoDoDia(retiradas, DATA, devolucoes, vistorias));
    }
  });
});
