// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { chaveCategorias } from '@/features/frota/hooks/chavesVeiculos';
import {
  MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS,
  MENSAGEM_FALHA_CONEXAO,
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_BOTAO_CANCELAR,
  MENSAGEM_PLATAFORMA_BOTAO_NOVA,
  MENSAGEM_PLATAFORMA_BOTAO_SALVAR,
  MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO,
  MENSAGEM_PLATAFORMA_ERRO_LISTA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO,
  MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR,
  MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA,
  MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA,
  MENSAGEM_PLATAFORMA_SUCESSO_SALVA,
  MENSAGEM_PLATAFORMA_VAZIO_COM_FILTRO,
  TEXTO_SERVIDOR_CATEGORIA_EM_USO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO,
} from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { CategoriaPlataforma } from '@/types/plataforma';
import CategoriasPlataformaPagina from './CategoriasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/categorias';
const CAMINHO_CATEGORIAS = '/api/categorias';
const CAMINHO_SITUACAO_SUV = `${CAMINHO_LISTA}/1/situacao`;
const CAMINHO_SITUACAO_SEDAN = `${CAMINHO_LISTA}/2/situacao`;

const SUV: CategoriaPlataforma = {
  idCategoria: 1,
  nome: 'SUV',
  descricao: 'Utilitário',
  valorDiariaBase: 180,
  valorDiariaBaseStr: 'R$ 180,00',
  ativa: true,
  totalVeiculosAtivos: 3,
};

const SEDAN_DESATIVADA: CategoriaPlataforma = {
  idCategoria: 2,
  nome: 'Sedan',
  descricao: null,
  valorDiariaBase: 90,
  valorDiariaBaseStr: 'R$ 90,00',
  ativa: false,
  totalVeiculosAtivos: 0,
};

const LISTA: Pagina<CategoriaPlataforma> = {
  itens: [SUV, SEDAN_DESATIVADA],
  total: 2,
  pagina: 1,
  tamanhoPagina: 20,
};

function prepararLista(lista: Pagina<CategoriaPlataforma> = LISTA): void {
  definirRota('GET', CAMINHO_LISTA, respondeCom(lista));
}

/** Preenche nome e diária da gaveta aberta. A diária é digitada crua e a máscara a leva para "R$ 250,00". */
async function preencherGaveta(
  dialogo: HTMLElement,
  user: ReturnType<typeof userEvent.setup>,
  nome: string,
  diariaDigitada: string,
): Promise<void> {
  const campoNome = within(dialogo).getByRole('textbox', { name: /^Nome/ });
  await user.clear(campoNome);
  await user.type(campoNome, nome);
  await user.type(within(dialogo).getByRole('textbox', { name: /Diária base/ }), diariaDigitada);
}

/** Texto que o servidor manda no 429 (ConstantsMessage.ErroLimiteRequisicoes): a tela mostra como aviso, sem trocar. */
const MENSAGEM_LIMITE_REQUISICOES = 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';

describe('categorias da plataforma em clique: 429 aparece como aviso na lista e nas ações', () => {
  it('lista com 429: título da tela, a mensagem que o servidor mandou e Tentar novamente', async () => {
    definirRota('GET', CAMINHO_LISTA, falhaCom(429, MENSAGEM_LIMITE_REQUISICOES));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_ERRO_LISTA)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_LIMITE_REQUISICOES)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });

  it('desativar com 429: o aviso mostra a mensagem do servidor, a linha segue na lista e o Desativar volta a valer', async () => {
    prepararLista();
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, falhaCom(429, MENSAGEM_LIMITE_REQUISICOES));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });

    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));

    expect(await screen.findByText(MENSAGEM_LIMITE_REQUISICOES)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA)).toBeNull();
    const botao = screen.getByRole('button', { name: 'Desativar categoria SUV' });
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_SUV)).toHaveLength(1);
  });

  it('reativar com 429: o aviso mostra a mensagem do servidor e a linha segue como estava', async () => {
    prepararLista();
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, falhaCom(429, MENSAGEM_LIMITE_REQUISICOES));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));

    expect(await screen.findByText(MENSAGEM_LIMITE_REQUISICOES)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reativar categoria Sedan' })).toBeTruthy();
  });

  it('salvar nova categoria com 429: a gaveta segue aberta com a mensagem do servidor, sem salvar nada', async () => {
    prepararLista();
    definirRota('POST', CAMINHO_CATEGORIAS, falhaCom(429, MENSAGEM_LIMITE_REQUISICOES));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });

    await preencherGaveta(dialogo, user, 'Pickup', '25000');
    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));

    expect(await within(dialogo).findByText(MENSAGEM_LIMITE_REQUISICOES)).toBeTruthy();
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA })).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_SUCESSO_SALVA)).toBeNull();
    expect(chamadasDe('POST', CAMINHO_CATEGORIAS)).toHaveLength(1);
  });

  it('editar com 429: a gaveta segue aberta com a mensagem do servidor, sem a confirmação de gravação', async () => {
    prepararLista();
    definirRota('PUT', `${CAMINHO_CATEGORIAS}/1`, falhaCom(429, MENSAGEM_LIMITE_REQUISICOES));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Editar categoria SUV' }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });

    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));

    expect(await within(dialogo).findByText(MENSAGEM_LIMITE_REQUISICOES)).toBeTruthy();
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_SUCESSO_SALVA)).toBeNull();
    expect(chamadasDe('PUT', `${CAMINHO_CATEGORIAS}/1`)).toHaveLength(1);
  });
});

describe('CategoriasPlataformaPagina em clique', () => {
  it('lista: mostra nome, situação, veículos e as ações; o botão da linha leva o nome da categoria; a diária base não aparece na lista', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);

    expect(await screen.findByText('SUV')).toBeTruthy();
    expect(screen.getByText('Desativada')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Veículos' })).toBeTruthy();
    // Redesign de 11/12/2026 (protótipo PlCategorias.html): a coluna Diária base saiu da lista; o valor fica no formulário.
    expect(screen.queryByRole('columnheader', { name: 'Diária base' })).toBeNull();
    expect(screen.queryByText(/180,00/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Editar categoria SUV' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Desativar categoria SUV' })).toBeTruthy();
  });

  it('categoria desativada não tem Editar: só Reativar', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);

    await screen.findByText('Sedan');
    expect(screen.queryByRole('button', { name: 'Editar categoria Sedan' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Reativar categoria Sedan' })).toBeTruthy();
  });

  it('carregando: a tabela aparece marcada como ocupada', () => {
    definirRota('GET', CAMINHO_LISTA, respostaAdiada().resposta);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);

    expect(document.querySelector('table')?.getAttribute('aria-busy')).toBe('true');
  });

  it('erro da lista: título da tela e Tentar novamente, sem a mensagem técnica', async () => {
    definirRota('GET', CAMINHO_LISTA, falhaCom(0, MENSAGEM_FALHA_CONEXAO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_ERRO_LISTA)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FALHA_CONEXAO)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });

  it('filtro Ativas pede a situação ATIVAS; sem resultado mostra a frase do filtro', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await screen.findByText('SUV');
    // A resposta vazia só vale para o filtro: a primeira carga já trouxe as linhas.
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));

    await user.click(screen.getByRole('button', { name: 'Ativas' }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_VAZIO_COM_FILTRO)).toBeTruthy();
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas[chamadas.length - 1].parametros).toMatchObject({ situacao: 'ATIVAS', pagina: 1 });
  });

  it('nova categoria: envia o corpo aparado, avisa e fecha a gaveta', async () => {
    prepararLista();
    definirRota('POST', CAMINHO_CATEGORIAS, respondeCom({ ...SUV, idCategoria: 9 }));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });

    await preencherGaveta(dialogo, user, '  Pickup  ', '25000');
    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_SALVA)).toBeTruthy();
    const envios = chamadasDe('POST', CAMINHO_CATEGORIAS);
    expect(envios).toHaveLength(1);
    expect(envios[0].corpo).toEqual({ nome: 'Pickup', descricao: null, valorDiariaBase: 250 });
    await waitFor(() => expect(screen.queryByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR })).toBeNull());
  });

  it('nome repetido (409) marca o campo Nome e a gaveta segue aberta', async () => {
    prepararLista();
    definirRota('POST', CAMINHO_CATEGORIAS, falhaCom(409, TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });

    await preencherGaveta(dialogo, user, 'SUV', '18000');
    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));

    expect(await within(dialogo).findByText(TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO)).toBeTruthy();
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA })).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_SUCESSO_SALVA)).toBeNull();
  });

  it('nome que fica vazio depois do servidor (400 sem mapa de erros): a frase vai para o campo Nome, com foco e ligada a ele, gaveta aberta e sem aviso geral', async () => {
    prepararLista();
    definirRota('POST', CAMINHO_CATEGORIAS, falhaCom(400, TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });

    await preencherGaveta(dialogo, user, 'SUV', '18000');
    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));

    const frase = await within(dialogo).findByText(TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO);
    const campoNome = within(dialogo).getByRole('textbox', { name: /^Nome/ });
    expect(campoNome.getAttribute('aria-invalid')).toBe('true');
    const idsDescricao = (campoNome.getAttribute('aria-describedby') ?? '').split(' ');
    expect(idsDescricao.some((id) => document.getElementById(id) === frase)).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(campoNome));
    expect(screen.getAllByText(TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO)).toHaveLength(1);
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA })).toBeTruthy();
  });

  it('editar: a gaveta abre com os valores da linha e o PUT leva os valores novos', async () => {
    prepararLista();
    definirRota('PUT', `${CAMINHO_CATEGORIAS}/1`, respondeCom(undefined));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Editar categoria SUV' }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });
    expect((within(dialogo).getByRole('textbox', { name: /^Nome/ }) as HTMLInputElement).value).toBe('SUV');

    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));

    await waitFor(() => expect(chamadasDe('PUT', `${CAMINHO_CATEGORIAS}/1`)).toHaveLength(1));
    expect(chamadasDe('PUT', `${CAMINHO_CATEGORIAS}/1`)[0].corpo).toEqual({
      nome: 'SUV',
      descricao: 'Utilitário',
      valorDiariaBase: 180,
    });
  });

  it('desativar: pede confirmação, manda ativo false e avisa', async () => {
    prepararLista();
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, respondeCom(undefined));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });

    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_SUV)[0].corpo).toEqual({ ativo: false });
  });

  it('desativar com categoria em uso (409) mostra o aviso e a linha segue na lista', async () => {
    prepararLista();
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, falhaCom(409, TEXTO_SERVIDOR_CATEGORIA_EM_USO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });

    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));

    expect(await screen.findByText(TEXTO_SERVIDOR_CATEGORIA_EM_USO)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Desativar categoria SUV' })).toBeTruthy();
  });

  it('reativar: sem confirmação, manda ativo true e avisa', async () => {
    prepararLista();
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, respondeCom(undefined));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_SEDAN)[0].corpo).toEqual({ ativo: true });
    expect(screen.queryByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO })).toBeNull();
  });

  it('reativar com nome repetido (409) vira aviso', async () => {
    prepararLista();
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, falhaCom(409, TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO)).toBeTruthy();
  });

  it('reativar no filtro Desativadas: a linha some e o foco vai para o título, e não se perde', async () => {
    let reativada = false;
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const situacao = (chamada.parametros as { situacao: string }).situacao;
      if (situacao !== 'DESATIVADAS') return LISTA;
      return reativada
        ? { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }
        : { itens: [SEDAN_DESATIVADA], total: 1, pagina: 1, tamanhoPagina: 20 };
    });
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, () => {
      reativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativadas' }));
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));

    const titulo = await screen.findByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS });
    await waitFor(() => expect(document.activeElement).toBe(titulo));
    expect(screen.queryByRole('button', { name: 'Reativar categoria Sedan' })).toBeNull();
  });

  it('painel: Cancelar fecha o painel e o foco volta ao botão Editar que o abriu', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const botaoEditar = await screen.findByRole('button', { name: 'Editar categoria SUV' });
    await user.click(botaoEditar);
    const painel = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });

    await user.click(within(painel).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_CANCELAR }));

    await waitFor(() => expect(screen.queryByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(botaoEditar));
  });

  it('painel: ao abrir, o foco vai ao título do painel e a linha aberta fica marcada (aria-current)', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Editar categoria SUV' }));
    const painel = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });

    await waitFor(() =>
      expect(document.activeElement).toBe(within(painel).getByRole('heading', { level: 2, name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })),
    );
    expect(screen.getByRole('cell', { name: 'SUV' }).closest('tr')?.getAttribute('aria-current')).toBe('true');
  });

  it('painel: Esc fecha o painel (sem diálogo) e o foco volta ao botão Editar que o abriu', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const botaoEditar = await screen.findByRole('button', { name: 'Editar categoria SUV' });
    await user.click(botaoEditar);
    const painel = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });
    await waitFor(() => expect(document.activeElement).toBe(within(painel).getByRole('heading', { level: 2 })));

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(botaoEditar));
  });

  it('categoria desativada: o nome abre o painel só de leitura (descrição, diária base e Fechar), sem formulário nem Salvar', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Sedan' }));

    const painel = screen.getByRole('complementary', { name: 'Sedan' });
    expect(within(painel).getByText(/90,00/)).toBeTruthy();
    expect(within(painel).getByText(MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA)).toBeTruthy();
    expect(within(painel).queryByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR })).toBeNull();
    expect(within(painel).queryByRole('textbox')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(within(painel).getByRole('heading', { level: 2, name: 'Sedan' })));
  });

  it('leitura: Fechar fecha o painel e o foco volta ao nome da categoria', async () => {
    prepararLista();
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const nome = await screen.findByRole('button', { name: 'Sedan' });
    await user.click(nome);
    const painel = screen.getByRole('complementary', { name: 'Sedan' });

    await user.click(within(painel).getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Sedan' })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(nome));
  });

  it('painel: Esc com envio em curso não fecha o painel', async () => {
    prepararLista();
    const adiada = respostaAdiada();
    definirRota('PUT', `${CAMINHO_CATEGORIAS}/1`, adiada.resposta);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Editar categoria SUV' }));
    const painel = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });
    await user.click(within(painel).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));
    await waitFor(() => expect(chamadasDe('PUT', `${CAMINHO_CATEGORIAS}/1`)).toHaveLength(1));

    await user.keyboard('{Escape}');

    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeTruthy();
    adiada.liberar(SUV);
  });

  it('paginação: a próxima página pede a página 2; se a última encolhe, volta para a última que existe', async () => {
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const pagina = (chamada.parametros as { pagina: number }).pagina;
      return { itens: [SUV], total: pagina === 2 ? 20 : 25, pagina, tamanhoPagina: 20 };
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await screen.findByText('SUV');

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    await waitFor(() => {
      const paginas = chamadasDe('GET', CAMINHO_LISTA).map((chamada) => (chamada.parametros as { pagina: number }).pagina);
      expect(paginas).toContain(2);
      expect(paginas[paginas.length - 1]).toBe(1);
    });
  });

  it('invalida a lista pública de categorias ao criar, editar, desativar e reativar', async () => {
    prepararLista();
    definirRota('POST', CAMINHO_CATEGORIAS, respondeCom({ ...SUV, idCategoria: 9 }));
    definirRota('PUT', `${CAMINHO_CATEGORIAS}/1`, respondeCom(undefined));
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, respondeCom(undefined));
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, respondeCom(undefined));
    const tela = renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const publica = (): boolean | undefined => tela.cliente.getQueryState(chaveCategorias())?.isInvalidated;
    await screen.findByText('SUV');

    tela.cliente.setQueryData(chaveCategorias(), { marcador: 'criar' });
    await user.click(screen.getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const dialogoNova = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });
    await preencherGaveta(dialogoNova, user, 'Pickup', '25000');
    await user.click(within(dialogoNova).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));
    await waitFor(() => expect(publica()).toBe(true));

    tela.cliente.setQueryData(chaveCategorias(), { marcador: 'editar' });
    await user.click(screen.getByRole('button', { name: 'Editar categoria SUV' }));
    const dialogoEdicao = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });
    await user.click(within(dialogoEdicao).getByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_SALVAR }));
    await waitFor(() => expect(publica()).toBe(true));

    tela.cliente.setQueryData(chaveCategorias(), { marcador: 'desativar' });
    await user.click(screen.getByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));
    await waitFor(() => expect(publica()).toBe(true));

    tela.cliente.setQueryData(chaveCategorias(), { marcador: 'reativar' });
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));
    await waitFor(() => expect(publica()).toBe(true));
  });

  it('reativar com a resposta pendente: o botão fica em aria-disabled (sem disabled), com o foco, e um segundo clique não manda outro PATCH', async () => {
    prepararLista();
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, adiada.resposta);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const botao = await screen.findByRole('button', { name: 'Reativar categoria Sedan' });

    await user.click(botao);

    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(document.activeElement).toBe(botao);
    await user.click(botao);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_SEDAN)).toHaveLength(1);

    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA)).toBeTruthy();
  });

  it('reativar no filtro Todas com sucesso: a linha fica com Editar e Desativar, e o foco vai para o título', async () => {
    let reativada = false;
    definirRota('GET', CAMINHO_LISTA, () =>
      reativada ? { ...LISTA, itens: [SUV, { ...SEDAN_DESATIVADA, ativa: true }] } : LISTA,
    );
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, () => {
      reativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA)).toBeTruthy();
    const titulo = screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS });
    await waitFor(() => expect(document.activeElement).toBe(titulo));
    const linha = screen.getByText('Sedan').closest('tr') as HTMLElement;
    expect(within(linha).getByRole('button', { name: 'Editar categoria Sedan' })).toBeTruthy();
    expect(within(linha).getByRole('button', { name: 'Desativar categoria Sedan' })).toBeTruthy();
    expect(within(linha).queryByRole('button', { name: 'Reativar categoria Sedan' })).toBeNull();
  });

  it('desativar no filtro Todas com sucesso: a linha fica só com Reativar e o foco vai para o título', async () => {
    let desativada = false;
    definirRota('GET', CAMINHO_LISTA, () =>
      desativada ? { ...LISTA, itens: [{ ...SUV, ativa: false }, SEDAN_DESATIVADA] } : LISTA,
    );
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, () => {
      desativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA)).toBeTruthy();
    const titulo = screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS });
    await waitFor(() => expect(document.activeElement).toBe(titulo));
    const linha = screen.getByText('SUV').closest('tr') as HTMLElement;
    expect(within(linha).getByRole('button', { name: 'Reativar categoria SUV' })).toBeTruthy();
    expect(within(linha).queryByRole('button', { name: 'Editar categoria SUV' })).toBeNull();
    expect(within(linha).queryByRole('button', { name: 'Desativar categoria SUV' })).toBeNull();
  });

  it('desativar no filtro Ativas com sucesso: a linha some e o foco vai para o título', async () => {
    let desativada = false;
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      const situacao = (chamada.parametros as { situacao: string }).situacao;
      if (situacao !== 'ATIVAS') return LISTA;
      return desativada
        ? { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }
        : { itens: [SUV], total: 1, pagina: 1, tamanhoPagina: 20 };
    });
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, () => {
      desativada = true;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Ativas' }));
    await user.click(await screen.findByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_VAZIO_COM_FILTRO)).toBeTruthy();
    const titulo = screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS });
    await waitFor(() => expect(document.activeElement).toBe(titulo));
    expect(screen.queryByRole('button', { name: 'Desativar categoria SUV' })).toBeNull();
  });

  it('reativar dá certo, a nova leitura da lista falha e depois a pessoa troca o filtro: o foco fica no botão do filtro, não vai para o título', async () => {
    let mutada = false;
    let leituraFalhou = false;
    definirRota('GET', CAMINHO_LISTA, (chamada) => {
      // A primeira leitura depois da mutação (a invalidação) falha; as demais respondem normalmente.
      if (mutada && !leituraFalhou) {
        leituraFalhou = true;
        return falhaCom(500, 'Falha na leitura da lista.')(chamada);
      }
      const situacao = (chamada.parametros as { situacao: string }).situacao;
      if (situacao === 'ATIVAS') return { itens: [SUV], total: 1, pagina: 1, tamanhoPagina: 20 };
      return LISTA;
    });
    definirRota('PATCH', CAMINHO_SITUACAO_SEDAN, () => {
      mutada = true;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reativar categoria Sedan' }));

    await waitFor(() => expect(leituraFalhou).toBe(true));
    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reativar categoria Sedan' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ativas' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Reativar categoria Sedan' })).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ativas' }));
    expect(document.activeElement).not.toBe(screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS }));
  });

  it('reativar com 409: o botão da linha segue com o foco, sem aria-disabled, e aceita um novo clique', async () => {
    prepararLista();
    definirRota(
      'PATCH',
      CAMINHO_SITUACAO_SEDAN,
      respostasEmSequencia(falhaCom(409, TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO), respondeCom(undefined)),
    );
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const botao = await screen.findByRole('button', { name: 'Reativar categoria Sedan' });

    await user.click(botao);

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO)).toBeTruthy();
    expect(document.activeElement).toBe(botao);
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    await user.click(botao);
    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_SEDAN)).toHaveLength(2);
  });

  it('desativar com a resposta pendente: o Desativar da linha fica em aria-disabled (sem disabled) e com o foco; o clique não repete', async () => {
    prepararLista();
    const adiada = respostaAdiada();
    definirRota('PATCH', CAMINHO_SITUACAO_SUV, adiada.resposta);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Desativar categoria SUV' }));
    const confirmacao = screen.getByRole('dialog', { name: MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO });

    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_PLATAFORMA_ACAO_DESATIVAR }));

    const linha = screen.getByText('SUV').closest('tr') as HTMLElement;
    const botaoDesativar = within(linha).getByRole('button', { name: 'Desativar categoria SUV' });
    await waitFor(() => expect(botaoDesativar.getAttribute('aria-disabled')).toBe('true'));
    expect(botaoDesativar.hasAttribute('disabled')).toBe(false);
    expect(within(linha).getByRole('button', { name: 'Editar categoria SUV' }).hasAttribute('disabled')).toBe(false);
    await user.click(botaoDesativar);
    expect(chamadasDe('PATCH', CAMINHO_SITUACAO_SUV)).toHaveLength(1);

    adiada.liberar(undefined);
    expect(await screen.findByText(MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA)).toBeTruthy();
  });
});
