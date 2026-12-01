import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA,
  MENSAGEM_LEITURA_CNH_CONFERIR,
  MENSAGEM_LEITURA_CNH_FALHOU,
  MENSAGEM_LEITURA_CNH_FORMATO,
  MENSAGEM_LEITURA_CNH_LENDO,
  MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO,
} from '@/lib/mensagensLeituraCnh';
import { AvisoLeituraCnh } from './AvisoLeituraCnh';
import type { EstadoLeituraCnh } from './regrasLeituraCnh';

/** Termos que a tela não pode mostrar: o leitor de hoje é de teste (contrato cliente-documento, lote 4). */
const TERMOS_PROIBIDOS_NA_LEITURA = ['OCR', 'inteligência artificial', 'AutoVia Vision', 'precisão'];

function marcar(estado: EstadoLeituraCnh): string {
  return renderToStaticMarkup(<AvisoLeituraCnh estado={estado} />);
}

function textoVisivel(marcado: string): string {
  return marcado.replace(/<[^>]+>/g, '');
}

describe('AvisoLeituraCnh (faixa da leitura sob o cartão da CNH)', () => {
  it('sem leitura, o <output> fica montado e vazio (a região existe antes de a leitura chegar)', () => {
    const marcado = marcar({ tipo: 'nada' });

    expect(marcado.startsWith('<output')).toBe(true);
    expect(textoVisivel(marcado).trim()).toBe('');
  });

  it('lendo: a frase "Lendo a CNH…" e o ícone girando, dentro do <output>', () => {
    const marcado = marcar({ tipo: 'lendo' });

    expect(marcado).toContain('<output');
    expect(textoVisivel(marcado)).toContain(MENSAGEM_LEITURA_CNH_LENDO);
    expect(marcado).toContain('animate-spin');
  });

  it('lida sem exigência: a caixa verde traz a frase de conferência, dentro do <output>, sem percentual', () => {
    const marcado = marcar({ tipo: 'lida', requerConferencia: false });
    const texto = textoVisivel(marcado);

    expect(texto).toContain(MENSAGEM_LEITURA_CNH_CONFERIR);
    expect(texto).not.toContain('Confiança da leitura');
    expect(marcado.startsWith('<output')).toBe(true);
    expect(marcado.endsWith('</output>')).toBe(true);
  });

  it('lida com conferência exigida: o aviso mais enfático, sem confiança e sem a frase da leitura comum', () => {
    const texto = textoVisivel(marcar({ tipo: 'lida', requerConferencia: true }));

    expect(texto).toContain(MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA);
    expect(texto).not.toContain('confiança de');
    expect(texto).not.toContain('Confiança da leitura');
    expect(texto).not.toContain(MENSAGEM_LEITURA_CNH_CONFERIR);
  });

  it('leitura sem nenhum campo preenchido: não diz que leu dados', () => {
    const texto = textoVisivel(marcar({ tipo: 'semPreenchimento' }));

    expect(texto).toContain(MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO);
    expect(texto).not.toContain('Confiança da leitura');
    expect(texto).not.toContain('Dados sugeridos');
  });

  it('falha: mostra a mensagem recebida (a que o front já escolheu, sem técnica)', () => {
    expect(textoVisivel(marcar({ tipo: 'falhou', mensagem: MENSAGEM_LEITURA_CNH_FALHOU }))).toContain(MENSAGEM_LEITURA_CNH_FALHOU);
  });

  it('formato ou tamanho: o aviso para preencher à mão', () => {
    expect(textoVisivel(marcar({ tipo: 'formato' }))).toContain(MENSAGEM_LEITURA_CNH_FORMATO);
  });

  it('nenhum estado mostra os termos que a tela não pode ter, nem afirma leitura real', () => {
    const estados: EstadoLeituraCnh[] = [
      { tipo: 'lendo' },
      { tipo: 'lida', requerConferencia: false },
      { tipo: 'lida', requerConferencia: true },
      { tipo: 'semPreenchimento' },
      { tipo: 'falhou', mensagem: MENSAGEM_LEITURA_CNH_FALHOU },
      { tipo: 'formato' },
    ];
    for (const estado of estados) {
      const texto = textoVisivel(marcar(estado)).toLowerCase();
      for (const termo of TERMOS_PROIBIDOS_NA_LEITURA) {
        expect(texto, `${estado.tipo}: ${termo}`).not.toContain(termo.toLowerCase());
      }
      expect(texto, `${estado.tipo}: dados lidos`).not.toContain('dados lidos da sua cnh');
    }
  });

  it('em nenhum estado da leitura a faixa mostra o sinal de percentual (a confiança não aparece)', () => {
    const estados: EstadoLeituraCnh[] = [
      { tipo: 'nada' },
      { tipo: 'lendo' },
      { tipo: 'lida', requerConferencia: false },
      { tipo: 'lida', requerConferencia: true },
      { tipo: 'semPreenchimento' },
      { tipo: 'falhou', mensagem: MENSAGEM_LEITURA_CNH_FALHOU },
      { tipo: 'formato' },
    ];
    for (const estado of estados) {
      expect(textoVisivel(marcar(estado)), estado.tipo).not.toContain('%');
    }
  });
});
