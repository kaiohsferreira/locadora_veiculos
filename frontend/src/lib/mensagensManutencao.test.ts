import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_MANUTENCAO_TITULO,
  mensagemManutencaoCicloAtingido,
  mensagemManutencaoCicloLimite,
  mensagemManutencaoEncerrarTitulo,
  mensagemManutencaoFaltam,
  mensagemManutencaoFaltamApenas,
  mensagemManutencaoIntervalo,
  mensagemManutencaoOrdensAtivas,
  mensagemManutencaoOs,
  mensagemManutencaoPassouLimite,
  mensagemManutencaoSeloAlertas,
} from './mensagensManutencao';
import * as mensagens from './mensagens';

describe('textos da manutenção', () => {
  it('o título da página segue o protótipo, em frase', () => {
    expect(MENSAGEM_MANUTENCAO_TITULO).toBe('Manutenção da frota');
  });

  it('são reexportados por @/lib/mensagens', () => {
    expect(mensagens.MENSAGEM_MANUTENCAO_TITULO).toBe(MENSAGEM_MANUTENCAO_TITULO);
    expect(mensagens.mensagemManutencaoOs).toBe(mensagemManutencaoOs);
  });
});

describe('link "Ver os N veículos" e nota da lista cortada', () => {
  it('o link leva o total da API e o recolhe com "Ver menos"', () => {
    expect(mensagens.mensagemManutencaoVerTodosAlertas('11')).toBe('Ver os 11 veículos');
    expect(mensagens.MENSAGEM_MANUTENCAO_VER_MENOS_ALERTAS).toBe('Ver menos');
  });

  it('a nota diz quantos vieram e o total: "A lista traz os 100 primeiros de 250 veículos."', () => {
    expect(mensagens.mensagemManutencaoAlertasParciais('100', '250')).toBe('A lista traz os 100 primeiros de 250 veículos.');
  });
});

describe('selo de alertas: singular e plural', () => {
  it('um alerta: "1 requer atenção"', () => {
    expect(mensagemManutencaoSeloAlertas(1, '1')).toBe('1 requer atenção');
  });

  it('mais de um: "{n} requerem atenção" com o número já formatado', () => {
    expect(mensagemManutencaoSeloAlertas(4, '4')).toBe('4 requerem atenção');
    expect(mensagemManutencaoSeloAlertas(1200, '1.200')).toBe('1.200 requerem atenção');
  });
});

describe('métricas: "1 ordem" ou "{n} ordens"', () => {
  it('só exatamente uma ordem usa o singular', () => {
    expect(mensagemManutencaoOrdensAtivas(1, '1')).toBe('1 ordem');
    expect(mensagemManutencaoOrdensAtivas(0, '0')).toBe('0 ordens');
    expect(mensagemManutencaoOrdensAtivas(18, '18')).toBe('18 ordens');
  });
});

describe('textos com número', () => {
  it('intervalo, faltam e ciclo', () => {
    expect(mensagemManutencaoIntervalo('10.000')).toBe('Intervalo padrão: 10.000 km');
    expect(mensagemManutencaoFaltam('1.060')).toBe('Faltam 1.060 km');
    expect(mensagemManutencaoFaltamApenas('180')).toBe('Faltam apenas 180 km');
    expect(mensagemManutencaoPassouLimite('320')).toBe('Passou 320 km do limite');
    expect(mensagemManutencaoCicloAtingido('89')).toBe('89% do ciclo');
    expect(mensagemManutencaoCicloLimite('98')).toBe('98% do ciclo');
  });

  it('código da OS e título do modal de encerrar', () => {
    expect(mensagemManutencaoOs(8841)).toBe('OS #8841');
    expect(mensagemManutencaoEncerrarTitulo(8841)).toBe('Encerrar ordem #8841');
  });
});
