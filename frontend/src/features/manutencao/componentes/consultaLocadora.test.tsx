import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { TabelaOrdensManutencao } from './TabelaOrdensManutencao';
import { LinhaAlertaRevisao } from './LinhaAlertaRevisao';
import { CabecalhoManutencao } from './CabecalhoManutencao';
import {
  MENSAGEM_CONSULTA_LOCADORA_DESATIVADA,
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
} from '@/lib/mensagens';
import {
  MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA,
  MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM,
  MENSAGEM_MANUTENCAO_VER_HISTORICO,
  mensagemManutencaoEncerrarTitulo,
} from '@/lib/mensagens';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { AlertaRevisaoRetorno, ManutencaoListaRetorno } from '@/types/manutencao';

const OPCOES: readonly OpcaoLocadoraConsulta[] = [
  { idLocadora: 1, nomeFantasia: 'Locadora Alfa', cidade: 'Cuiabá', uf: 'MT', desativada: false },
  { idLocadora: 2, nomeFantasia: 'Locadora Beta', cidade: 'Goiânia', uf: 'GO', desativada: true },
];

function ordem(id: number, aberta: boolean, idLocadora: number | null = 1, nomeLocadora: string | null = 'Locadora Alfa'): ManutencaoListaRetorno {
  return {
    idManutencao: id,
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Jeep',
    modelo: 'Renegade',
    fotoCapa: null,
    erroFotoCapa: null,
    tipo: 'PREVENTIVA',
    dataEntrada: '2026-11-10',
    dataEntradaStr: '10/11/2026',
    dataSaida: aberta ? null : '2026-11-20',
    dataSaidaStr: aberta ? '' : '20/11/2026',
    kmRegistrado: 40120,
    oficina: 'Oficina Central',
    descricao: null,
    custo: aberta ? null : 250.5,
    custoStr: aberta ? '' : 'R$ 250,50',
    aberta,
    idLocadora,
    nomeLocadora,
  };
}

const ALERTA_VERMELHO: AlertaRevisaoRetorno = {
  idVeiculo: 3,
  placa: 'BRA2E19',
  marca: 'Jeep',
  modelo: 'Renegade',
  categoriaNome: 'SUV',
  kmAtual: 40000,
  kmUltimaPreventiva: 30000,
  kmProximaRevisao: 40000,
  faltamKm: -50,
  percentualCiclo: 100.5,
  situacao: 'VENCIDA',
  fotoCapa: null,
  erroFotoCapa: null,
  idLocadora: 2,
  nomeLocadora: 'Locadora Beta',
};

const SEM_OP = () => undefined;

/** Cabeçalhos de coluna (<th scope="col">); a célula do veículo é <th scope="row"> e não entra. */
function cabecalhosDe(marcado: string): string[] {
  return marcado.match(/<th scope="col"[\s>][\s\S]*?<\/th>/g) ?? [];
}

function tabela(props: Partial<Parameters<typeof TabelaOrdensManutencao>[0]>): string {
  return renderToStaticMarkup(
    <TabelaOrdensManutencao
      itens={[ordem(8841, true), ordem(8842, false)]}
      carregando={false}
      vazio={null}
      aoFalharFotoCapa={SEM_OP}
      aoEncerrar={SEM_OP}
      {...props}
    />,
  );
}

describe('TabelaOrdensManutencao: a equipe da plataforma (consulta)', () => {
  it('fora da equipe: sem coluna Locadora, com o botão Encerrar OS da ordem aberta', () => {
    const marcado = tabela({});

    expect(marcado).not.toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}<`);
    expect(marcado).toContain(mensagemManutencaoEncerrarTitulo(8841));
  });

  it('com mostrarLocadora: a coluna Locadora vem logo depois de Veículo, com nome, cidade e a marca de desativada', () => {
    const marcado = tabela({
      mostrarLocadora: true,
      opcoesLocadoras: OPCOES,
      itens: [ordem(8841, true, 2, null), ordem(8842, false, 1, 'Locadora Alfa')],
    });

    expect(marcado).toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}<`);
    expect(marcado).toContain('Locadora Beta');
    expect(marcado).toContain(MENSAGEM_CONSULTA_LOCADORA_DESATIVADA);
    expect(marcado).toContain('Goiânia/GO');
    const cabecalhos = cabecalhosDe(marcado);
    expect(cabecalhos[1]).toContain(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
  });

  it('somenteConsulta: some o Encerrar OS e a coluna de ações', () => {
    const marcado = tabela({ somenteConsulta: true });

    expect(marcado).not.toContain(mensagemManutencaoEncerrarTitulo(8841));
    expect(cabecalhosDe(marcado)).toHaveLength(7);
  });

  it('a tabela de locadora comum continua com oito colunas', () => {
    expect(cabecalhosDe(tabela({}))).toHaveLength(8);
  });
});

function linhaAlerta(props: Partial<Parameters<typeof LinhaAlertaRevisao>[0]>): string {
  return renderToStaticMarkup(
    <table>
      <tbody>
        <LinhaAlertaRevisao alerta={ALERTA_VERMELHO} aoAbrirOrdem={SEM_OP} aoVerHistorico={SEM_OP} aoFalharFotoCapa={SEM_OP} {...props} />
      </tbody>
    </table>,
  );
}

describe('LinhaAlertaRevisao: a equipe da plataforma (consulta)', () => {
  it('locadora comum: mostra Bloquear para oficina e Ver histórico, sem a linha Locadora', () => {
    const marcado = linhaAlerta({});

    expect(marcado).toContain(MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA);
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_VER_HISTORICO);
    expect(marcado).not.toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}<`);
  });

  it('equipe, linha vermelha: some Bloquear para oficina, fica Ver histórico, e aparece a linha Locadora', () => {
    const marcado = linhaAlerta({ somenteConsulta: true, mostrarLocadora: true, opcoesLocadoras: OPCOES });

    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA);
    expect(marcado).toContain(MENSAGEM_MANUTENCAO_VER_HISTORICO);
    expect(marcado).toContain('Locadora Beta');
  });

  it('equipe, linha sem alerta vermelho: não há botão de ação nenhum', () => {
    const marcado = linhaAlerta({
      somenteConsulta: true,
      alerta: { ...ALERTA_VERMELHO, situacao: 'PROXIMA', faltamKm: 1200, percentualCiclo: 88 },
    });

    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM);
    expect(marcado).not.toContain(MENSAGEM_MANUTENCAO_VER_HISTORICO);
  });
});

describe('CabecalhoManutencao: o botão Abrir ordem', () => {
  it('locadora comum vê Abrir ordem; a equipe não', () => {
    const comBotao = renderToStaticMarkup(
      <MemoryRouter>
        <CabecalhoManutencao aoAbrirOrdem={SEM_OP} />
      </MemoryRouter>,
    );
    const semBotao = renderToStaticMarkup(
      <MemoryRouter>
        <CabecalhoManutencao aoAbrirOrdem={SEM_OP} somenteConsulta />
      </MemoryRouter>,
    );

    expect(comBotao).toContain(MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM);
    expect(semBotao).not.toContain(MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM);
  });
});
