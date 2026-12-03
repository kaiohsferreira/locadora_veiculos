// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  CHAVE_OPCOES_LOCADORAS_COMPRAS,
  TEMPO_ATUAL_OPCOES_LOCADORAS_MS,
  opcoesConsultaLocadorasCompras,
} from './useLocadorasOpcoesPlataforma';

describe('opções de locadora das listas de compras', () => {
  it('a consulta das opções não repete em caso de erro (o erro aparece no próprio filtro)', () => {
    expect(opcoesConsultaLocadorasCompras().retry).toBe(false);
  });

  it('ao voltar à janela do navegador, não busca de novo (cada consulta gasta cota do operador)', () => {
    expect(opcoesConsultaLocadorasCompras().refetchOnWindowFocus).toBe(false);
  });

  it('a lista de opções fica atual por 60 segundos', () => {
    expect(opcoesConsultaLocadorasCompras().staleTime).toBe(60_000);
    expect(TEMPO_ATUAL_OPCOES_LOCADORAS_MS).toBe(60_000);
  });

  it('usa a chave própria da lista de opções', () => {
    expect(CHAVE_OPCOES_LOCADORAS_COMPRAS).toBe('plataformaComprasLocadorasOpcoes');
    expect(opcoesConsultaLocadorasCompras().queryKey).toEqual([CHAVE_OPCOES_LOCADORAS_COMPRAS]);
  });
});
