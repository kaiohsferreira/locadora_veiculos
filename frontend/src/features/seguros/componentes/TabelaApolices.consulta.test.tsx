import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { Apolice } from '@/types/seguros';
import { TabelaApolices } from './TabelaApolices';

const APOLICE: Apolice = {
  idSeguro: 3,
  idVeiculo: 7,
  placaVeiculo: 'BRA2E19',
  seguradora: 'Porto Seguro',
  numeroApolice: 'AP-1001',
  dataInicio: '2026-01-01',
  dataInicioStr: '01/01/2026',
  dataFim: '2027-01-01',
  dataFimStr: '01/01/2027',
  valorPremio: 1200,
  valorPremioStr: 'R$ 1.200,00',
  cobertura: 'Compreensiva',
  diasParaVencer: 200,
  venceEm60Dias: false,
  idLocadora: 2,
  nomeLocadora: 'Rota Sul Locadora',
};

const OPCOES: readonly OpcaoLocadoraConsulta[] = [
  { idLocadora: 2, nomeFantasia: 'Rota Sul Locadora', cidade: 'Curitiba', uf: 'PR', desativada: true },
];

function renderizar(parcial: Partial<Parameters<typeof TabelaApolices>[0]> = {}): string {
  return renderToStaticMarkup(
    <TabelaApolices itens={[APOLICE]} carregando={false} vazio={<p>vazio da tela</p>} aoFiltrarVeiculo={() => undefined} {...parcial} />,
  );
}

describe('TabelaApolices com a locadora da equipe da plataforma', () => {
  it('fora da equipe, sem coluna nem linha Locadora', () => {
    const marcado = renderizar();

    expect(marcado).not.toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}<`);
    expect(marcado).not.toContain('Rota Sul Locadora');
  });

  it('na equipe, a coluna Locadora (com a marca de desativada) entra na tabela e na lista do celular', () => {
    const marcado = renderizar({ mostrarLocadora: true, opcoesLocadoras: OPCOES });

    expect(marcado).toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}<`);
    expect(marcado).toContain('Rota Sul Locadora');
    expect(marcado).toContain('Curitiba/PR');
    expect(marcado).toContain('(desativada)');
  });

  it('na equipe, a linha Locadora fica no cartão do celular, depois da placa', () => {
    const marcado = renderizar({ mostrarLocadora: true, opcoesLocadoras: OPCOES });
    const cartao = marcado.slice(marcado.indexOf('<ul'));

    expect(cartao.indexOf('BRA2E19')).toBeLessThan(cartao.indexOf('Rota Sul Locadora'));
  });

  it('com a locadora em erro (opções undefined), o nome da própria linha aparece', () => {
    const marcado = renderizar({ mostrarLocadora: true, opcoesLocadoras: undefined });

    expect(marcado).toContain('Rota Sul Locadora');
    expect(marcado).not.toContain('(desativada)');
  });
});
