// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import LayoutUsuariosPlataforma from './LayoutUsuariosPlataforma';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import { ROTULO_CARGO_FUNCIONARIO } from '@/types/enums';
import type { FuncionarioPlataforma, RespostaBuscaFuncionarios } from '@/types/plataformaUsuarios';
import {
  MENSAGEM_FALHA_CONEXAO,
  MENSAGEM_FUNCIONARIOS_AVISO_TETO,
  MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO,
  MENSAGEM_FUNCIONARIOS_DICA_BUSCA,
  MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO,
  MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO,
  MENSAGEM_FUNCIONARIOS_TITULO,
  MENSAGEM_FUNCIONARIOS_VAZIO,
  MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO,
  MENSAGEM_FUNCIONARIOS_BUSCA,
} from '@/lib/mensagens';
import FuncionariosPlataformaPagina from './FuncionariosPlataformaPagina';
import { CHAVE_PLATAFORMA_FUNCIONARIOS } from '../hooks/useUsuariosPlataforma';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_BUSCA = '/api/plataforma/funcionarios/busca';
const CAMINHO_LOCADORAS = '/api/plataforma/locadoras';
const CAMINHO_SITUACAO_MARINA = '/api/plataforma/funcionarios/1/situacao';
const CAMINHO_SITUACAO_RAFAEL = '/api/plataforma/funcionarios/2/situacao';
const TEXTO_LIMITE_REQUISICOES = 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
/** Frase do 409 de proprio acesso (ConstantsMessage.Equipe.cs, mesma do servidor). */
const TEXTO_PROPRIA_CONTA = 'Você não pode alterar o próprio acesso. Peça a outro administrador.';
const TEXTO_CONFIRMACAO_MARINA =
  'Desativar o acesso de Marina Souza? A pessoa não consegue mais entrar em até 1 minuto. Nada é apagado. Você pode reativar depois.';

const MARINA: FuncionarioPlataforma = {
  idFuncionario: 1,
  nome: 'Marina Souza',
  cpfMascarado: '123.***.***-45',
  matricula: '0007',
  cargo: 'ATENDENTE',
  email: 'marina@locadora.example',
  emailMascarado: false,
  ativo: true,
  idLocadora: 1,
  locadoraNomeFantasia: 'Atlas Locadora',
  locadoraAtiva: true,
};

const RAFAEL: FuncionarioPlataforma = {
  idFuncionario: 2,
  nome: 'Rafael Lima',
  cpfMascarado: '987.***.***-10',
  matricula: '0012',
  cargo: 'GESTOR_FROTA',
  email: 'r***@orion.example',
  emailMascarado: true,
  ativo: false,
  idLocadora: 2,
  locadoraNomeFantasia: 'Orion Rent',
  locadoraAtiva: false,
};

const LISTA: RespostaBuscaFuncionarios = {
  itens: [MARINA, RAFAEL],
  total: 2,
  pagina: 1,
  tamanhoPagina: 20,
  tipoBusca: 'NENHUM',
  limiteAtingido: false,
};

function prepararLocadoras(): void {
  definirRota('GET', CAMINHO_LOCADORAS, respondeCom({
    itens: [
      { idEmpresa: 1, nomeFantasia: 'Atlas Locadora' },
      { idEmpresa: 2, nomeFantasia: 'Orion Rent' },
    ],
    total: 2,
    pagina: 1,
    tamanhoPagina: 100,
  }));
}

/** A página dentro do layout das abas (como em rotas.tsx): o layout desenha o título e entrega a referência do foco. */
function TelaFuncionarios() {
  return (
    <Routes>
      <Route element={<LayoutUsuariosPlataforma />}>
        <Route path="*" element={<FuncionariosPlataformaPagina />} />
      </Route>
    </Routes>
  );
}

/** Monta a página com uma sonda de URL: `buscaUrl` devolve a query atual. */
function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarPagina(rota?: string): ResultadoRenderizacao & { buscaUrl: () => string } {
  const sonda = { busca: '' };
  const resultado = renderizarComoFuncionario(
    <>
      <TelaFuncionarios />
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

const chamadasBusca = () => chamadasDe('POST', CAMINHO_BUSCA);
/** Última chamada da busca (corpo com a página e os filtros). */
const ultimaBusca = () => chamadasBusca()[chamadasBusca().length - 1];

function titulo(): HTMLElement {
  return screen.getByRole('heading', { level: 1, name: MENSAGEM_FUNCIONARIOS_TITULO });
}

/** Espera um tempo curto para provar que nada foi chamado. */
function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('funcionários da plataforma em clique: lista aberta e busca', () => {
  it('a lista abre sem termo: corpo só com paginação; mostra colunas, CPF, e-mail, cargo e etiquetas', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    renderizarPagina();

    expect(await screen.findByText('Marina Souza')).toBeTruthy();
    const chamadas = chamadasBusca();
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toEqual({ pagina: 1, tamanhoPagina: 20 });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('123.***.***-45')).toBeTruthy();
    expect(within(tabela).getByText('0007, marina@locadora.example')).toBeTruthy();
    expect(within(tabela).getByText('0012, r***@orion.example')).toBeTruthy();
    expect(within(tabela).queryByRole('columnheader', { name: 'E-mail' })).toBeNull();
    expect(within(tabela).getByText(ROTULO_CARGO_FUNCIONARIO.ATENDENTE)).toBeTruthy();
    expect(within(tabela).getByText('Locadora desativada')).toBeTruthy();
    expect(within(tabela).getByText('Ativo')).toBeTruthy();
    expect(within(tabela).getByText('Inativo')).toBeTruthy();
  });

  it('digitar o termo não chama o servidor', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    await user.type(screen.getByRole('searchbox', { name: MENSAGEM_FUNCIONARIOS_BUSCA }), 'Marina');
    await esperar(150);

    expect(chamadasBusca()).toHaveLength(1);
  });

  it('o Enter manda o termo aparado no corpo', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    await user.type(screen.getByRole('searchbox', { name: MENSAGEM_FUNCIONARIOS_BUSCA }), '  Marina Souza {Enter}');

    await waitFor(() => expect(chamadasBusca()).toHaveLength(2));
    expect(chamadasBusca()[1].corpo).toEqual({ termo: 'Marina Souza', pagina: 1, tamanhoPagina: 20 });
  });

  it('o botão Buscar manda o termo no corpo', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    await user.type(screen.getByRole('searchbox', { name: MENSAGEM_FUNCIONARIOS_BUSCA }), 'Marina');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => expect(chamadasBusca()).toHaveLength(2));
    expect(chamadasBusca()[1].corpo).toMatchObject({ termo: 'Marina' });
  });

  it('termo inválido (duas letras) mostra a dica e NÃO chama o servidor', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    await user.type(screen.getByRole('searchbox', { name: MENSAGEM_FUNCIONARIOS_BUSCA }), 'ab{Enter}');

    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_DICA_BUSCA)).toBeTruthy();
    expect(chamadasBusca()).toHaveLength(1);
  });

  it('filtros aplicam na hora e vão no corpo: locadora, cargo e situação', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Locadora' }), '1');
    await waitFor(() => expect(ultimaBusca()?.corpo).toMatchObject({ idLocadora: 1, pagina: 1 }));

    await user.selectOptions(screen.getByRole('combobox', { name: 'Cargo' }), 'GESTOR_FROTA');
    await waitFor(() => expect(ultimaBusca()?.corpo).toMatchObject({ idLocadora: 1, cargo: 'GESTOR_FROTA' }));

    await user.click(screen.getByRole('button', { name: 'Inativos' }));
    await waitFor(() => expect(ultimaBusca()?.corpo).toMatchObject({ ativo: false }));

    await user.click(screen.getByRole('button', { name: 'Ativos' }));
    await waitFor(() => expect(ultimaBusca()?.corpo).toMatchObject({ ativo: true }));
  });

  it('paginação vai só até a página 5: com total de 250, a tela não oferece a página 6', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, (chamada) => {
      const pagina = (chamada.corpo as { pagina: number }).pagina;
      return { itens: [MARINA], total: 250, pagina, tamanhoPagina: 20, tipoBusca: 'NENHUM', limiteAtingido: true };
    });
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    // Rodapé textual: o limite de 100 linhas dá 5 páginas; a quinta é a última e Próxima fica desabilitada.
    for (const pagina of [2, 3, 4, 5]) {
      await user.click(screen.getByRole('button', { name: 'Próxima página' }));
      await waitFor(() => expect(ultimaBusca()?.corpo).toMatchObject({ pagina }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Próxima página' }).hasAttribute('disabled')).toBe(pagina === 5));
    }
    expect(chamadasBusca().every((chamada) => (chamada.corpo as { pagina: number }).pagina <= 5)).toBe(true);
  });

  it('com limiteAtingido a tela mostra o aviso de teto', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ ...LISTA, total: 150, limiteAtingido: true }));
    renderizarPagina();

    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_AVISO_TETO)).toBeTruthy();
  });

  it('regra do teto: com mais de 100, a paginação para na página 5 (100 linhas) e o aviso continua na tela', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, (chamada) => {
      const pagina = (chamada.corpo as { pagina: number }).pagina;
      return { itens: [MARINA], total: 250, pagina, tamanhoPagina: 20, tipoBusca: 'NENHUM', limiteAtingido: true };
    });
    renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    for (const pagina of [2, 3, 4, 5]) {
      await user.click(screen.getByRole('button', { name: 'Próxima página' }));
      await waitFor(() => expect(ultimaBusca()?.corpo).toMatchObject({ pagina }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Próxima página' }).hasAttribute('disabled')).toBe(pagina === 5));
    }
    expect(screen.getByText(MENSAGEM_FUNCIONARIOS_AVISO_TETO)).toBeTruthy();
    expect(chamadasBusca().every((chamada) => (chamada.corpo as { pagina: number }).pagina <= 5)).toBe(true);
  });

  it('regra do teto: com menos de 100 (uma página só), o aviso continua verdadeiro e Próxima já vem desabilitada', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ ...LISTA, total: 5, limiteAtingido: false }));
    renderizarPagina();
    await screen.findByText('Marina Souza');

    expect(screen.getByText(MENSAGEM_FUNCIONARIOS_AVISO_TETO)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próxima página' }).hasAttribute('disabled')).toBe(true);
  });

  it('vazio: sem filtro mostra a frase simples; com filtro, a frase de filtros', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, tipoBusca: 'NENHUM', limiteAtingido: false }));
    renderizarPagina();
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_VAZIO)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Inativos' }));
    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO)).toBeTruthy();
  });
});

describe('funcionários da plataforma em clique: erro da lista', () => {
  it('erro da lista mostra a frase e Tentar novamente, que refaz a consulta', async () => {
    prepararLocadoras();
    definirRota(
      'POST',
      CAMINHO_BUSCA,
      respostasEmSequencia(falhaCom(0, MENSAGEM_FALHA_CONEXAO), respondeCom(LISTA)),
    );
    renderizarComoFuncionario(<TelaFuncionarios />, { rota: CAMINHOS.plataformaUsuariosFuncionarios });
    const user = userEvent.setup();

    expect(await screen.findByText('Não foi possível carregar os funcionários.')).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FALHA_CONEXAO)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Marina Souza')).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_BUSCA).length).toBeGreaterThanOrEqual(2);
  });
});

describe('funcionários da plataforma em clique: desativar, reativar e erros', () => {
  it('desativar: a confirmação traz o nome; confirmar manda ativo false, avisa, refaz a busca e o foco vai para o título', async () => {
    prepararLocadoras();
    let desativada = false;
    definirRota('POST', CAMINHO_BUSCA, () => ({
      ...LISTA,
      itens: [desativada ? { ...MARINA, ativo: false } : MARINA, RAFAEL],
    }));
    definirRota('PATCH', CAMINHO_SITUACAO_MARINA, () => {
      desativada = true;
      return undefined;
    });
    renderizarPagina();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar acesso de Marina Souza' }));

    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO });
    expect(within(confirmacao).getByText(TEXTO_CONFIRMACAO_MARINA)).toBeTruthy();
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar acesso' }));

    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_MARINA)[0].corpo).toEqual({ ativo: false });
    await waitFor(() => expect(chamadasBusca().length).toBeGreaterThanOrEqual(2));
    await waitFor(() => expect(document.activeElement).toBe(titulo()));
  });

  it('409 (proprio acesso) vira aviso com a frase do servidor e a linha fica como estava', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    definirRota('PATCH', CAMINHO_SITUACAO_MARINA, falhaCom(409, TEXTO_PROPRIA_CONTA));
    renderizarPagina();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar acesso de Marina Souza' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO })).getByRole('button', { name: 'Desativar acesso' }));

    expect(await screen.findByText(TEXTO_PROPRIA_CONTA)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Desativar acesso de Marina Souza' })).toBeTruthy();
  });

  it('cancelar a confirmação não manda nada', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    definirRota('PATCH', CAMINHO_SITUACAO_MARINA, respondeCom(undefined));
    renderizarPagina();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar acesso de Marina Souza' }));
    await user.click(within(screen.getByRole('dialog', { name: MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO })).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO })).toBeNull());
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_MARINA)).toHaveLength(0);
  });

  it('reativar é direto (sem confirmação): manda ativo true e avisa', async () => {
    prepararLocadoras();
    let reativado = false;
    definirRota('POST', CAMINHO_BUSCA, () => ({ ...LISTA, itens: [MARINA, reativado ? { ...RAFAEL, ativo: true } : RAFAEL] }));
    definirRota('PATCH', CAMINHO_SITUACAO_RAFAEL, () => {
      reativado = true;
      return undefined;
    });
    renderizarPagina();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar acesso de Rafael Lima' }));

    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_RAFAEL)[0].corpo).toEqual({ ativo: true });
    expect(screen.queryByRole('dialog', { name: MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO })).toBeNull();
  });

  it('429 vira aviso e a linha fica como estava', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    definirRota('PATCH', CAMINHO_SITUACAO_RAFAEL, falhaCom(429, TEXTO_LIMITE_REQUISICOES));
    renderizarPagina();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar acesso de Rafael Lima' }));

    expect(await screen.findByText(TEXTO_LIMITE_REQUISICOES)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reativar acesso de Rafael Lima' })).toBeTruthy();
  });

  it('acessibilidade: com a ação em andamento, aria-disabled sem disabled; o segundo clique não manda outro PATCH; a chave troca o botão', async () => {
    prepararLocadoras();
    let reativado = false;
    definirRota('POST', CAMINHO_BUSCA, () => ({ ...LISTA, itens: [MARINA, reativado ? { ...RAFAEL, ativo: true } : RAFAEL] }));
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_RAFAEL, adiada.resposta);
    renderizarPagina();
    const user = userEvent.setup();
    const botao = await screen.findByRole('button', { name: 'Reativar acesso de Rafael Lima' });

    await user.click(botao);
    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(document.activeElement).toBe(botao);
    await user.click(botao);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_RAFAEL)).toHaveLength(1);

    reativado = true;
    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO)).toBeTruthy();
    expect(botao.isConnected).toBe(false);
    expect(await screen.findByRole('button', { name: 'Desativar acesso de Rafael Lima' })).toBeTruthy();
  });
});

describe('funcionários da plataforma em clique: privacidade do termo', () => {
  it('o termo não vai para a URL, para o armazenamento do navegador nem para a chave de cache, e sai do cache ao sair da tela', async () => {
    prepararLocadoras();
    definirRota('POST', CAMINHO_BUSCA, respondeCom(LISTA));
    const gravacoes = vi.spyOn(Storage.prototype, 'setItem');
    const tela = renderizarPagina();
    const user = userEvent.setup();
    await screen.findByText('Marina Souza');

    await user.type(screen.getByRole('searchbox', { name: MENSAGEM_FUNCIONARIOS_BUSCA }), 'Marina Souza{Enter}');
    await waitFor(() => expect(chamadasBusca()).toHaveLength(2));

    expect(tela.buscaUrl()).not.toContain('Marina');
    expect(gravacoes.mock.calls.some((args) => String(args[1]).includes('Marina'))).toBe(false);
    const chaves = tela.cliente.getQueryCache().findAll({ queryKey: [CHAVE_PLATAFORMA_FUNCIONARIOS] }).map((consulta) =>
      JSON.stringify(consulta.queryKey),
    );
    expect(chaves.length).toBeGreaterThan(0);
    expect(chaves.some((chave) => chave.includes('Marina'))).toBe(false);

    tela.unmount();
    await waitFor(() =>
      expect(tela.cliente.getQueryCache().findAll({ queryKey: [CHAVE_PLATAFORMA_FUNCIONARIOS] })).toHaveLength(0),
    );
  });
});
