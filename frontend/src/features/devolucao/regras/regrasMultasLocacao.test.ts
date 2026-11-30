import { describe, expect, it, vi } from 'vitest';
import {
  caixaConfirmacaoMultasVisivel,
  confirmarConsultaMultas,
  podeAbrirConfirmacaoMultas,
  podeCancelarConfirmacaoMultas,
  podeConfirmarConsultaMultas,
  proximoEstadoCaixaMultas,
  type EstadoCaixaMultas,
  type EventoCaixaMultas,
  type TravaConfirmacaoMultas,
} from './regrasMultasLocacao';

const LIVRE = { habilitada: true, ocupada: false };

describe('sequência de estados da caixa de multas (fechada, aberta, consultando, fechada)', () => {
  it('o fluxo feliz: abrir, confirmar, fim da consulta volta a fechada', () => {
    const passos: Array<[EventoCaixaMultas, EstadoCaixaMultas]> = [
      ['abrir', 'aberta'],
      ['confirmar', 'consultando'],
      ['consultaTerminou', 'fechada'],
    ];
    let estado: EstadoCaixaMultas = 'fechada';
    for (const [evento, esperado] of passos) {
      estado = proximoEstadoCaixaMultas(estado, evento, LIVRE);
      expect(estado).toBe(esperado);
    }
  });

  it('cancelar fecha antes de confirmar, mas não fecha com a consulta em curso', () => {
    expect(proximoEstadoCaixaMultas('aberta', 'cancelar', LIVRE)).toBe('fechada');
    expect(proximoEstadoCaixaMultas('consultando', 'cancelar', LIVRE)).toBe('consultando');
  });

  it('abrir não vale sem consulta habilitada nem com a região ocupada', () => {
    expect(proximoEstadoCaixaMultas('fechada', 'abrir', { habilitada: false, ocupada: false })).toBe('fechada');
    expect(proximoEstadoCaixaMultas('fechada', 'abrir', { habilitada: true, ocupada: true })).toBe('fechada');
  });

  it('confirmar só vale com a caixa aberta; fim da consulta sem consulta em curso não muda nada', () => {
    expect(proximoEstadoCaixaMultas('fechada', 'confirmar', LIVRE)).toBe('fechada');
    expect(proximoEstadoCaixaMultas('aberta', 'consultaTerminou', LIVRE)).toBe('aberta');
    expect(proximoEstadoCaixaMultas('consultando', 'confirmar', LIVRE)).toBe('consultando');
  });
});

describe('confirmação antes de consultar multas (o clique lança cobranças)', () => {
  it('abre só com a consulta habilitada e sem nada em curso', () => {
    expect(podeAbrirConfirmacaoMultas({ habilitada: true, ocupada: false })).toBe(true);
    expect(podeAbrirConfirmacaoMultas({ habilitada: false, ocupada: false })).toBe(false);
    expect(podeAbrirConfirmacaoMultas({ habilitada: true, ocupada: true })).toBe(false);
    expect(podeAbrirConfirmacaoMultas({ habilitada: false, ocupada: true })).toBe(false);
  });

  it('confirma só com a consulta habilitada e sem nada em curso', () => {
    expect(podeConfirmarConsultaMultas({ habilitada: true, ocupada: false })).toBe(true);
    expect(podeConfirmarConsultaMultas({ habilitada: false, ocupada: false })).toBe(false);
    expect(podeConfirmarConsultaMultas({ habilitada: true, ocupada: true })).toBe(false);
  });

  it('cancela antes de confirmar, mas não com a consulta em curso (as cobranças podem já ter sido lançadas)', () => {
    expect(podeCancelarConfirmacaoMultas({ consultando: false })).toBe(true);
    expect(podeCancelarConfirmacaoMultas({ consultando: true })).toBe(false);
  });

  it('a caixa fica visível só se foi aberta e a consulta segue habilitada (fecha sozinha se a locação deixar de ser aberta)', () => {
    expect(caixaConfirmacaoMultasVisivel({ aberta: true, habilitada: true })).toBe(true);
    expect(caixaConfirmacaoMultasVisivel({ aberta: false, habilitada: true })).toBe(false);
    expect(caixaConfirmacaoMultasVisivel({ aberta: true, habilitada: false })).toBe(false);
    expect(caixaConfirmacaoMultasVisivel({ aberta: false, habilitada: false })).toBe(false);
  });
});

/** Consulta falsa que só termina quando o teste manda (simula a demora da API). */
function consultaAdiada() {
  let resolver: () => void = () => undefined;
  let rejeitar: (motivo: unknown) => void = () => undefined;
  const promessa = new Promise<void>((resolve, reject) => {
    resolver = resolve;
    rejeitar = reject;
  });
  return { promessa, resolver: () => resolver(), rejeitar: (motivo: unknown) => rejeitar(motivo) };
}

/** Espera o suficiente para as continuações de promessas rodarem. */
async function esperarMicrotasks(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('confirmação da consulta de multas: trava síncrona (dois cliques no mesmo tique)', () => {
  it('duas confirmações seguidas, com a consulta em curso, viram uma só consulta; a segunda não mexe na caixa', async () => {
    const trava: TravaConfirmacaoMultas = { emCurso: false };
    const adiada = consultaAdiada();
    const consultar = vi.fn(() => adiada.promessa);
    const aoIniciar = vi.fn();
    const aoTerminar = vi.fn();
    const primeira = confirmarConsultaMultas(trava, { consultar, aoIniciar, aoTerminar });
    const segunda = await confirmarConsultaMultas(trava, { consultar, aoIniciar, aoTerminar });
    expect(segunda).toBe(false);
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(aoIniciar).toHaveBeenCalledTimes(1);
    expect(aoTerminar).not.toHaveBeenCalled();
    adiada.resolver();
    expect(await primeira).toBe(true);
    expect(aoTerminar).toHaveBeenCalledTimes(1);
  });

  it('o fim da consulta só acontece depois de a consulta resolver (não antes)', async () => {
    const trava: TravaConfirmacaoMultas = { emCurso: false };
    const adiada = consultaAdiada();
    const aoTerminar = vi.fn();
    const primeira = confirmarConsultaMultas(trava, { consultar: () => adiada.promessa, aoIniciar: () => undefined, aoTerminar });
    await esperarMicrotasks();
    expect(aoTerminar).not.toHaveBeenCalled();
    expect(trava.emCurso).toBe(true);
    adiada.resolver();
    await primeira;
    expect(aoTerminar).toHaveBeenCalledTimes(1);
    expect(trava.emCurso).toBe(false);
  });

  it('depois de terminar, uma nova confirmação volta a consultar', async () => {
    const trava: TravaConfirmacaoMultas = { emCurso: false };
    const consultar = vi.fn(() => Promise.resolve());
    const acoes = { consultar, aoIniciar: vi.fn(), aoTerminar: vi.fn() };
    await confirmarConsultaMultas(trava, acoes);
    const nova = await confirmarConsultaMultas(trava, acoes);
    expect(nova).toBe(true);
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(acoes.aoTerminar).toHaveBeenCalledTimes(2);
  });

  it('se a consulta rejeita, a trava é liberada, o fim é avisado uma vez e a confirmação seguinte funciona', async () => {
    const trava: TravaConfirmacaoMultas = { emCurso: false };
    const consultar = vi.fn()
      .mockImplementationOnce(() => Promise.reject(new Error('falha de rede')))
      .mockImplementationOnce(() => Promise.resolve());
    const aoTerminar = vi.fn();
    const acoes = { consultar, aoIniciar: vi.fn(), aoTerminar };
    expect(await confirmarConsultaMultas(trava, acoes)).toBe(true);
    expect(trava.emCurso).toBe(false);
    expect(aoTerminar).toHaveBeenCalledTimes(1);
    expect(await confirmarConsultaMultas(trava, acoes)).toBe(true);
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('se a consulta resolve na hora, a trava também é liberada e a próxima confirmação consulta de novo', async () => {
    const trava: TravaConfirmacaoMultas = { emCurso: false };
    const consultar = vi.fn(() => Promise.resolve());
    const acoes = { consultar, aoIniciar: vi.fn(), aoTerminar: vi.fn() };
    await confirmarConsultaMultas(trava, acoes);
    expect(trava.emCurso).toBe(false);
    await confirmarConsultaMultas(trava, acoes);
    expect(consultar).toHaveBeenCalledTimes(2);
  });
});
