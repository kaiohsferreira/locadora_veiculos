// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import {
  MENSAGEM_FALHA_CONEXAO,
  MENSAGEM_LOCADORAS_ERRO_DETALHE,
  MENSAGEM_LOCADORAS_ERRO_LISTA,
  MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA,
  MENSAGEM_LOCADORAS_SUCESSO_REATIVADA,
  MENSAGEM_LOCADORAS_VAZIO,
  MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO,
  MENSAGEM_PLATAFORMA_TITULO_LOCADORAS,
  TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA,
} from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { LocadoraPlataforma, LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';
import { CHAVE_PLATAFORMA_LOCADORAS } from '../hooks/useLocadorasPlataforma';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const CAMINHO_DETALHE_1 = `${CAMINHO_LISTA}/1`;
const CAMINHO_DETALHE_2 = `${CAMINHO_LISTA}/2`;
const CAMINHO_SITUACAO_1 = `${CAMINHO_LISTA}/1/situacao`;
const CAMINHO_SITUACAO_2 = `${CAMINHO_LISTA}/2/situacao`;
const ROTA_LISTA = '/back-office/plataforma/locadoras';
const NOME_PAINEL = 'Detalhes da locadora';

const ATLAS: LocadoraPlataforma = {
  idEmpresa: 1,
  nomeFantasia: 'Atlas Locadora',
  razaoSocial: 'Atlas Veículos Ltda',
  cnpj: '12.345.678/0001-90',
  cidade: 'Campinas',
  uf: 'SP',
  ativo: true,
  dataCadastro: '01/11/2026 14:32',
  totalVeiculos: 12,
  totalFuncionariosAtivos: 4,
};

const ORION: LocadoraPlataforma = {
  idEmpresa: 2,
  nomeFantasia: 'Orion Rent',
  razaoSocial: 'Orion Locações ME',
  cnpj: '98.765.432/0001-10',
  cidade: 'Sorocaba',
  uf: 'SP',
  ativo: false,
  dataCadastro: '15/10/2026',
  totalVeiculos: 3,
  totalFuncionariosAtivos: 1,
};

const DETALHE_ATLAS: LocadoraPlataformaDetalhe = {
  ...ATLAS,
  email: 'contato@atlas.example',
  telefone: '1930000000',
  cep: '13010000',
  logradouro: 'Rua A',
  numero: '100',
  complemento: null,
  bairro: 'Centro',
  totalFuncionariosInativos: 2,
  totalClientesAprovados: 30,
  totalReservasAbertas: 3,
  totalLocacoesAbertas: 2,
};

const DETALHE_ORION: LocadoraPlataformaDetalhe = {
  ...ORION,
  email: null,
  telefone: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  totalFuncionariosInativos: 0,
  totalClientesAprovados: 0,
  totalReservasAbertas: 0,
  totalLocacoesAbertas: 0,
};

const LISTA: Pagina<LocadoraPlataforma> = { itens: [ATLAS, ORION], total: 2, pagina: 1, tamanhoPagina: 20 };

const TEXTO_CONFIRMACAO_ATLAS =
  'Desativar Atlas Locadora? A equipe perde o acesso em até 1 minuto e os veículos saem da busca. ' +
  'Há 3 reservas e 2 locações em andamento. Elas não são canceladas, mas ninguém da locadora poderá atendê-las até você reativar. ' +
  'Você pode reativar depois.';

type Usuario = ReturnType<typeof userEvent.setup>;

function prepararLista(lista: Pagina<LocadoraPlataforma> = LISTA): void {
  definirRota('GET', CAMINHO_LISTA, respondeCom(lista));
}

/** Valor do campo do painel: o dd que vem logo depois do dt com o rótulo. */
function valorDoCampo(container: HTMLElement, rotulo: string): string | null {
  const termo = within(container).getByText(rotulo, { selector: 'dt' });
  return termo.nextElementSibling?.textContent ?? null;
}

function titulo(): HTMLElement {
  return screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_LOCADORAS });
}

/**
 * Abre o painel de detalhe pelo nome da locadora: na lista, o nome é o botão que abre o painel. Devolve o painel
 * (a região com o título "Detalhes da locadora").
 */
async function abrirPainel(user: Usuario, nome: string): Promise<HTMLElement> {
  await user.click(await screen.findByRole('button', { name: `Detalhes da locadora ${nome}` }));
  return screen.findByRole('complementary', { name: NOME_PAINEL });
}

/** Painel da Atlas aberto pelo nome, com o detalhe carregado (o e-mail dela aparece). */
async function abrirPainelCarregado(user: Usuario, nome: string): Promise<HTMLElement> {
  const painel = await abrirPainel(user, nome);
  await within(painel).findByText('contato@atlas.example');
  return painel;
}

/** Sonda: anota a query da URL a cada mudança de navegação (a rota em si não basta para ler `?locadora=`). */
function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

/** Monta a página com a sonda de URL; `buscaUrl` devolve a query atual (ex.: "?locadora=1" ou ""). */
function renderizarPagina(rota?: string): ResultadoRenderizacao & { buscaUrl: () => string } {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <LocadorasPlataformaPagina />
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    rota === undefined ? {} : { rota },
  );
  return { ...resultado, buscaUrl: () => sonda.busca };
}

describe('LocadorasPlataformaPagina em clique: lista', () => {
  it('mostra nome, cidade e UF, CNPJ, situação e equipe; sem colunas de veículos nem de ações', async () => {
    prepararLista();
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await screen.findByText('Atlas Locadora')).toBeTruthy();
    expect(screen.getByText('Campinas, SP')).toBeTruthy();
    expect(screen.getByText('12.345.678/0001-90')).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: 'Cidade' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Veículos' })).toBeNull();
    expect(screen.getByText('Ativa')).toBeTruthy();
    expect(screen.getByText('Desativada')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Detalhes da locadora Atlas Locadora' })).toBeTruthy();
    // Redesign de 11/12/2026: desativar e reativar ficam no painel de detalhe, não na linha.
    expect(screen.queryByRole('button', { name: /^Desativar locadora / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Reativar locadora / })).toBeNull();
  });

  it('a locadora desativada aparece com a situação Desativada; o painel dela oferece Reativar e não Desativar', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirPainel(user, 'Orion Rent');
    expect(await within(painel).findByRole('button', { name: 'Reativar' })).toBeTruthy();
    expect(within(painel).queryByRole('button', { name: 'Desativar locadora' })).toBeNull();
  });

  it('a tabela mostra só a data de cadastro (a hora fica na gaveta)', async () => {
    prepararLista();
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    await screen.findByText('Atlas Locadora');
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('01/11/2026')).toBeTruthy();
    expect(within(tabela).queryByText('01/11/2026 14:32')).toBeNull();
  });

  it('rodapé com uma única locadora: "de 1 locadora" (singular)', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [ATLAS], total: 1, pagina: 1, tamanhoPagina: 20 }));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    await screen.findByText('Atlas Locadora');
    expect(document.body.textContent).toContain('de 1 locadora');
    expect(document.body.textContent).not.toContain('de 1 locadoras');
  });

  it('carregando: a tabela aparece marcada como ocupada', () => {
    definirRota('GET', CAMINHO_LISTA, respostaAdiada().resposta);
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(document.querySelector('table')?.getAttribute('aria-busy')).toBe('true');
  });

  it('erro da lista: título, a mensagem pronta e Tentar novamente que refaz a consulta', async () => {
    definirRota('GET', CAMINHO_LISTA, respostasEmSequencia(falhaCom(0, MENSAGEM_FALHA_CONEXAO), respondeCom(LISTA)));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_LOCADORAS_ERRO_LISTA)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FALHA_CONEXAO)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Atlas Locadora')).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_LISTA).length).toBeGreaterThanOrEqual(2);
  });

  it('vazio sem filtro: mostra a frase de nenhuma locadora encontrada', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await screen.findByText(MENSAGEM_LOCADORAS_VAZIO)).toBeTruthy();
  });

  it('vazio com filtro: o filtro Ativas pede ATIVAS e mostra a frase com filtro', async () => {
    prepararLista();
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await screen.findByText('Atlas Locadora');
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));

    await user.click(screen.getByRole('button', { name: 'Ativas' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO)).toBeTruthy();
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas[chamadas.length - 1].parametros).toMatchObject({ situacao: 'ATIVAS', pagina: 1 });
  });

  it('filtro Desativadas pede a situação DESATIVADAS', async () => {
    prepararLista();
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await screen.findByText('Atlas Locadora');

    await user.click(screen.getByRole('button', { name: 'Desativadas' }));

    await waitFor(() => {
      const chamadas = chamadasDe('GET', CAMINHO_LISTA);
      expect(chamadas[chamadas.length - 1].parametros).toMatchObject({ situacao: 'DESATIVADAS' });
    });
  });

  it('busca com atraso: digitar manda a busca uma vez, depois da pausa, sem a busca parcial', async () => {
    prepararLista();
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await screen.findByText('Atlas Locadora');

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nome ou CNPJ' }), 'Atlas');

    await waitFor(() => {
      const comBusca = chamadasDe('GET', CAMINHO_LISTA).filter(
        (chamada) => (chamada.parametros as { busca?: string }).busca !== undefined,
      );
      expect(comBusca).toHaveLength(1);
      expect(comBusca[0].parametros).toMatchObject({ busca: 'Atlas', situacao: 'TODAS' });
    });
    expect(
      chamadasDe('GET', CAMINHO_LISTA).some((chamada) => (chamada.parametros as { busca?: string }).busca === 'Atl'),
    ).toBe(false);
  });

  it('paginação: a próxima página pede a página 2; se a última encolhe, volta para a última que existe', async () => {
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const pagina = (chamada.parametros as { pagina: number }).pagina;
      return { itens: [ATLAS], total: pagina === 2 ? 20 : 25, pagina, tamanhoPagina: 20 };
    });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await screen.findByText('Atlas Locadora');

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    await waitFor(() => {
      const paginas = chamadasDe('GET', CAMINHO_LISTA).map((chamada) => (chamada.parametros as { pagina: number }).pagina);
      expect(paginas).toContain(2);
      expect(paginas[paginas.length - 1]).toBe(1);
    });
  });
});

describe('LocadorasPlataformaPagina em clique: painel de detalhe', () => {
  it('Detalhes abre o painel com os dados e os números, e a URL leva só o id', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    const tela = renderizarPagina();
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Atlas Locadora');

    expect(await within(painel).findByText('contato@atlas.example')).toBeTruthy();
    expect(valorDoCampo(painel, 'Funcionários inativos')).toBe('2');
    expect(valorDoCampo(painel, 'Clientes aprovados')).toBe('30');
    expect(valorDoCampo(painel, 'Reservas em andamento')).toBe('3');
    expect(valorDoCampo(painel, 'Locações em andamento')).toBe('2');
    expect(within(painel).getByText('Rua A, 100 - Centro - 13010-000')).toBeTruthy();
    expect(valorDoCampo(painel, 'Telefone')).toBe('(19) 3000-0000');
    expect(valorDoCampo(painel, 'Cadastro')).toBe('01/11/2026 14:32');
    expect(tela.buscaUrl()).toBe('?locadora=1');
    expect(tela.buscaUrl()).not.toContain('Atlas');
  });

  it('Fechar fecha o painel e o foco volta ao botão Detalhes que o abriu', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const botaoDetalhes = await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' });
    await user.click(botaoDetalhes);
    const painel = await screen.findByRole('complementary', { name: NOME_PAINEL });
    await within(painel).findByText('contato@atlas.example');

    await user.click(within(painel).getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(botaoDetalhes));
  });

  it('fechar o painel tira o id da URL', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    const tela = renderizarPagina();
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Atlas Locadora');
    await within(painel).findByText('contato@atlas.example');
    expect(tela.buscaUrl()).toBe('?locadora=1');

    await user.click(within(painel).getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(tela.buscaUrl()).toBe(''));
  });

  it('?locadora=ID na URL abre o detalhe direto', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=2` });

    const painel = await screen.findByRole('complementary', { name: NOME_PAINEL });
    expect(await within(painel).findByText('Orion Locações ME')).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_DETALHE_2).length).toBeGreaterThanOrEqual(1);
  });

  it('?locadora com valor que não é id não abre o painel e não consulta o detalhe', async () => {
    prepararLista();
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=abc` });

    await screen.findByText('Atlas Locadora');
    expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull();
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/abc`)).toHaveLength(0);
  });

  it('detalhe que falha mostra o erro com Tentar novamente dentro do painel', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, falhaCom(404, 'A locadora informada não foi encontrada.'));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=1` });

    const painel = await screen.findByRole('complementary', { name: NOME_PAINEL });
    expect(await within(painel).findByText(MENSAGEM_LOCADORAS_ERRO_DETALHE)).toBeTruthy();
    expect(within(painel).getByText('A locadora informada não foi encontrada.')).toBeTruthy();
    expect(within(painel).getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });
});

describe('LocadorasPlataformaPagina em clique: desativar', () => {
  it('a confirmação mostra o nome e os dois números do detalhe, e avisa que a equipe perde o acesso', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS)).toBeTruthy();
    // O aviso que o operador lê antes de confirmar: a equipe da locadora perde o acesso.
    expect(within(confirmacao).getByText(/A equipe perde o acesso em até 1 minuto/)).toBeTruthy();
    expect(within(confirmacao).getByRole('button', { name: 'Desativar' }).hasAttribute('disabled')).toBe(false);
  });

  it('confirmação com uma reserva e nenhuma locação: a locação zerada não aparece e a consequência é no singular', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom({ ...DETALHE_ATLAS, totalReservasAbertas: 1, totalLocacoesAbertas: 0 }));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(
      await within(confirmacao).findByText(
        'Desativar Atlas Locadora? A equipe perde o acesso em até 1 minuto e os veículos saem da busca. ' +
          'Há 1 reserva em andamento. ' +
          'Ela não é cancelada, mas ninguém da locadora poderá atendê-la até você reativar. ' +
          'Você pode reativar depois.',
      ),
    ).toBeTruthy();
  });

  it('enquanto o detalhe da confirmação carrega, o botão de confirmar fica ocupado', async () => {
    prepararLista();
    // Primeira leitura (o painel) responde; a releitura que a confirmação faz fica pendente.
    const adiada = respostaAdiada();
    definirRota('GET', CAMINHO_DETALHE_1, respostasEmSequencia(respondeCom(DETALHE_ATLAS), adiada.resposta));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    const confirmar = within(confirmacao).getByRole('button', { name: 'Desativar' });
    expect(confirmar.getAttribute('aria-busy')).toBe('true');
    expect(confirmar.hasAttribute('disabled')).toBe(true);
    adiada.liberar(DETALHE_ATLAS);
  });

  it('confirmar manda PATCH com ativo false, avisa, atualiza a lista e o foco vai para o título', async () => {
    // A lista responde como o servidor depois do PATCH: a locadora sai de ativa.
    let desativada = false;
    definirRota('GET', CAMINHO_LISTA, () => ({
      ...LISTA,
      itens: [desativada ? { ...ATLAS, ativo: false } : ATLAS, ORION],
    }));
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, () => {
      desativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);

    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_1)[0].corpo).toEqual({ ativo: false });
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
    expect(chamadasDe('GET', CAMINHO_LISTA).length).toBeGreaterThanOrEqual(2);
  });

  it('cancelar não manda nada e devolve o foco ao botão Desativar locadora do painel', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    const botaoDesativar = within(painel).getByRole('button', { name: 'Desativar locadora' });
    await user.click(botaoDesativar);
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);

    await user.click(within(confirmacao).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Desativar locadora' })).toBeNull());
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_1)).toHaveLength(0);
    await waitFor(() => expect(document.activeElement).toBe(botaoDesativar));
  });

  it('409 vira aviso e o painel continua com a locadora como estava', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, falhaCom(409, TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);

    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText(TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA)).toBeTruthy();
    expect(within(painel).getByRole('button', { name: 'Desativar locadora' })).toBeTruthy();
  });

  it('429 vira aviso e o painel continua com a locadora como estava', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    // Texto de ConstantsMessage.ErroLimiteRequisicoes (back-end), o mesmo que o servidor devolve no 429.
    definirRota('PATCH', CAMINHO_SITUACAO_1, falhaCom(429, 'Muitas tentativas. Aguarde alguns instantes e tente novamente.'));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);

    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText('Muitas tentativas. Aguarde alguns instantes e tente novamente.')).toBeTruthy();
    expect(within(painel).getByRole('button', { name: 'Desativar locadora' })).toBeTruthy();
  });

  it('desativar no filtro Ativas: a locadora some da lista e o foco vai para o título', async () => {
    let desativada = false;
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const situacao = (chamada.parametros as { situacao: string }).situacao;
      if (situacao !== 'ATIVAS') return LISTA;
      return desativada ? { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 } : { itens: [ATLAS], total: 1, pagina: 1, tamanhoPagina: 20 };
    });
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, () => {
      desativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Ativas' }));
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO)).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
  });

  it('desativar pelo painel: a confirmação sai do painel, o painel fecha e o foco vai para o título', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, respondeCom(undefined));
    const tela = renderizarPagina();
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');

    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS)).toBeTruthy();
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_1)[0].corpo).toEqual({ ativo: false });
    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
    expect(tela.buscaUrl()).toBe('');
  });

  it('depois de desativar, a lista e o detalhe são buscados de novo (a família foi invalidada)', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);
    const detalhesAntes = chamadasDe('GET', CAMINHO_DETALHE_1).length;
    const listasAntes = chamadasDe('GET', CAMINHO_LISTA).length;

    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA);
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_DETALHE_1).length).toBeGreaterThan(detalhesAntes));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_LISTA).length).toBeGreaterThan(listasAntes));
  });
});

describe('confirmação lê o detalhe de novo e o painel mostra ação em andamento e recusa', () => {
  it('com um detalhe guardado (30 s, como na aplicação), abrir a confirmação refaz a leitura e mostra o número novo', async () => {
    let reservas = 3;
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, () => ({ ...DETALHE_ATLAS, totalReservasAbertas: reservas }));
    // Cache com tempo de frescor da aplicação (queryClient.ts, 30 s): o teste só prova o zero da confirmação com ele.
    const clienteComFrescor = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { cliente: clienteComFrescor });
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    const leiturasAntes = chamadasDe('GET', CAMINHO_DETALHE_1).length;
    reservas = 5;

    const painelDeNovo = await abrirPainel(user, 'Atlas Locadora');
    await user.click(within(painelDeNovo).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(await within(confirmacao).findByText(/Há 5 reservas e 2 locações em andamento\./)).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_DETALHE_1).length).toBeGreaterThan(leiturasAntes);
    expect(within(confirmacao).getByRole('button', { name: 'Desativar' }).getAttribute('aria-busy')).not.toBe('true');
  });

  it('a região de anúncio existe desde a abertura, vazia enquanto o detalhe carrega, e recebe o texto no mesmo nó', async () => {
    prepararLista();
    const adiada = respostaAdiada();
    definirRota('GET', CAMINHO_DETALHE_1, respostasEmSequencia(respondeCom(DETALHE_ATLAS), adiada.resposta));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    const regiao = confirmacao.querySelector('[aria-live="polite"]');

    expect(regiao).not.toBeNull();
    expect(regiao?.getAttribute('aria-atomic')).toBe('true');
    expect(regiao?.textContent).toBe('');

    adiada.liberar(DETALHE_ATLAS);
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);
    expect(confirmacao.querySelector('[aria-live="polite"]')).toBe(regiao);
    expect(regiao?.textContent).toContain('Há 3 reservas e 2 locações em andamento.');
  });

  it('painel com ação em andamento: o botão fica em aria-disabled (sem disabled) e um segundo clique não manda outro PATCH', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_2, adiada.resposta);
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=2` });
    const user = userEvent.setup();
    const painel = await screen.findByRole('complementary', { name: NOME_PAINEL });
    const reativar = await within(painel).findByRole('button', { name: 'Reativar' });

    await user.click(reativar);

    await waitFor(() => expect(reativar.getAttribute('aria-disabled')).toBe('true'));
    expect(reativar.hasAttribute('disabled')).toBe(false);
    await user.click(reativar);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_2)).toHaveLength(1);

    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_REATIVADA)).toBeTruthy();
  });

  it('409 da operadora ao desativar pelo painel vira aviso e o painel continua aberto', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    definirRota('PATCH', CAMINHO_SITUACAO_1, falhaCom(409, TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=1` });
    const user = userEvent.setup();
    const painel = await screen.findByRole('complementary', { name: NOME_PAINEL });
    await within(painel).findByText('contato@atlas.example');

    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByText(TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA)).toBeTruthy();
    expect(screen.getByRole('complementary', { name: NOME_PAINEL })).toBeTruthy();
  });
});

describe('confirmação sem reservas nem locações em andamento: a frase não traz as contagens', () => {
  it('as duas contagens em zero: a frase diz que não há nada em andamento, sem "Há" nem números', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom({ ...DETALHE_ATLAS, totalReservasAbertas: 0, totalLocacoesAbertas: 0 }));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(
      await within(confirmacao).findByText(
        'Desativar Atlas Locadora? A equipe perde o acesso em até 1 minuto e os veículos saem da busca. ' +
          'Não há reservas nem locações em andamento. ' +
          'Você pode reativar depois.',
      ),
    ).toBeTruthy();
    expect(within(confirmacao).queryByText(/Há /)).toBeNull();
    expect(within(confirmacao).queryByText(/0 reservas|0 locações/)).toBeNull();
  });
});

describe('confirmação com a releitura falha: o erro vem antes do número guardado e Desativar não libera', () => {
  it('detalhe guardado (30 s) e a releitura da confirmação falha com 429: aparece o erro, sem o número antigo, e Desativar fica em aria-disabled', async () => {
    prepararLista();
    definirRota(
      'GET',
      CAMINHO_DETALHE_1,
      respostasEmSequencia(respondeCom(DETALHE_ATLAS), falhaCom(429, 'Muitas tentativas. Aguarde alguns instantes e tente novamente.')),
    );
    definirRota('PATCH', CAMINHO_SITUACAO_1, respondeCom(undefined));
    const clienteComFrescor = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { cliente: clienteComFrescor });
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());

    const painelDeNovo = await abrirPainel(user, 'Atlas Locadora');
    await user.click(within(painelDeNovo).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(await within(confirmacao).findByText(MENSAGEM_LOCADORAS_ERRO_DETALHE)).toBeTruthy();
    expect(within(confirmacao).getByText('Muitas tentativas. Aguarde alguns instantes e tente novamente.')).toBeTruthy();
    expect(within(confirmacao).queryByText(/Há 3 reservas/)).toBeNull();
    const desativar = within(confirmacao).getByRole('button', { name: 'Desativar' });
    expect(desativar.getAttribute('aria-disabled')).toBe('true');
    expect(desativar.hasAttribute('disabled')).toBe(false);

    await user.click(desativar);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_1)).toHaveLength(0);
  });

  it('prova do cache: sem a falha, a mesma confirmação mostra o número e libera Desativar', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    const clienteComFrescor = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { cliente: clienteComFrescor });
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());

    const painelDeNovo = await abrirPainel(user, 'Atlas Locadora');
    await user.click(within(painelDeNovo).getByRole('button', { name: 'Desativar locadora' }));

    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    expect(await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS)).toBeTruthy();
    const desativar = within(confirmacao).getByRole('button', { name: 'Desativar' });
    expect(desativar.getAttribute('aria-disabled')).toBeNull();
  });
});

describe('foco pendente: a pessoa digitando na busca não perde o campo quando a ação conclui', () => {
  it('reativar no filtro Desativadas com o PATCH pendente: a pessoa vai para a busca, a locadora some e o foco fica no campo', async () => {
    let reativada = false;
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const situacao = (chamada.parametros as { situacao: string }).situacao;
      if (situacao !== 'DESATIVADAS') return LISTA;
      return reativada
        ? { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }
        : { itens: [ORION], total: 1, pagina: 1, tamanhoPagina: 20 };
    });
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_2, (chamada) => {
      reativada = true;
      return adiada.resposta(chamada);
    });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Desativadas' }));
    const painel = await abrirPainel(user, 'Orion Rent');
    await user.click(await within(painel).findByRole('button', { name: 'Reativar' }));

    const campo = screen.getByRole('searchbox');
    await user.click(campo);
    adiada.liberar(undefined);

    expect(await screen.findByText(MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    expect(document.activeElement).toBe(campo);
  });
});

describe('foco pendente: a recarga de uma ação não deixa pedido para mudanças posteriores', () => {
  it('ação cuja recarga devolve dados iguais; depois uma mudança de dados SEM ação não move o foco', async () => {
    let mudou = false;
    definirRota('GET', CAMINHO_LISTA, () => (mudou ? { itens: [ATLAS], total: 1, pagina: 1, tamanhoPagina: 20 } : LISTA));
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    definirRota('PATCH', CAMINHO_SITUACAO_2, respondeCom(undefined));
    const tela = renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Orion Rent');
    await user.click(await within(painel).findByRole('button', { name: 'Reativar' }));
    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_REATIVADA)).toBeTruthy();
    // O painel fechou e o botão dele saiu da tela: a decisão do foco cai no título.
    await waitFor(() => expect(document.activeElement).toBe(titulo()));

    (document.activeElement as HTMLElement | null)?.blur();
    mudou = true;
    await tela.cliente.invalidateQueries({ queryKey: [CHAVE_PLATAFORMA_LOCADORAS] });

    // A locadora reativada SAI da lista: a mudança é posterior à ação e não pode levar o foco.
    await waitFor(() => expect(screen.queryByText('Orion Rent')).toBeNull());
    expect(document.activeElement).not.toBe(titulo());
  });
});

describe('LocadorasPlataformaPagina em clique: reativar e acessibilidade', () => {
  it('reativar pelo painel manda ativo true direto, sem confirmação, e avisa', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    definirRota('PATCH', CAMINHO_SITUACAO_2, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Orion Rent');
    await user.click(await within(painel).findByRole('button', { name: 'Reativar' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_REATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_2)[0].corpo).toEqual({ ativo: true });
    expect(screen.queryByRole('dialog', { name: 'Desativar locadora' })).toBeNull();
  });

  it('reativar com a resposta pendente: aria-disabled sem disabled, o foco fica no botão, e um segundo clique não manda outro PATCH', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_2, adiada.resposta);
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Orion Rent');
    const botao = await within(painel).findByRole('button', { name: 'Reativar' });

    await user.click(botao);

    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(document.activeElement).toBe(botao);
    await user.click(botao);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_2)).toHaveLength(1);

    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_REATIVADA)).toBeTruthy();
  });

  it('depois de reativar, a lista traz a locadora de volta como ativa e o painel fecha', async () => {
    let reativada = false;
    definirRota('GET', CAMINHO_LISTA, () => ({
      ...LISTA,
      itens: [ATLAS, reativada ? { ...ORION, ativo: true } : ORION],
    }));
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    definirRota('PATCH', CAMINHO_SITUACAO_2, () => {
      reativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Orion Rent');

    await user.click(await within(painel).findByRole('button', { name: 'Reativar' }));

    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    await waitFor(() => expect(screen.getByText('Orion Rent').closest('tr')?.textContent).toContain('Ativa'));
  });

  it('reativar no filtro Desativadas: a locadora some da lista e o foco vai para o título', async () => {
    let reativada = false;
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const situacao = (chamada.parametros as { situacao: string }).situacao;
      if (situacao !== 'DESATIVADAS') return LISTA;
      return reativada ? { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 } : { itens: [ORION], total: 1, pagina: 1, tamanhoPagina: 20 };
    });
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    definirRota('PATCH', CAMINHO_SITUACAO_2, () => {
      reativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativadas' }));
    const painel = await abrirPainel(user, 'Orion Rent');
    await user.click(await within(painel).findByRole('button', { name: 'Reativar' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO)).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
  });

  it('reativar pelo painel: o painel fecha e o foco vai para o título', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_2, respondeCom(DETALHE_ORION));
    definirRota('PATCH', CAMINHO_SITUACAO_2, respondeCom(undefined));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainel(user, 'Orion Rent');
    await within(painel).findByText('Orion Locações ME');

    await user.click(within(painel).getByRole('button', { name: 'Reativar' }));

    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_REATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_2)[0].corpo).toEqual({ ativo: true });
    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
  });
});

describe('painel de detalhe: Esc de confirmação, erro do detalhe e saída (11/12/2026)', () => {
  it('Esc dentro da confirmação de desativar: o painel não fecha, e a confirmação fecha sem PATCH', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);

    await user.keyboard('{Escape}');
    expect(screen.getByRole('complementary', { name: NOME_PAINEL })).toBeTruthy();
    // Como no navegador, o Esc também manda "cancel" ao diálogo nativo, que o Modal fecha.
    fireEvent(confirmacao, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Desativar locadora' })).toBeNull());
    expect(screen.getByRole('complementary', { name: NOME_PAINEL })).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_1)).toHaveLength(0);
  });

  it('detalhe que falha: o painel traz Fechar e Tentar novamente (sem Desativar); Tentar novamente refaz a leitura e libera a ação', async () => {
    prepararLista();
    definirRota(
      'GET',
      CAMINHO_DETALHE_1,
      respostasEmSequencia(falhaCom(500, 'Falha ao carregar a locadora.'), respondeCom(DETALHE_ATLAS)),
    );
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: `${ROTA_LISTA}?locadora=1` });
    const user = userEvent.setup();
    const painel = await screen.findByRole('complementary', { name: NOME_PAINEL });

    expect(await within(painel).findByText(MENSAGEM_LOCADORAS_ERRO_DETALHE)).toBeTruthy();
    expect(within(painel).getByRole('button', { name: 'Fechar' })).toBeTruthy();
    expect(within(painel).queryByRole('button', { name: 'Desativar locadora' })).toBeNull();

    await user.click(within(painel).getByRole('button', { name: 'Tentar novamente' }));

    expect(await within(painel).findByText('contato@atlas.example')).toBeTruthy();
    expect(within(painel).getByRole('button', { name: 'Desativar locadora' })).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_DETALHE_1).length).toBeGreaterThanOrEqual(2);
  });
});

describe('painel de detalhe: foco, Esc e ação em andamento (11/12/2026)', () => {
  it('ao abrir, o foco vai ao título do painel', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');

    await waitFor(() => expect(document.activeElement).toBe(within(painel).getByRole('heading', { level: 2, name: NOME_PAINEL })));
  });

  it('Esc fecha o painel (sem diálogo) e o foco volta ao botão Detalhes que o abriu', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const botaoDetalhes = await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' });
    await user.click(botaoDetalhes);
    await screen.findByRole('complementary', { name: NOME_PAINEL });
    await within(await screen.findByRole('complementary', { name: NOME_PAINEL })).findByText('contato@atlas.example');

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('complementary', { name: NOME_PAINEL })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(botaoDetalhes));
  });

  it('Desativar locadora com a ação em andamento: aria-disabled sem disabled, sem segunda confirmação e sem outro PATCH', async () => {
    prepararLista();
    definirRota('GET', CAMINHO_DETALHE_1, respondeCom(DETALHE_ATLAS));
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_1, adiada.resposta);
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);
    const user = userEvent.setup();
    const painel = await abrirPainelCarregado(user, 'Atlas Locadora');
    await user.click(within(painel).getByRole('button', { name: 'Desativar locadora' }));
    const confirmacao = screen.getByRole('dialog', { name: 'Desativar locadora' });
    await within(confirmacao).findByText(TEXTO_CONFIRMACAO_ATLAS);
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    const botao = within(painel).getByRole('button', { name: 'Desativar locadora' });
    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);
    fireEvent.click(botao);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_1)).toHaveLength(1);
    expect(screen.getAllByRole('dialog', { name: 'Desativar locadora' })).toHaveLength(1);

    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA)).toBeTruthy();
  });
});
