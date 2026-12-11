// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ROTULO_COMPRAS_SITUACAO_PROPOSTA } from '@/lib/mensagens';
import { CLASSES_FUNDO_SITUACAO } from '@/components/ui/situacoes';
import type { LinhaProposta, SituacaoPropostaCompra } from '@/types/plataformaCompras';
import { TabelaPropostas } from './TabelaPropostas';

function proposta(situacao: SituacaoPropostaCompra, id: number): LinhaProposta {
  return {
    idPropostaCompra: id,
    idLocadora: 1,
    nomeLocadora: 'Rota Sul Veículos',
    cidadeLocadora: 'Campinas',
    ufLocadora: 'SP',
    locadoraDesativada: false,
    marcaVeiculo: 'Jeep',
    modeloVeiculo: 'Renegade',
    anoModelo: 2025,
    dataProposta: '2026-12-10T10:00:00',
    situacao,
    valorVenda: 100000,
    valorEntrada: 20000,
    numeroParcelas: 48,
    valorParcela: 890,
  };
}

/** Classe de fundo do selo: o texto do selo é o próprio elemento que recebe as classes de tom. */
function fundoDoSelo(rotulo: string): string {
  const selo = screen.getByText(rotulo);
  return selo.className;
}

describe('TabelaPropostas: tom do selo de situação (protótipo PlPropostas)', () => {
  it('RECUSADA aparece em vermelho (tom de perigo, como "Recusada" no protótipo)', () => {
    render(
      <TabelaPropostas
        itens={[proposta('RECUSADA', 38)]}
        carregando={false}
        hrefGaveta={() => '#'}
        aoAbrir={vi.fn()}
      />,
    );
    const classes = fundoDoSelo(ROTULO_COMPRAS_SITUACAO_PROPOSTA.RECUSADA);
    expect(classes).toContain(CLASSES_FUNDO_SITUACAO.atraso);
    expect(classes).not.toContain(CLASSES_FUNDO_SITUACAO.neutra);
  });

  it('CANCELADA aparece em tom neutro (como "Expirada" no protótipo), e não em vermelho', () => {
    render(
      <TabelaPropostas
        itens={[proposta('CANCELADA', 36)]}
        carregando={false}
        hrefGaveta={() => '#'}
        aoAbrir={vi.fn()}
      />,
    );
    const classes = fundoDoSelo(ROTULO_COMPRAS_SITUACAO_PROPOSTA.CANCELADA);
    expect(classes).toContain(CLASSES_FUNDO_SITUACAO.neutra);
    expect(classes).not.toContain(CLASSES_FUNDO_SITUACAO.atraso);
  });
});
