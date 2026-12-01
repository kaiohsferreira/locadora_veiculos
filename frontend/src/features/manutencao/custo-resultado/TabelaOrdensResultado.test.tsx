import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_MANUTENCAO_EM_ABERTO, MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA, MENSAGEM_MANUTENCAO_STATUS_EXECUCAO } from '@/lib/mensagens';
import type { ManutencaoListaRetorno } from '@/types/manutencao';
import { TabelaOrdensResultado } from './TabelaOrdensResultado';

function ordem(partial: Partial<ManutencaoListaRetorno>): ManutencaoListaRetorno {
  return {
    idManutencao: 8841,
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Jeep',
    modelo: 'Renegade',
    fotoCapa: null,
    erroFotoCapa: null,
    tipo: 'PREVENTIVA',
    dataEntrada: '2026-11-10',
    dataEntradaStr: '10/11/2026',
    dataSaida: null,
    dataSaidaStr: '',
    kmRegistrado: 40120,
    oficina: 'Oficina Central',
    descricao: 'Troca de óleo',
    custo: null,
    custoStr: '',
    aberta: true,
    ...partial,
  };
}

const ABERTA = ordem({ idManutencao: 1, aberta: true, custo: null, custoStr: '' });
const ENCERRADA = ordem({
  idManutencao: 2,
  tipo: 'CORRETIVA',
  dataSaida: '2026-11-20',
  dataSaidaStr: '20/11/2026',
  custo: 250.5,
  custoStr: 'R$ 250,50',
  aberta: false,
});

function renderizar(itens: ManutencaoListaRetorno[], carregando = false): string {
  return renderToStaticMarkup(
    <TabelaOrdensResultado
      itens={itens}
      carregando={carregando}
      vazio={<span>VAZIO-DA-PAGINA</span>}
      aoFalharFotoCapa={vi.fn()}
      aoEncerrar={vi.fn()}
    />,
  );
}

/** Quantidade de cabeçalhos de coluna (th) no marcado. */
function quantidadeDeColunas(marcado: string): number {
  return (marcado.match(/<th /g) ?? []).length;
}

describe('TabelaOrdensResultado', () => {
  it('ordem aberta: "Em aberto" na saída, traço no custo nulo e a etiqueta "Em Execução"', () => {
    const marcado = renderizar([ABERTA]);
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_EM_ABERTO);
    expect(marcado).toContain('>—<');
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_STATUS_EXECUCAO);
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA);
  });

  it('ordem encerrada: data de saída e custo prontos do servidor, e a etiqueta "Concluída"', () => {
    const marcado = renderizar([ENCERRADA]);
    expect(marcado).toContain('20/11/2026');
    expect(marcado).toContain('R$ 250,50');
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA);
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_EM_ABERTO);
  });

  it('a data de entrada é o texto pronto do servidor', () => {
    expect(renderizar([ABERTA])).toContain('10/11/2026');
  });

  it('sem linhas, mostra o vazio da página; carregando mostra aria-busy e nenhum dado', () => {
    expect(renderizar([])).toContain('VAZIO-DA-PAGINA');
    const carregando = renderizar([ABERTA], true);
    expect(carregando).toContain('aria-busy="true"');
    expect(carregando).not.toContain('Jeep Renegade');
  });

  it('a oitava coluna "Ações Operacionais" vem depois de "Status"', () => {
    const marcado = renderizar([ABERTA]);
    expect(quantidadeDeColunas(marcado)).toBe(8);
    expect(marcado.indexOf('Ações Operacionais')).toBeGreaterThan(marcado.indexOf('>Status<'));
  });

  it('ordem aberta tem o botão "Encerrar OS" visível, e o número vai num trecho só para leitor de tela', () => {
    const marcado = renderizar([ABERTA]);
    expect(marcado).toContain('>Encerrar OS');
    expect(marcado).toContain('<span class="sr-only">#1</span>');
    expect(marcado).not.toContain('aria-label');
  });

  it('o botão Encerrar OS é posicionado (relative), para o número sr-only não escapar da rolagem da tabela', () => {
    const marcado = renderizar([ABERTA]);
    expect(marcado).toMatch(/<button[^>]*class="[^"]*\brelative\b[^"]*"/);
  });

  it('duas ordens abertas têm números diferentes no nome do botão', () => {
    const marcado = renderizar([ABERTA, { ...ABERTA, idManutencao: 3, placa: 'XYZ9K88' }]);
    expect(marcado).toContain('<span class="sr-only">#1</span>');
    expect(marcado).toContain('<span class="sr-only">#3</span>');
  });

  it('a quilometragem aparece depois da placa e antes do "OS #N", com milhar em pt-BR', () => {
    const marcado = renderizar([ABERTA]);
    const placa = marcado.indexOf('BRA2E19');
    const km = marcado.indexOf('40.120 km');
    const os = marcado.indexOf('OS #1');
    expect(km).toBeGreaterThan(-1);
    expect(km).toBeGreaterThan(placa);
    expect(os).toBeGreaterThan(km);
    // O trecho da quilometragem não quebra por dentro: a classe whitespace-nowrap fica no próprio span.
    expect(marcado).toMatch(/<span class="[^"]*\bwhitespace-nowrap\b[^"]*">40\.120 km<\/span>/);
    expect(renderizar([ordem({ kmRegistrado: 38500 })])).toContain('38.500 km');
  });

  it.each([
    { rotulo: 'nula', km: null },
    { rotulo: 'ausente', km: undefined },
    { rotulo: 'NaN', km: Number.NaN },
  ])('quilometragem $rotulo: o trecho não aparece, sem "undefined", "NaN" nem traço extra na célula do veículo', ({ km }) => {
    const marcado = renderizar([ordem({ kmRegistrado: km as unknown as number })]);
    expect(marcado).not.toContain(' km');
    expect(marcado).not.toContain('undefined');
    expect(marcado).not.toContain('NaN');
    expect(marcado).toContain('BRA2E19</span><span class="text-micro text-contorno">OS #8841</span>');
  });

  it('ordem encerrada não tem botão nenhum: a célula de ações fica vazia', () => {
    const marcado = renderizar([ENCERRADA]);
    expect(marcado).not.toContain('<button');
    expect(marcado).not.toContain('Encerrar OS');
    expect(marcado).not.toContain('Encerrar ordem #2');
  });

  it('o cabeçalho com "Ações Operacionais" aparece também no esqueleto de carregamento', () => {
    const carregando = renderizar([], true);
    expect(carregando).toContain('Ações Operacionais');
    expect(quantidadeDeColunas(carregando)).toBe(8);
  });

  it('o vazio ocupa as 8 colunas (colSpan 8)', () => {
    expect(renderizar([])).toContain('colSpan="8"');
  });
});
