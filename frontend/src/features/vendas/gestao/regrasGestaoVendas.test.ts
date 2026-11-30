import { describe, expect, it } from 'vitest';
import { podeOperarVendas } from '@/features/vendas/permissoes';
import { rotuloEstoqueComercial, textoEstoqueComercial, textoSeloOperacional } from '@/lib/mensagensGestaoVendas';
import type { CargoFuncionario } from '@/types/enums';
import {
  chaveMenuNegociacao,
  itensMenuNegociacao,
  menuAbertoNaLista,
  negociacaoDaLista,
  trimestreDoAno,
} from './regrasGestaoVendas';

describe('menuAbertoNaLista (AJ2): o menu só fica aberto com a linha na lista atual', () => {
  const lista = [{ idPropostaCompra: 7 }, { idPropostaCompra: 9 }];

  it('mantém a chave quando a linha ainda está na lista, na tabela ou nos cartões', () => {
    expect(menuAbertoNaLista('tabela-7', lista)).toBe('tabela-7');
    expect(menuAbertoNaLista('cartoes-9', lista)).toBe('cartoes-9');
  });

  it('devolve nulo quando a linha saiu da lista (página, filtro ou atualização)', () => {
    expect(menuAbertoNaLista('tabela-8', lista)).toBeNull();
    expect(menuAbertoNaLista('tabela-8', [])).toBeNull();
  });

  it('sem menu aberto, nulo', () => {
    expect(menuAbertoNaLista(null, lista)).toBeNull();
  });
});

describe('negociacaoDaLista (AJ3): a janela mostra a linha da lista atual, ou nada', () => {
  it('devolve a própria linha da lista recebida (a versão nova, quando a lista é atualizada)', () => {
    const nova = { idPropostaCompra: 7, valor: 'novo' };

    expect(negociacaoDaLista([{ idPropostaCompra: 9, valor: 'outra' }, nova], 7)).toBe(nova);
  });

  it('linha que sumiu da lista: nulo, e nulo sem id', () => {
    expect(negociacaoDaLista([{ idPropostaCompra: 9 }], 7)).toBeNull();
    expect(negociacaoDaLista([{ idPropostaCompra: 7 }], null)).toBeNull();
  });
});

describe('trimestreDoAno (N3): primeiro e último dia de cada trimestre, em hora local', () => {
  it('cada trimestre começa e termina no mesmo número', () => {
    expect(trimestreDoAno(new Date(2026, 0, 1))).toBe(1);
    expect(trimestreDoAno(new Date(2026, 2, 31))).toBe(1);
    expect(trimestreDoAno(new Date(2026, 3, 1))).toBe(2);
    expect(trimestreDoAno(new Date(2026, 5, 30))).toBe(2);
    expect(trimestreDoAno(new Date(2026, 6, 1))).toBe(3);
    expect(trimestreDoAno(new Date(2026, 8, 30))).toBe(3);
    expect(trimestreDoAno(new Date(2026, 9, 1))).toBe(4);
    expect(trimestreDoAno(new Date(2026, 11, 31))).toBe(4);
  });

  it('a data de hoje (30/11/2026) dá "Q4 Operacional" no selo', () => {
    expect(textoSeloOperacional(trimestreDoAno(new Date(2026, 10, 30)))).toBe('Q4 Operacional');
  });
});

describe('itensMenuNegociacao e menu por cargo (N2, decisão M1)', () => {
  const OPERADORES: readonly CargoFuncionario[] = ['VENDEDOR', 'ADMINISTRADOR'];
  const SO_LEITURA: readonly CargoFuncionario[] = ['FINANCEIRO', 'ATENDENTE', 'GESTOR_FROTA', 'ADMINISTRATIVO'];

  it('VENDEDOR e ADMINISTRADOR recebem os dois itens, na ordem do pedido', () => {
    for (const cargo of OPERADORES) {
      expect(itensMenuNegociacao(podeOperarVendas(cargo)).map((item) => item.chave)).toEqual(['detalhes', 'veiculo']);
    }
  });

  it('os outros cargos e a sessão sem cargo não recebem nenhum item (e nenhum menu)', () => {
    for (const cargo of SO_LEITURA) {
      expect(itensMenuNegociacao(podeOperarVendas(cargo))).toEqual([]);
    }
    expect(itensMenuNegociacao(podeOperarVendas(null))).toEqual([]);
  });

  it('os rótulos dos dois itens são os textos aprovados', () => {
    expect(itensMenuNegociacao(true).map((item) => item.rotulo)).toEqual(['Ver detalhes da negociação', 'Abrir cadastro do veículo']);
    expect(itensMenuNegociacao(true).every((item) => item.perigoso === false)).toBe(true);
  });
});

describe('chaveMenuNegociacao: um menu aberto por vez, distinto entre tabela e cartões (N2)', () => {
  it('a mesma linha tem chaves diferentes na tabela e nos cartões', () => {
    expect(chaveMenuNegociacao('tabela', 7)).not.toBe(chaveMenuNegociacao('cartoes', 7));
  });

  it('linhas diferentes têm chaves diferentes na mesma lista', () => {
    expect(chaveMenuNegociacao('tabela', 7)).not.toBe(chaveMenuNegociacao('tabela', 8));
  });
});

describe('rodapé: textos do estoque comercial (N5)', () => {
  it('o rótulo leva o nome fantasia da locadora; sem nome (ou em branco), o rótulo genérico', () => {
    expect(rotuloEstoqueComercial('Rota Sul Locadora')).toBe('Status Rota Sul Locadora:');
    expect(rotuloEstoqueComercial('   ')).toBe('Status do estoque:');
    expect(rotuloEstoqueComercial(undefined)).toBe('Status do estoque:');
  });

  it('singular só para 1; zero e vários no plural; número com separador de milhar', () => {
    expect(textoEstoqueComercial(1)).toBe('1 unidade em estoque comercial');
    expect(textoEstoqueComercial(0)).toBe('0 unidades em estoque comercial');
    expect(textoEstoqueComercial(148)).toBe('148 unidades em estoque comercial');
    expect(textoEstoqueComercial(1234)).toBe('1.234 unidades em estoque comercial');
  });
});
