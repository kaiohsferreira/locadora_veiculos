import { describe, expect, it, vi } from 'vitest';
import { ErroApi } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { ConsultaPlataforma } from './hooks/useConsultaPlataforma';
import type { EstadoOpcoesLocadoras } from './hooks/useOpcoesLocadoras';
import { montarFiltroLocadora } from './montarFiltroLocadora';

const RESPOSTA: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

const OPCOES_OK: EstadoOpcoesLocadoras = { data: RESPOSTA, isError: false, error: null };
const CARREGANDO: EstadoOpcoesLocadoras = { data: undefined, isError: false, error: null };
const OPCOES_COM_ERRO: EstadoOpcoesLocadoras = {
  data: undefined,
  isError: true,
  error: new ErroApi({ status: 0, mensagem: 'Falha de teste' }),
};

function consultaCom(ativo: boolean, idLocadora: number | null, opcoes: EstadoOpcoesLocadoras) {
  const definirLocadora = vi.fn();
  const consulta: ConsultaPlataforma = { ativo, idLocadora, definirLocadora, opcoes };
  return { consulta, definirLocadora };
}

describe('montarFiltroLocadora', () => {
  it('visível só para a equipe (ativo), com o rótulo e a opção "Todas" das constantes da base', () => {
    const { consulta } = consultaCom(true, null, OPCOES_OK);
    const filtro = montarFiltroLocadora(consulta);

    expect(filtro.visivel).toBe(true);
    expect(filtro.rotulo).toBe('Locadora');
    expect(filtro.opcaoTodas).toBe('Todas as locadoras');
    expect(montarFiltroLocadora(consultaCom(false, null, OPCOES_OK).consulta).visivel).toBe(false);
  });

  it('as opções vêm das locadoras e marcam a desativada', () => {
    const { consulta } = consultaCom(true, null, OPCOES_OK);

    expect(montarFiltroLocadora(consulta).opcoes).toEqual([
      { valor: '1', rotulo: 'Rota Sul' },
      { valor: '2', rotulo: 'Velha Frota (desativada)' },
    ]);
  });

  it('sem locadora escolhida, o valor é vazio (Todas); com uma, é o id como texto', () => {
    expect(montarFiltroLocadora(consultaCom(true, null, OPCOES_OK).consulta).valor).toBe('');
    expect(montarFiltroLocadora(consultaCom(true, 1, OPCOES_OK).consulta).valor).toBe('1');
  });

  it('id fora da lista ganha a opção extra no fim, com o texto da compras', () => {
    const { consulta } = consultaCom(true, 99, OPCOES_OK);
    const filtro = montarFiltroLocadora(consulta);

    expect(filtro.opcoes[filtro.opcoes.length - 1]).toEqual({ valor: '99', rotulo: 'Locadora nº 99' });
    expect(filtro.valor).toBe('99');
  });

  it('enquanto as opções carregam, não entra opção extra', () => {
    const filtro = montarFiltroLocadora(consultaCom(true, 99, CARREGANDO).consulta);

    expect(filtro.opcoes).toEqual([]);
    expect(filtro.erro).toBeUndefined();
  });

  it('com erro, devolve a mensagem e não entra opção extra', () => {
    const filtro = montarFiltroLocadora(consultaCom(true, null, OPCOES_COM_ERRO).consulta);

    expect(filtro.erro).toBe('Falha de teste');
    expect(filtro.opcoes).toEqual([]);
    expect(filtro.valor).toBe('');
  });

  it('aoMudar troca a locadora pelo id lido do valor; valor vazio vira null (Todas)', () => {
    const { consulta, definirLocadora } = consultaCom(true, null, OPCOES_OK);
    const filtro = montarFiltroLocadora(consulta);

    filtro.aoMudar('2');
    expect(definirLocadora).toHaveBeenLastCalledWith(2);

    filtro.aoMudar('');
    expect(definirLocadora).toHaveBeenLastCalledWith(null);

    filtro.aoMudar('abc');
    expect(definirLocadora).toHaveBeenLastCalledWith(null);
  });
});
