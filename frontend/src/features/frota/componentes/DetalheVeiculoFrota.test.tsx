import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { VeiculoRetorno } from '@/types/veiculos';
import { DetalheVeiculoFrota } from './DetalheVeiculoFrota';
import { TabelaVeiculos } from './TabelaVeiculos';
import type { AcoesStatusTabelaVeiculos } from './TabelaVeiculos';

const VEICULO: VeiculoRetorno = {
  idVeiculo: 7,
  idCategoria: 2,
  categoriaNome: 'Grupo B',
  placa: 'BRA2E19',
  chassi: '9BD1237A8P849102',
  renavam: '00984521360',
  marca: 'Fiat',
  modelo: 'Argo Drive 1.0',
  anoFabricacao: 2023,
  anoModelo: 2024,
  cor: null,
  kmAtual: 24850,
  valorDiaria: 229,
  valorDiariaStr: 'R$ 229,00',
  valorVenda: null,
  valorVendaStr: '',
  status: 'DISPONIVEL',
  dataAquisicao: null,
  dataAquisicaoStr: '',
  fornecedor: null,
  numeroNotaFiscalCompra: null,
  locadoraNomeFantasia: 'Rota Sul',
  locadoraCidade: 'Campinas',
  locadoraUf: 'SP',
  fotoCapa: null,
  erroFotoCapa: null,
};

const OUTRO_VEICULO: VeiculoRetorno = { ...VEICULO, idVeiculo: 8, placa: 'CTA4F20', marca: 'Chevrolet', modelo: 'Onix', status: 'LOCADO' };

function acoes(idEmAndamento: number | null = null): AcoesStatusTabelaVeiculos {
  return { idEmAndamento, aoEscolher: vi.fn() };
}

function renderizarDetalhe(props: Parameters<typeof DetalheVeiculoFrota>[0]): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DetalheVeiculoFrota {...props} />
    </MemoryRouter>,
  );
}

function renderizarTabela(idSelecionado: number | null): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <TabelaVeiculos
        itens={[VEICULO, OUTRO_VEICULO]}
        carregando={false}
        vazio={null}
        idSelecionado={idSelecionado}
        aoSelecionar={() => undefined}
      />
    </MemoryRouter>,
  );
}

describe('DetalheVeiculoFrota: painel ao lado da tabela', () => {
  it('mostra o nome, a situação, a placa, o km e o chassi do veículo selecionado', () => {
    const marcado = renderizarDetalhe({ veiculo: VEICULO, podeEditar: false });

    expect(marcado).toContain('aria-label="Fiat Argo Drive 1.0"');
    expect(marcado).toContain('<h2');
    expect(marcado).toContain('Fiat Argo Drive 1.0');
    expect(marcado).toContain('Grupo B');
    expect(marcado).toContain('BRA2E19');
    expect(marcado).toContain('2023');
  });

  it('com o veículo nulo, mostra a orientação para selecionar um veículo na tabela', () => {
    const marcado = renderizarDetalhe({ veiculo: null, podeEditar: true });

    expect(marcado).toContain('Selecione um veículo na tabela para ver os detalhes.');
    expect(marcado).not.toContain('<h2');
  });

  it('Ver detalhes aponta para o caminho de edição do veículo, para todos', () => {
    const marcado = renderizarDetalhe({ veiculo: VEICULO, podeEditar: false });

    expect(marcado).toContain('href="/back-office/frota/veiculos/7/editar"');
    expect(marcado).toContain('Ver detalhes');
  });

  it('Editar só aparece para quem pode editar', () => {
    expect(renderizarDetalhe({ veiculo: VEICULO, podeEditar: true })).toContain('>Editar<');
    expect(renderizarDetalhe({ veiculo: VEICULO, podeEditar: false })).not.toContain('>Editar<');
  });

  it('sem ações de status (quem só consulta), o painel não mostra botões de troca', () => {
    const marcado = renderizarDetalhe({ veiculo: VEICULO, podeEditar: false });

    expect(marcado).not.toContain('Enviar para manutenção');
    expect(marcado).not.toContain('Dar baixa');
  });

  it('com ações de status, mostra os botões de troca do status atual', () => {
    const marcado = renderizarDetalhe({ veiculo: VEICULO, podeEditar: true, acoesStatus: acoes() });

    expect(marcado).toContain('Enviar para manutenção');
    expect(marcado).toContain('Dar baixa');
  });

  it('enquanto uma troca está em andamento, os botões de troca ficam desligados', () => {
    const marcado = renderizarDetalhe({ veiculo: VEICULO, podeEditar: true, acoesStatus: acoes(7) });

    const botoesDeTroca = marcado.match(/<button[^>]*>(?:Enviar para manutenção|Dar baixa)<\/button>/g) ?? [];
    expect(botoesDeTroca.length).toBeGreaterThan(0);
    for (const botao of botoesDeTroca) {
      expect(botao).toContain('disabled=""');
    }
  });

  it('a baixa usa o estilo de perigo; a manutenção, o secundário', () => {
    const marcado = renderizarDetalhe({ veiculo: VEICULO, podeEditar: true, acoesStatus: acoes() });

    expect(marcado).toMatch(/<button[^>]*bg-erro[^>]*>Dar baixa<\/button>/);
    expect(marcado).not.toMatch(/<button[^>]*bg-erro[^>]*>Enviar para manutenção<\/button>/);
  });
});

describe('TabelaVeiculos: seleção de linha pelo nome do veículo', () => {
  it('o nome do veículo selecionado vem com aria-pressed="true" e a linha destacada', () => {
    const marcado = renderizarTabela(7);

    expect(marcado).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Fiat Argo Drive 1\.0<\/button>/);
    expect(marcado).toMatch(/<button[^>]*aria-pressed="false"[^>]*>Chevrolet Onix<\/button>/);
    expect(marcado).toContain('bg-cinza-medio');
  });

  it('sem seleção, nenhum nome vem marcado como pressionado', () => {
    const marcado = renderizarTabela(null);

    expect(marcado).not.toContain('aria-pressed="true"');
  });

  it('a tabela não tem coluna de ações', () => {
    const marcado = renderizarTabela(7);

    expect(marcado).not.toContain('>Ações<');
  });
});
