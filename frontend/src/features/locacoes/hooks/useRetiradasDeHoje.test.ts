import { QueryClient, skipToken } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { buscarRetiradasDeHoje } from '@/api/painelOperacional';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import { chaveFamiliaPainelOperacional, chaveRetiradasDeHoje } from './chavesPainelOperacional';
import { opcoesRetiradasDeHoje } from './useRetiradasDeHoje';

vi.mock('@/api/painelOperacional', () => ({ buscarRetiradasDeHoje: vi.fn() }));

const FUNCIONARIO: UsuarioSessao = { nome: 'Marina', perfil: 'funcionario', idUsuario: 18, idEmpresa: 9 };
const RESPOSTA: RespostaPainelOperacionalHoje = {
  data: '2026-11-30', dataStr: '30/11/2026', retiradas: [], devolucoes: [],
};

describe('opcoesRetiradasDeHoje (consulta compartilhada)', () => {
  it('usa uma chave opaca e estável na sessão, dentro da família de invalidação existente', () => {
    const { queryKey } = opcoesRetiradasDeHoje(FUNCIONARIO);
    expect(queryKey).toEqual([...chaveRetiradasDeHoje(), expect.any(Number)]);
    expect(opcoesRetiradasDeHoje(FUNCIONARIO).queryKey).toEqual(queryKey);
    expect(queryKey.slice(0, 1)).toEqual(chaveFamiliaPainelOperacional());
  });

  it('impede a leitura da consulta da locadora anterior inclusive quando a nova sessão tem o mesmo ID de funcionário', async () => {
    const cliente = new QueryClient();
    const primeira = opcoesRetiradasDeHoje(FUNCIONARIO);
    cliente.setQueryData(primeira.queryKey, RESPOSTA);

    const nova = opcoesRetiradasDeHoje({ ...FUNCIONARIO, idEmpresa: 27 });
    expect(nova.queryKey).not.toEqual(primeira.queryKey);
    expect(cliente.getQueryData(nova.queryKey)).toBeUndefined();
    vi.mocked(buscarRetiradasDeHoje).mockResolvedValueOnce(RESPOSTA);
    await cliente.fetchQuery(nova);
    expect(buscarRetiradasDeHoje).toHaveBeenCalledWith(expect.any(AbortSignal));

    await cliente.invalidateQueries({ queryKey: chaveFamiliaPainelOperacional(), refetchType: 'none' });
    expect(cliente.getQueryState(primeira.queryKey)?.isInvalidated).toBe(true);
    expect(cliente.getQueryState(nova.queryKey)?.isInvalidated).toBe(true);
    cliente.clear();
  });

  it('não consulta sem funcionário autenticado ou enquanto a sessão ainda está mudando', () => {
    expect(opcoesRetiradasDeHoje(null).queryFn).toBe(skipToken);
    expect(opcoesRetiradasDeHoje({ nome: 'Cliente', perfil: 'cliente' }).queryFn).toBe(skipToken);
    expect(opcoesRetiradasDeHoje(FUNCIONARIO, false).queryFn).toBe(skipToken);
  });

  it('consulta novamente na abertura e ao recuperar foco', () => {
    const opcoes = opcoesRetiradasDeHoje(FUNCIONARIO);
    expect(opcoes.staleTime).toBe(0);
    expect(opcoes.gcTime).toBe(0);
    expect(opcoes.refetchOnWindowFocus).toBe(true);
  });
});
