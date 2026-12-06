import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TabelaOrdensResultado } from './TabelaOrdensResultado';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA, MENSAGEM_MANUTENCAO_ENCERRAR_OS } from '@/lib/mensagens';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { ManutencaoListaRetorno } from '@/types/manutencao';

const OPCOES: readonly OpcaoLocadoraConsulta[] = [
  { idLocadora: 1, nomeFantasia: 'Locadora Alfa', cidade: 'Cuiabá', uf: 'MT', desativada: false },
];

const ORDEM_ABERTA: ManutencaoListaRetorno = {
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
  descricao: null,
  custo: null,
  custoStr: '',
  aberta: true,
  idLocadora: 1,
  nomeLocadora: 'Locadora Alfa',
};

const SEM_OP = () => undefined;

/** Cabeçalhos reais da tabela (<th>); não conta o <thead>. */
function cabecalhosDe(marcado: string): string[] {
  return marcado.match(/<th[\s>][\s\S]*?<\/th>/g) ?? [];
}

function tabela(props: Partial<Parameters<typeof TabelaOrdensResultado>[0]>): string {
  return renderToStaticMarkup(
    <TabelaOrdensResultado itens={[ORDEM_ABERTA]} carregando={false} vazio={null} aoFalharFotoCapa={SEM_OP} aoEncerrar={SEM_OP} {...props} />,
  );
}

describe('TabelaOrdensResultado (tela 10): a equipe da plataforma', () => {
  it('locadora comum: sem Locadora, com Encerrar OS e oito colunas', () => {
    const marcado = tabela({});

    expect(marcado).not.toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}<`);
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_ENCERRAR_OS);
    expect(cabecalhosDe(marcado)).toHaveLength(8);
  });

  it('equipe: coluna Locadora depois de Veículo, sem o botão Encerrar OS e sem a coluna de ações', () => {
    const marcado = tabela({ somenteConsulta: true, mostrarLocadora: true, opcoesLocadoras: OPCOES });

    expect(marcado).toContain('Locadora Alfa');
    expect(marcado).toContain('Cuiabá/MT');
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_ENCERRAR_OS);
    expect(cabecalhosDe(marcado)).toHaveLength(8);
    expect(cabecalhosDe(marcado)[1]).toContain(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
  });
});
