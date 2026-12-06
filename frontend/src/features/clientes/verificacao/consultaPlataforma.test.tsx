import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import type { ConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import type { EstadoOpcoesLocadoras } from '@/features/consulta-plataforma/hooks/useOpcoesLocadoras';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { ClienteFila } from '@/types/verificacaoCadastros';
import { DecisaoVerificacao } from './DecisaoVerificacao';
import { FiltrosFilaVerificacao } from './FiltrosFilaVerificacao';
import { ESTADO_LISTAGEM_FILA_INICIAL, filtroPendentes, montarFiltroFila } from './regras';
import { TabelaFilaVerificacao, type TabelaFilaVerificacaoProps } from './TabelaFilaVerificacao';

/** Visão da equipe da plataforma nas telas padrão: filtro "Locadora" e coluna. Fora dela, nada disso aparece. */

const RESPOSTA: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

const OPCOES_OK: EstadoOpcoesLocadoras = { data: RESPOSTA, isError: false, error: null };
const OPCOES_SEM_DADOS: EstadoOpcoesLocadoras = { data: undefined, isError: false, error: null };

function consultaEquipe(idLocadora: number | null = null): ConsultaPlataforma {
  return { ativo: true, idLocadora, definirLocadora: vi.fn(), opcoes: OPCOES_OK };
}

const CONSULTA_FORA_DA_EQUIPE: ConsultaPlataforma = {
  ativo: false,
  idLocadora: null,
  definirLocadora: vi.fn(),
  opcoes: OPCOES_SEM_DADOS,
};

const BASE: ClienteFila = {
  idCliente: 7,
  nome: 'Mariana Ribeiro de Souza',
  cpf: '32849180845',
  dataCadastro: '18/11/2026 09:00',
  status: 'PENDENTE',
  dataSolicitacao: '18/11/2026 09:30',
  dataVerificacao: null,
  justificativaRecusa: null,
};

const DA_ROTA_SUL: ClienteFila = { ...BASE, idLocadora: 1, nomeLocadora: 'Rota Sul' };
const DA_VELHA_FROTA: ClienteFila = { ...BASE, idLocadora: 2, nomeLocadora: 'Velha Frota' };

function filtros(consulta?: ConsultaPlataforma): string {
  return renderToStaticMarkup(
    <FiltrosFilaVerificacao busca="" aoMudarBusca={() => undefined} status="" aoMudarStatus={() => undefined} consulta={consulta} />,
  );
}

function tabela(parcial: Partial<TabelaFilaVerificacaoProps> = {}): string {
  return renderToStaticMarkup(
    <TabelaFilaVerificacao
      itens={[DA_ROTA_SUL]}
      carregando={false}
      vazio={<p>vazio da fila</p>}
      idSelecionado={null}
      aoAbrir={() => undefined}
      {...parcial}
    />,
  );
}

type ElementoReact = ReactElement<Record<string, unknown>>;

/** Caminhada sem DOM (o projeto não tem jsdom): chama os componentes de função e devolve os elementos que casam. */
function encontrar(no: ReactNode, predicado: (elemento: ElementoReact) => boolean): ElementoReact[] {
  if (no === null || no === undefined || typeof no === 'boolean' || typeof no === 'string' || typeof no === 'number') {
    return [];
  }
  if (Array.isArray(no)) {
    return no.flatMap((filho: ReactNode) => encontrar(filho, predicado));
  }
  if (!isValidElement<Record<string, unknown>>(no)) return [];

  const achados = predicado(no) ? [no] : [];
  const tipo = no.type;
  const expandido =
    typeof tipo === 'function' ? (tipo as (props: Record<string, unknown>) => ReactNode)(no.props) : null;
  return [...achados, ...encontrar(expandido, predicado), ...encontrar(no.props.children as ReactNode, predicado)];
}

describe('FiltrosFilaVerificacao: filtro "Locadora" só para a equipe', () => {
  it('fora da equipe, a barra é a mesma de hoje (sem o filtro e sem a consulta)', () => {
    expect(filtros(CONSULTA_FORA_DA_EQUIPE)).toBe(filtros());
    expect(filtros()).not.toContain('Todas as locadoras');
    expect(filtros()).not.toContain('>Locadora<');
  });

  it('equipe: o filtro entra com "Todas as locadoras" e as locadoras da lista', () => {
    const marcado = filtros(consultaEquipe());

    expect(marcado).toContain('>Todas as locadoras<');
    expect(marcado).toContain('>Rota Sul<');
    expect(marcado).toContain('>Velha Frota (desativada)<');
    expect(marcado).toMatch(/<option value=""[^>]*selected/);
  });

  it('equipe com uma locadora escolhida: essa aparece selecionada', () => {
    expect(filtros(consultaEquipe(1))).toMatch(/<option value="1"[^>]*selected/);
  });
});

describe('TabelaFilaVerificacao: coluna "Locadora" só para a equipe', () => {
  it('fora da equipe, sem a coluna e sem aria-describedby: a tabela é a mesma de hoje', () => {
    const marcado = tabela();

    expect(marcado).toBe(tabela({ comLocadora: false }));
    expect(marcado).not.toContain('>Locadora<');
    expect(marcado).not.toContain('aria-describedby');
  });

  it('equipe: a coluna Locadora entra logo depois do CPF e antes de data, status e ação', () => {
    const marcado = tabela({ comLocadora: true, opcoesLocadoras: RESPOSTA.itens });
    const posicao = (titulo: string) => marcado.indexOf(`>${titulo}<`);

    expect(posicao('CPF')).toBeGreaterThan(-1);
    expect(posicao('CPF')).toBeLessThan(posicao('Locadora'));
    expect(posicao('Locadora')).toBeLessThan(posicao('Data do cadastro'));
    expect(posicao('Data do cadastro')).toBeLessThan(posicao('Status'));
    expect(posicao('Status')).toBeLessThan(posicao('Ação'));
  });

  it('equipe: a célula mostra o nome da linha com cidade e UF das opções', () => {
    const marcado = tabela({ comLocadora: true, opcoesLocadoras: RESPOSTA.itens });

    expect(marcado).toContain('Rota Sul');
    expect(marcado).toContain('Campinas/SP');
  });

  it('equipe com opções carregando ou com erro: a célula segue com o nome da linha, sem cidade, e a lista não cai', () => {
    const marcado = tabela({ comLocadora: true, opcoesLocadoras: undefined });

    expect(marcado).toContain('Rota Sul');
    expect(marcado).not.toContain('Campinas');
    expect(marcado).toContain('Mariana Ribeiro de Souza');
  });

  it('equipe: locadora desativada aparece com a marca "(desativada)" na célula', () => {
    const marcado = tabela({ itens: [DA_VELHA_FROTA], comLocadora: true, opcoesLocadoras: RESPOSTA.itens });

    expect(marcado).toContain('Velha Frota');
    expect(marcado).toContain('(desativada)');
  });

  it('equipe: o botão de abrir aponta para a célula da locadora com aria-describedby', () => {
    const marcado = tabela({ comLocadora: true, opcoesLocadoras: RESPOSTA.itens });

    expect(marcado).toContain('id="locadora-cadastro-7-1"');
    expect(marcado).toContain('aria-describedby="locadora-cadastro-7-1"');
  });

  it('equipe: abrir a linha manda o par (cliente, locadora) da linha', () => {
    const abertos: Array<[number, number | null]> = [];
    const arvore = TabelaFilaVerificacao({
      itens: [DA_ROTA_SUL],
      carregando: false,
      vazio: null,
      idSelecionado: null,
      aoAbrir: (idCliente, idLocadora) => abertos.push([idCliente, idLocadora]),
      comLocadora: true,
      opcoesLocadoras: RESPOSTA.itens,
    });

    const linha = encontrar(arvore, (elemento) => elemento.type === 'tr' && typeof elemento.props.onClick === 'function')[0];
    (linha.props.onClick as () => void)();

    expect(abertos).toEqual([[7, 1]]);
  });

  it('equipe: o mesmo cliente em duas locadoras marca só a linha do par aberto', () => {
    const marcado = tabela({
      itens: [DA_ROTA_SUL, DA_VELHA_FROTA],
      idSelecionado: 7,
      locadoraSelecionada: 2,
      comLocadora: true,
      opcoesLocadoras: RESPOSTA.itens,
    });
    const linhas = marcado.split('<tr').filter((trecho) => trecho.includes('Mariana'));

    expect(linhas).toHaveLength(2);
    expect(linhas.filter((trecho) => trecho.includes('aria-selected="true"'))).toHaveLength(1);
    expect(linhas.find((trecho) => trecho.includes('aria-selected="true"'))).toContain('Velha Frota');
  });
});

describe('DecisaoVerificacao: a equipe não decide', () => {
  function decisao(parcial: Partial<Parameters<typeof DecisaoVerificacao>[0]> = {}): string {
    return renderToStaticMarkup(
      <DecisaoVerificacao
        status="PENDENTE"
        justificativa=""
        aoMudarJustificativa={() => undefined}
        enviando={false}
        decisaoEnviada={null}
        aoAprovar={() => undefined}
        aoRecusar={() => undefined}
        {...parcial}
      />,
    );
  }

  it('com somenteConsulta, a seção de decisão não aparece: sem botões, sem justificativa e sem o texto de apoio', () => {
    const marcado = decisao({ somenteConsulta: true });

    expect(marcado).toBe('');
    expect(marcado).not.toContain('Aprovar Cadastro');
    expect(marcado).not.toContain('<textarea');
  });

  it('sem somenteConsulta (fora da equipe), a decisão segue com os botões', () => {
    const marcado = decisao();

    expect(marcado).toContain('Aprovar Cadastro');
    expect(marcado).toContain('Recusar');
  });
});

describe('regras: o idLocadora entra no filtro só quando a tela manda', () => {
  it('montarFiltroFila sem o argumento fica como era (fora da equipe)', () => {
    const filtro = montarFiltroFila(ESTADO_LISTAGEM_FILA_INICIAL);

    expect(filtro).toEqual({ pagina: 1, tamanhoPagina: 10 });
    expect(filtro).not.toHaveProperty('idLocadora');
  });

  it('montarFiltroFila com "Todas" (null) e com uma locadora (número)', () => {
    expect(montarFiltroFila(ESTADO_LISTAGEM_FILA_INICIAL, null)).toHaveProperty('idLocadora', null);
    expect(montarFiltroFila(ESTADO_LISTAGEM_FILA_INICIAL, 2)).toHaveProperty('idLocadora', 2);
  });

  it('filtroPendentes sem o argumento fica como era; com a locadora, a contagem é dela', () => {
    expect(filtroPendentes()).toEqual({ pagina: 1, tamanhoPagina: 1, status: 'PENDENTE' });
    expect(filtroPendentes(3)).toEqual({ pagina: 1, tamanhoPagina: 1, status: 'PENDENTE', idLocadora: 3 });
  });
});
