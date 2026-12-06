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
      <TabelaVeiculos itens={[VEICULO]} carregando={false} vazio={<p>vazio da tela</p>} {...parcial} />
    </MemoryRouter>,
  );
}

/** Abertura e fechamento do link Detalhes da linha do veículo 7 (o href do cadastro). */
function linkDetalhes(marcado: string): string {
  const posicaoHref = marcado.indexOf('href="/back-office/frota/veiculos/7/editar"');
  const abertura = marcado.lastIndexOf('<a ', posicaoHref);
  return marcado.slice(abertura, marcado.indexOf('</a>', posicaoHref) + '</a>'.length);
}

describe('TabelaVeiculos (ajuste 1): o link Detalhes fica preso à caixa com rolagem', () => {
  it('o link Detalhes tem a classe relative, e o texto só para leitor de tela continua dentro dele', () => {
    const link = linkDetalhes(renderizar());

    expect(link).toContain('class="relative inline-flex h-8 items-center rounded-sm bg-steel-suave px-2.5 text-rotulo font-semibold');
    expect(link).toContain('<span class="sr-only"> do veículo BRA2E19</span>');
    expect(link).toContain('>Detalhes<');
  });

  it('cada linha tem o seu link Detalhes com relative (duas linhas, dois links)', () => {
    const marcado = renderizar({ itens: [VEICULO, { ...VEICULO, idVeiculo: 8, placa: 'ONX9A11' }] });

    expect(marcado.match(/<a class="relative inline-flex h-8 /g)).toHaveLength(2);
  });

  it('com o menu de três pontos (acoesStatus), o link Detalhes segue com relative', () => {
    const marcado = renderizar({ acoesStatus: { idEmAndamento: null, aoEscolher: () => undefined } });

    expect(linkDetalhes(marcado)).toContain('class="relative inline-flex h-8 ');
  });
});
