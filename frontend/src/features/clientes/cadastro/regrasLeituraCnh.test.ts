import { describe, expect, it } from 'vitest';
import { MENSAGEM_LEITURA_CNH_FALHOU, MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO } from '@/lib/mensagensLeituraCnh';
import { ErroApi } from '@/types/api';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';
import {
  TAMANHO_MAXIMO_LEITURA_CNH_BYTES,
  decidirLeituraCnh,
  ehArquivoLeituravelCnh,
  estadoDaLeitura,
  mensagemFalhaLeituraCnh,
  planejarLeitura,
  rastroDaLeitura,
  type ValoresCamposCnh,
} from './regrasLeituraCnh';

const HOJE = new Date(2026, 10, 30);

const LIDO: RespostaLeituraCnh = {
  numeroCnh: '12345678901',
  categoria: 'B',
  validade: '2030-12-31',
  validadeStr: '31/12/2030',
  confiancaNumero: 0.97,
  confiancaCategoria: 0.97,
  confiancaValidade: 0.97,
  confiancaGeral: 0.97,
  confiancaMinima: 0.85,
  requerConferenciaManual: false,
};

const VAZIOS: ValoresCamposCnh = { cnhNumero: '', cnhCategoria: '', cnhValidade: '' };
const SEM_RASTRO = {};

describe('ehArquivoLeituravelCnh e decidirLeituraCnh (quando chamar a rota)', () => {
  it('JPG e PNG até 4 MB são lidos; no limite exato também', () => {
    expect(ehArquivoLeituravelCnh({ type: 'image/jpeg', size: 1000 })).toBe(true);
    expect(ehArquivoLeituravelCnh({ type: 'image/png', size: 1000 })).toBe(true);
    expect(ehArquivoLeituravelCnh({ type: 'image/jpeg', size: TAMANHO_MAXIMO_LEITURA_CNH_BYTES })).toBe(true);
  });

  it('PDF e arquivo acima de 4 MB não são lidos', () => {
    expect(ehArquivoLeituravelCnh({ type: 'application/pdf', size: 1000 })).toBe(false);
    expect(ehArquivoLeituravelCnh({ type: 'image/jpeg', size: TAMANHO_MAXIMO_LEITURA_CNH_BYTES + 1 })).toBe(false);
  });

  it('JPG válido chama a rota (ler)', () => {
    expect(decidirLeituraCnh({ arquivo: { type: 'image/jpeg', size: 1000 }, modoSoEnviar: false })).toEqual({ tipo: 'ler' });
  });

  it('PDF ou acima de 4 MB não chama a rota: mostra o aviso para digitar (avisar)', () => {
    expect(decidirLeituraCnh({ arquivo: { type: 'application/pdf', size: 1000 }, modoSoEnviar: false })).toEqual({ tipo: 'avisar' });
    expect(decidirLeituraCnh({ arquivo: { type: 'image/png', size: TAMANHO_MAXIMO_LEITURA_CNH_BYTES + 1 }, modoSoEnviar: false })).toEqual({
      tipo: 'avisar',
    });
  });

  it('no modo só enviar não há leitura, nem para uma imagem válida (nada)', () => {
    expect(decidirLeituraCnh({ arquivo: { type: 'image/jpeg', size: 1000 }, modoSoEnviar: true })).toEqual({ tipo: 'nada' });
  });
});

/** O que a leitura muda no formulário (`aplicar` de `planejarLeitura`). */
function aplicarLeitura(atuais: ValoresCamposCnh, lido: RespostaLeituraCnh, hoje: Date, anteriores = SEM_RASTRO) {
  return planejarLeitura(atuais, anteriores, lido, hoje).aplicar;
}

describe('planejarLeitura, campo a campo (só campo vazio; o que a pessoa digitou nunca muda)', () => {
  it('preenche os três campos vazios com o que foi lido', () => {
    expect(aplicarLeitura(VAZIOS, LIDO, HOJE)).toEqual({
      cnhNumero: '12345678901',
      cnhCategoria: 'B',
      cnhValidade: '2030-12-31',
    });
  });

  it('não sobrescreve o que a pessoa já digitou (número, categoria e validade)', () => {
    const digitados: ValoresCamposCnh = { cnhNumero: '99999999999', cnhCategoria: 'C', cnhValidade: '2031-01-01' };
    expect(aplicarLeitura(digitados, LIDO, HOJE)).toEqual({});
  });

  it('preenche só o campo vazio e deixa o digitado em paz', () => {
    expect(aplicarLeitura({ ...VAZIOS, cnhCategoria: 'D' }, LIDO, HOJE)).toEqual({
      cnhNumero: '12345678901',
      cnhValidade: '2030-12-31',
    });
  });

  it('categoria fora da lista do formulário é ignorada', () => {
    expect(aplicarLeitura(VAZIOS, { ...LIDO, categoria: 'F' }, HOJE)).not.toHaveProperty('cnhCategoria');
    expect(aplicarLeitura(VAZIOS, { ...LIDO, categoria: null }, HOJE)).not.toHaveProperty('cnhCategoria');
  });

  it('número com tamanho errado é ignorado; com pontos e traço, vale só o que sobra de dígitos (11)', () => {
    expect(aplicarLeitura(VAZIOS, { ...LIDO, numeroCnh: '1234567890' }, HOJE)).not.toHaveProperty('cnhNumero');
    expect(aplicarLeitura(VAZIOS, { ...LIDO, numeroCnh: null }, HOJE)).not.toHaveProperty('cnhNumero');
    expect(aplicarLeitura(VAZIOS, { ...LIDO, numeroCnh: '123.456.789-01' }, HOJE)).toMatchObject({ cnhNumero: '12345678901' });
  });

  it('validade inválida é ignorada', () => {
    expect(aplicarLeitura(VAZIOS, { ...LIDO, validade: '2030-02-31' }, HOJE)).not.toHaveProperty('cnhValidade');
    expect(aplicarLeitura(VAZIOS, { ...LIDO, validade: null }, HOJE)).not.toHaveProperty('cnhValidade');
  });

  it('validade já passada é ignorada (o formulário recusaria: fica para a pessoa)', () => {
    expect(aplicarLeitura(VAZIOS, { ...LIDO, validade: '2020-01-01' }, HOJE)).not.toHaveProperty('cnhValidade');
  });

  it('valor igual ao que já está no campo não conta como preenchido (não entra em aplicar)', () => {
    expect(aplicarLeitura({ cnhNumero: '12345678901', cnhCategoria: 'B', cnhValidade: '2030-12-31' }, LIDO, HOJE)).toEqual({});
  });
});

describe('troca de campo que a leitura anterior preencheu (só o que a pessoa não mexeu)', () => {
  const ANTES: ValoresCamposCnh = { cnhNumero: '12345678901', cnhCategoria: 'B', cnhValidade: '2030-12-31' };
  const RASTRO_DA_PRIMEIRA = { cnhNumero: '12345678901', cnhCategoria: 'B', cnhValidade: '2030-12-31' };
  const SEGUNDA: RespostaLeituraCnh = { ...LIDO, numeroCnh: '22222222222', categoria: 'C', validade: '2031-06-30' };

  it('campo que a pessoa não mexeu desde a leitura anterior pode ser trocado pela nova leitura', () => {
    expect(aplicarLeitura(ANTES, SEGUNDA, HOJE, RASTRO_DA_PRIMEIRA)).toEqual({
      cnhNumero: '22222222222',
      cnhCategoria: 'C',
      cnhValidade: '2031-06-30',
    });
  });

  it('campo que a pessoa editou não é trocado, mesmo que a leitura anterior tenha posto outro valor', () => {
    const editado: ValoresCamposCnh = { ...ANTES, cnhNumero: '99999999999' };
    expect(aplicarLeitura(editado, SEGUNDA, HOJE, RASTRO_DA_PRIMEIRA)).toEqual({
      cnhCategoria: 'C',
      cnhValidade: '2031-06-30',
    });
  });

  it('sem rastro, um campo preenchido nunca é trocado (a primeira leitura não apaga nada)', () => {
    expect(aplicarLeitura(ANTES, SEGUNDA, HOJE)).toEqual({});
  });

  it('o rastro guarda o que a leitura pôs e segue valendo para o que a pessoa não mexeu', () => {
    const plano = planejarLeitura(ANTES, RASTRO_DA_PRIMEIRA, { ...SEGUNDA, validade: null }, HOJE);
    const depois: ValoresCamposCnh = { ...ANTES, cnhNumero: '22222222222', cnhCategoria: 'C' };
    expect(rastroDaLeitura(RASTRO_DA_PRIMEIRA, plano.rastro, depois)).toEqual({
      cnhNumero: '22222222222',
      cnhCategoria: 'C',
      cnhValidade: '2030-12-31',
    });
  });

  it('o rastro sai do campo que a pessoa editou depois da leitura', () => {
    const depois: ValoresCamposCnh = { ...ANTES, cnhNumero: '99999999999' };
    expect(rastroDaLeitura(RASTRO_DA_PRIMEIRA, {}, depois)).toEqual({
      cnhCategoria: 'B',
      cnhValidade: '2030-12-31',
    });
  });

  it('sem rastro anterior, o rastro só leva o que esta leitura pôs', () => {
    expect(rastroDaLeitura(SEM_RASTRO, { cnhNumero: '12345678901' }, VAZIOS)).toEqual({ cnhNumero: '12345678901' });
  });
});

describe('estadoDaLeitura (faixa da tela)', () => {
  const COM_PREENCHIMENTO = { cnhNumero: '12345678901' };

  it('leitura sem a exigência quando o servidor não pede; a faixa não guarda a confiança', () => {
    expect(estadoDaLeitura(LIDO, COM_PREENCHIMENTO)).toEqual({ tipo: 'lida', requerConferencia: false });
  });

  it('leitura que o servidor marca para conferência vira o aviso mais enfático, sem a confiança', () => {
    expect(estadoDaLeitura({ ...LIDO, confiancaGeral: 0.6, requerConferenciaManual: true }, COM_PREENCHIMENTO)).toEqual({
      tipo: 'lida',
      requerConferencia: true,
    });
  });

  it('leitura sem nenhum candidato (campos digitados pela pessoa) não diz que leu dados (semPreenchimento)', () => {
    const digitados: ValoresCamposCnh = { cnhNumero: '99999999999', cnhCategoria: 'C', cnhValidade: '2031-01-01' };
    const plano = planejarLeitura(digitados, SEM_RASTRO, LIDO, HOJE);
    expect(plano.rastro).toEqual({});
    expect(estadoDaLeitura(LIDO, plano.rastro)).toEqual({ tipo: 'semPreenchimento' });
    expect(estadoDaLeitura(LIDO, {})).toEqual({ tipo: 'semPreenchimento' });
    expect(MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO).toContain('Nenhum campo vazio foi preenchido');
  });

  it('segunda leitura com os mesmos dados: nada novo entra, mas há candidatos, então a faixa segue como leitura (lida)', () => {
    const anteriores = { cnhNumero: '12345678901', cnhCategoria: 'B', cnhValidade: '2030-12-31' };
    const plano = planejarLeitura(anteriores, anteriores, LIDO, HOJE);
    expect(plano.aplicar).toEqual({});
    expect(plano.rastro).toEqual(anteriores);
    expect(estadoDaLeitura(LIDO, plano.rastro)).toEqual({ tipo: 'lida', requerConferencia: false });
  });
});

describe('mensagemFalhaLeituraCnh (nunca mensagem técnica)', () => {
  it('429 (limite de uso) mostra o texto que o servidor mandou', () => {
    expect(mensagemFalhaLeituraCnh(new ErroApi({ status: 429, mensagem: 'Muitas leituras. Tente em um minuto.' }))).toBe(
      'Muitas leituras. Tente em um minuto.',
    );
  });

  it('502, 500, rede ou erro que não é da API mostram o texto fixo', () => {
    expect(mensagemFalhaLeituraCnh(new ErroApi({ status: 502, mensagem: 'Provedor fora.' }))).toBe(MENSAGEM_LEITURA_CNH_FALHOU);
    expect(mensagemFalhaLeituraCnh(new ErroApi({ status: 500, mensagem: 'Erro interno.' }))).toBe(MENSAGEM_LEITURA_CNH_FALHOU);
    expect(mensagemFalhaLeituraCnh(new Error('Failed to fetch'))).toBe(MENSAGEM_LEITURA_CNH_FALHOU);
  });
});
