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
    />,
  );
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
});
