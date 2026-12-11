import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { VeiculoRetorno } from '@/types/veiculos';
import { TabelaVeiculos } from './TabelaVeiculos';

// A tabela não chama a API: o cliente HTTP vira dublê (ele lê o navegador ao carregar, que não existe aqui).
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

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
  cor: 'Prata',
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

function renderizar(parcial: Partial<Parameters<typeof TabelaVeiculos>[0]> = {}): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <TabelaVeiculos
        itens={[VEICULO]}
        carregando={false}
        vazio={<p>vazio da tela</p>}
        idSelecionado={null}
        aoSelecionar={() => undefined}
        {...parcial}
      />
    </MemoryRouter>,
  );
}

describe('TabelaVeiculos (ajuste 1 do painel): o nome é o único controle da linha', () => {
  it('a linha tem o nome do veículo como botão de seleção, sem link Detalhes dentro dela', () => {
    const marcado = renderizar();

    expect(marcado).toMatch(/<button[^>]*type="button"[^>]*>Fiat Argo Drive 1\.0<\/button>/);
    expect(marcado).not.toContain('href="/back-office/frota/veiculos/7/editar"');
    expect(marcado).not.toContain('>Detalhes<');
  });

  it('cada linha tem o seu botão de seleção (duas linhas, dois botões)', () => {
    const marcado = renderizar({ itens: [VEICULO, { ...VEICULO, idVeiculo: 8, placa: 'ONX9A11', modelo: 'Onix' }] });

    expect(marcado.match(/<button[^>]*aria-pressed=/g)).toHaveLength(2);
  });
});
