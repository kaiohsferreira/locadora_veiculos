import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_MANUTENCAO_EM_ABERTO,
  MENSAGEM_MANUTENCAO_ENCERRAR_OS,
  MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA,
  MENSAGEM_MANUTENCAO_STATUS_EXECUCAO,
  mensagemManutencaoEncerrarTitulo,
} from '@/lib/mensagens';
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

function renderizar(itens: ManutencaoListaRetorno[], carregando = false, somenteConsulta = false): string {
  return renderToStaticMarkup(
    <TabelaOrdensResultado
      itens={itens}
      carregando={carregando}
      vazio={<span>VAZIO-DA-PAGINA</span>}
      aoFalharFotoCapa={vi.fn()}
      aoEncerrar={vi.fn()}
      somenteConsulta={somenteConsulta}
    />,
  );
}

/** Quantidade de cabeçalhos de coluna (th com scope col) no marcado. */
function quantidadeDeColunas(marcado: string): number {
  return (marcado.match(/<th scope="col"/g) ?? []).length;
}

const TITULOS_DO_DESENHO = ['Veículo e placa', 'Tipo', 'Entrada', 'Oficina', 'Custo total', 'Status', 'Ações'];

describe('TabelaOrdensResultado: colunas e estados da linha', () => {
  it('tem as colunas do protótipo, na ordem, sem a coluna Saída', () => {
    const marcado = renderizar([ABERTA]);
    let posicao = -1;
    for (const titulo of TITULOS_DO_DESENHO) {
      const nova = marcado.indexOf(`>${titulo}<`, posicao + 1);
      expect(nova).toBeGreaterThan(posicao);
      posicao = nova;
    }
    expect(marcado).not.toContain('>Saída<');
    expect(quantidadeDeColunas(marcado)).toBe(7);
  });

  it('ordem aberta: Em execução na etiqueta, "Em aberto" no custo e o botão Encerrar ordem', () => {
    const marcado = renderizar([ABERTA]);
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_STATUS_EXECUCAO);
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_EM_ABERTO);
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA);
    expect(marcado).toContain(`>${MENSAGEM_MANUTENCAO_ENCERRAR_OS}<`);
  });

  it('ordem encerrada: entrada, custo pronto do servidor e a etiqueta Concluída, sem botão', () => {
    const marcado = renderizar([ENCERRADA]);
    expect(marcado).toContain('10/11/2026');
    expect(marcado).toContain('R$ 250,50');
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA);
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_EM_ABERTO);
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_ENCERRAR_OS);
  });

  it('a placa e a OS ficam na célula do veículo, e a descrição embaixo da oficina', () => {
    const marcado = renderizar([ABERTA]);
    expect(marcado).toContain('Jeep Renegade');
    expect(marcado).toContain('BRA2E19');
    expect(marcado).toContain('OS #1');
    expect(marcado).toContain('Troca de óleo');
  });

  it('sem linhas, mostra o vazio da página com as colunas ocupadas; carregando mostra aria-busy e nenhum dado', () => {
    expect(renderizar([])).toContain('VAZIO-DA-PAGINA');
    expect(renderizar([])).toContain('colSpan="7"');
    const carregando = renderizar([ABERTA], true);
    expect(carregando).toContain('aria-busy="true"');
    expect(carregando).not.toContain('Jeep Renegade');
    expect(quantidadeDeColunas(carregando)).toBe(7);
  });
});

describe('TabelaOrdensResultado: botão Encerrar ordem', () => {
  it('ordem aberta tem o botão com nome acessível da OS, e o número difere entre ordens', () => {
    const marcado = renderizar([ABERTA, { ...ABERTA, idManutencao: 3, placa: 'XYZ9K88' }]);
    expect(marcado).toContain(`aria-label="${mensagemManutencaoEncerrarTitulo(1)}"`);
    expect(marcado).toContain(`aria-label="${mensagemManutencaoEncerrarTitulo(3)}"`);
  });

  it('ordem encerrada não tem botão nenhum', () => {
    const marcado = renderizar([ENCERRADA]);
    expect(marcado).not.toContain('<button');
    expect(marcado).not.toContain(mensagemManutencaoEncerrarTitulo(2));
  });

  it('a equipe da plataforma (só consulta) não vê a coluna Ações nem o botão', () => {
    const marcado = renderizar([ABERTA], false, true);
    expect(marcado).not.toContain('>Ações<');
    expect(marcado).not.toContain('<button');
    expect(quantidadeDeColunas(marcado)).toBe(6);
  });
});

describe('TabelaOrdensResultado: tabela e tokens', () => {
  it('a tabela tem rolagem própria no bloco e usa só tokens (sem as cores antigas)', () => {
    const marcado = renderizar([ABERTA]);
    expect(marcado).toContain('overflow-x-auto');
    expect(marcado).not.toMatch(/steel|navy|orange-acao|texto-desenho/);
  });

  it('nenhum uso de font-tabular: o número usa text-corpo-denso com peso médio', () => {
    const marcado = renderizar([ABERTA, ENCERRADA]);
    expect(marcado).not.toContain('font-tabular');
    expect(marcado).toContain('text-corpo-denso font-medium');
  });
});
