import { describe, expect, it, vi } from 'vitest';
import {
  CHAVE_OPCOES_LOCADORAS_CONSULTA,
  TEMPO_ATUAL_OPCOES_CONSULTA_MS,
  opcoesConsultaOpcoesLocadoras,
} from './useOpcoesLocadoras';

// A camada HTTP usa `window` ao ser importada; este teste não chama a rede.
vi.mock('@/api/client', () => ({ api: { get: vi.fn() } }));

describe('opcoesConsultaOpcoesLocadoras: só liga para a equipe, sem nova busca ao voltar à janela', () => {
  it('fica ligada só quando a equipe está ativa', () => {
    expect(opcoesConsultaOpcoesLocadoras(true).enabled).toBe(true);
    expect(opcoesConsultaOpcoesLocadoras(false).enabled).toBe(false);
  });

  it('não busca de novo ao voltar à janela e não repete a tentativa', () => {
    const opcoes = opcoesConsultaOpcoesLocadoras(true);

    expect(opcoes.refetchOnWindowFocus).toBe(false);
    expect(opcoes.retry).toBe(false);
  });

  it('tem tempo curto de atualidade, maior que zero', () => {
    const opcoes = opcoesConsultaOpcoesLocadoras(true);

    expect(opcoes.staleTime).toBe(TEMPO_ATUAL_OPCOES_CONSULTA_MS);
    expect(TEMPO_ATUAL_OPCOES_CONSULTA_MS).toBeGreaterThan(0);
  });

  it('usa a chave própria da consulta', () => {
    expect(opcoesConsultaOpcoesLocadoras(true).queryKey).toEqual([CHAVE_OPCOES_LOCADORAS_CONSULTA]);
  });
});
