import { describe, expect, it, vi } from 'vitest';
import { chaveFamiliaPainelOperacional, chaveRetiradasDeHoje } from './chavesPainelOperacional';
import { opcoesRetiradasDeHoje } from './useRetiradasDeHoje';
import { buscarRetiradasDeHoje } from '@/api/painelOperacional';

// A camada HTTP usa `window` ao ser importada (sem DOM aqui); a consulta não é executada neste teste.
vi.mock('@/api/painelOperacional', () => ({ buscarRetiradasDeHoje: vi.fn() }));

describe('opcoesRetiradasDeHoje com idLocadora (consulta da equipe da plataforma)', () => {
  it('sem o argumento (as outras telas e as locadoras), a chave é a de sempre', () => {
    expect(opcoesRetiradasDeHoje().queryKey).toEqual(['painel-operacional', 'hoje']);
    expect(opcoesRetiradasDeHoje().queryKey).toEqual(chaveRetiradasDeHoje());
  });

  it('com um id, a chave inclui o id; "Todas" (nulo) tem a sua própria chave', () => {
    expect(opcoesRetiradasDeHoje(2).queryKey).toEqual(['painel-operacional', 'hoje', 2]);
    expect(opcoesRetiradasDeHoje(null).queryKey).toEqual(['painel-operacional', 'hoje', null]);
    expect(opcoesRetiradasDeHoje(2).queryKey).not.toEqual(opcoesRetiradasDeHoje(null).queryKey);
  });

  it('a chave com id continua dentro da família, que a abertura da locação invalida', () => {
    const familia = chaveFamiliaPainelOperacional();
    const chave = opcoesRetiradasDeHoje(3).queryKey;

    expect(chave.slice(0, familia.length)).toEqual(familia);
  });

  it('a consulta chama a API com o id, ou sem ele quando não há id', async () => {
    const buscar = vi.mocked(buscarRetiradasDeHoje);
    buscar.mockReset();
    buscar.mockResolvedValue({} as never);

    await opcoesRetiradasDeHoje(5).queryFn();
    await opcoesRetiradasDeHoje().queryFn();

    expect(buscar).toHaveBeenNthCalledWith(1, 5);
    expect(buscar).toHaveBeenNthCalledWith(2, undefined);
  });
});
