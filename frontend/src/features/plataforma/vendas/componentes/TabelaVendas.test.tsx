// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ROTULO_COMPRAS_ESTAGIO_VENDA } from '@/lib/mensagens';
import type { EstagioDocumentacaoVenda, LinhaVenda } from '@/types/plataformaCompras';
import { TabelaVendas } from './TabelaVendas';

function venda(statusDocumentacao: EstagioDocumentacaoVenda, id: number): LinhaVenda {
  return {
    idVenda: id,
    idLocadora: 1,
    nomeLocadora: 'Locadora de Teste',
    cidadeLocadora: 'Campinas',
    ufLocadora: 'SP',
    locadoraDesativada: false,
    marcaVeiculo: 'Chevrolet',
    modeloVeiculo: 'Onix Plus LTZ',
    anoModelo: 2024,
    dataVenda: '2026-12-09',
    formaPagamento: 'FINANCIAMENTO',
    statusDocumentacao,
    valorVenda: 78900,
  };
}

describe('TabelaVendas: barra de documentação com nome acessível "Estágio N de 3"', () => {
  it.each([
    ['PENDENTE', 1],
    ['EM_TRANSFERENCIA', 2],
    ['CONCLUIDA', 3],
  ] as const)('o estágio %s tem o nome "Estágio %i de 3" na barra', (estagio, posicao) => {
    render(
      <TabelaVendas
        itens={[venda(estagio, 14)]}
        carregando={false}
        hrefGaveta={() => '#'}
        aoAbrir={vi.fn()}
      />,
    );
    expect(screen.getByRole('figure', { name: `Estágio ${posicao} de 3` })).toBeTruthy();
    expect(screen.getByText(ROTULO_COMPRAS_ESTAGIO_VENDA[estagio])).toBeTruthy();
  });
});
