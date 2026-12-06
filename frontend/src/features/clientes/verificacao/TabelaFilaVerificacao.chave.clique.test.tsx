// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { mensagemVerificacaoAbrirCadastro } from '@/lib/mensagens';
import type { ClienteFila } from '@/types/verificacaoCadastros';
import { TabelaFilaVerificacao } from './TabelaFilaVerificacao';

const NOME = 'Mariana Ribeiro de Souza';

/** O mesmo cliente (mesmo idCliente) aparece em duas locadoras: a linha é a chave cliente x locadora. */
const MESMO_CLIENTE_EM_DUAS_LOCADORAS: readonly ClienteFila[] = [
  {
    idCliente: 7,
    nome: NOME,
    cpf: '32849180845',
    dataCadastro: '18/11/2026 09:00',
    status: 'PENDENTE',
    dataSolicitacao: '18/11/2026 09:30',
    dataVerificacao: null,
    justificativaRecusa: null,
    idLocadora: 1,
    nomeLocadora: 'Rota Sul',
  },
  {
    idCliente: 7,
    nome: NOME,
    cpf: '32849180845',
    dataCadastro: '18/11/2026 09:00',
    status: 'PENDENTE',
    dataSolicitacao: '18/11/2026 09:30',
    dataVerificacao: null,
    justificativaRecusa: null,
    idLocadora: 2,
    nomeLocadora: 'Velha Frota',
  },
];

/** Textos que o React usa no aviso de chave repetida (versões 18 e 19). */
const PADRAO_CHAVE_REPETIDA = /same key|two children with the same key/i;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('TabelaFilaVerificacao: chave da linha inclui a locadora', () => {
  it('o mesmo cliente em duas locadoras: as duas linhas aparecem e o React não avisa chave repetida', () => {
    const erros = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(
      <TabelaFilaVerificacao
        itens={MESMO_CLIENTE_EM_DUAS_LOCADORAS}
        carregando={false}
        vazio={<p>vazio da fila</p>}
        idSelecionado={null}
        aoAbrir={() => undefined}
        comLocadora
      />,
    );

    // Uma linha por locadora: cada botão de abrir é o da própria linha.
    expect(screen.getAllByRole('button', { name: mensagemVerificacaoAbrirCadastro(NOME) })).toHaveLength(2);
    expect(document.getElementById('locadora-cadastro-7-1')).not.toBeNull();
    expect(document.getElementById('locadora-cadastro-7-2')).not.toBeNull();

    const avisosDeChave = erros.mock.calls
      .map((argumentos) => argumentos.map((argumento) => String(argumento)).join(' '))
      .filter((texto) => PADRAO_CHAVE_REPETIDA.test(texto));
    expect(avisosDeChave).toEqual([]);
  });

  it('na ordem inversa das duas locadoras, as linhas também aparecem sem aviso de chave repetida', () => {
    const erros = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(
      <TabelaFilaVerificacao
        itens={[...MESMO_CLIENTE_EM_DUAS_LOCADORAS].reverse()}
        carregando={false}
        vazio={<p>vazio da fila</p>}
        idSelecionado={null}
        aoAbrir={() => undefined}
        comLocadora
      />,
    );

    expect(screen.getAllByRole('button', { name: mensagemVerificacaoAbrirCadastro(NOME) })).toHaveLength(2);
    const avisosDeChave = erros.mock.calls
      .map((argumentos) => argumentos.map((argumento) => String(argumento)).join(' '))
      .filter((texto) => PADRAO_CHAVE_REPETIDA.test(texto));
    expect(avisosDeChave).toEqual([]);
  });
});
