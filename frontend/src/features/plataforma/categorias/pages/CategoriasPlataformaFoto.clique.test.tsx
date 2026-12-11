// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { chaveCategorias } from '@/features/frota/hooks/chavesVeiculos';
import {
  MENSAGEM_AVARIA_FOTO_COM_ERRO,
  MENSAGEM_FOTOS_CONFIRMAR_CANCELAR,
  MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO,
  MENSAGEM_FOTOS_CONFIRMAR_REMOVER,
  MENSAGEM_FOTOS_ERRO_ARMAZENAMENTO,
  MENSAGEM_FOTOS_ERRO_TAMANHO,
  MENSAGEM_FOTOS_ERRO_TIPO,
  MENSAGEM_PLATAFORMA_BOTAO_NOVA,
  MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR,
  MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA,
  MENSAGEM_PLATAFORMA_FOTO_ENVIAR,
  MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA,
  MENSAGEM_PLATAFORMA_FOTO_REMOVER,
  MENSAGEM_PLATAFORMA_FOTO_REMOVIDA,
  MENSAGEM_PLATAFORMA_FOTO_SEM,
  MENSAGEM_PLATAFORMA_FOTO_TROCAR,
} from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { CategoriaPlataforma } from '@/types/plataforma';
import CategoriasPlataformaPagina from './CategoriasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/categorias';
const CAMINHO_FOTO_SUV = `${CAMINHO_LISTA}/1/foto`;
const FRASE_ERRO_SERVIDOR = 'Envie uma foto JPG ou PNG.';
const FRASE_ERRO_TECNICO = 'Connection refused: storage 10.0.0.1:9000';
const FRASE_ERRO_FOTO = 'Foto indisponível no momento.';
const URL_SUV = 'https://arq.exemplo/suv-1.jpg';

const SUV_SEM_FOTO: CategoriaPlataforma = {
  idCategoria: 1,
  nome: 'SUV',
  descricao: 'Utilitário',
  valorDiariaBase: 180,
  valorDiariaBaseStr: 'R$ 180,00',
  ativa: true,
  totalVeiculosAtivos: 3,
  fotoCategoria: null,
  erroFotoCategoria: null,
};

const SUV_COM_FOTO: CategoriaPlataforma = {
  ...SUV_SEM_FOTO,
  fotoCategoria: { url: URL_SUV, expiraEm: '2026-12-01T10:00:00' },
};

function pagina(itens: CategoriaPlataforma[]): Pagina<CategoriaPlataforma> {
  return { itens, total: itens.length, pagina: 1, tamanhoPagina: 20 };
}

/** Abre a gaveta de editar da SUV e devolve o diálogo. */
async function abrirEdicaoSuv(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Editar categoria SUV' }));
  return screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });
}

/** Clica em Remover foto e devolve a caixa de confirmação que abriu. */
async function pedirRemocao(dialogo: HTMLElement, user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER }));
  return screen.getByRole('dialog', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO });
}

/** O campo de arquivo escondido da gaveta. O disparo usa `fireEvent.change`: a conferência é a do código, não a do `accept`. */
function campoArquivo(dialogo: HTMLElement): HTMLInputElement {
  const campo = dialogo.querySelector<HTMLInputElement>('input[type="file"]');
  if (campo === null) throw new Error('campo de arquivo não encontrado');
  return campo;
}

function escolher(dialogo: HTMLElement, arquivo: File): void {
  fireEvent.change(campoArquivo(dialogo), { target: { files: [arquivo] } });
}

function arquivoPng(nome = 'capa.png'): File {
  return new File(['imagem'], nome, { type: 'image/png' });
}

/** Texto que o servidor manda no 429 (ConstantsMessage.ErroLimiteRequisicoes): o bloco da foto mostra como aviso. */
const MENSAGEM_LIMITE_FOTO = 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';

describe('foto da categoria na gaveta (clique)', () => {
  it('nova categoria: sem o bloco de envio, só a frase de que a foto vem depois de salvar', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const dialogo = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });

    expect(within(dialogo).getByText(MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA)).toBeTruthy();
    expect(within(dialogo).queryByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_ENVIAR })).toBeNull();
    expect(dialogo.querySelector('input[type="file"]')).toBeNull();
  });

  it('edição sem foto: a frase de sem foto e o botão Enviar foto, sem Remover foto', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    expect(within(dialogo).getByRole('heading', { name: 'Foto da categoria' })).toBeTruthy();
    expect(within(dialogo).getByText(MENSAGEM_PLATAFORMA_FOTO_SEM)).toBeTruthy();
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_ENVIAR })).toBeTruthy();
    expect(within(dialogo).queryByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBeNull();
    expect(dialogo.querySelector('img')).toBeNull();
  });

  it('envio com sucesso: manda o arquivo no campo foto, avisa, troca o botão e mostra a miniatura nova, com o foco no botão', async () => {
    let comFoto = false;
    definirRota('GET', CAMINHO_LISTA, () => pagina([comFoto ? SUV_COM_FOTO : SUV_SEM_FOTO]));
    definirRota('PUT', CAMINHO_FOTO_SUV, () => {
      comFoto = true;
      return SUV_COM_FOTO;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    escolher(dialogo, arquivoPng());

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA)).toBeTruthy();
    const envios = chamadasDe('PUT', CAMINHO_FOTO_SUV);
    expect(envios).toHaveLength(1);
    const enviado = (envios[0].corpo as FormData).get('foto') as File;
    expect(enviado.name).toBe('capa.png');
    await waitFor(() => expect(dialogo.querySelector('img')?.getAttribute('src')).toBe(URL_SUV));
    const botaoTrocar = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_TROCAR });
    await waitFor(() => expect(document.activeElement).toBe(botaoTrocar));
  });

  it('a atualização da miniatura não depende da leitura da lista: com a leitura pendente, a foto nova aparece mesmo assim', async () => {
    let depoisDoEnvio = false;
    const leituraPendente = respostaAdiada();
    definirRota('GET', CAMINHO_LISTA, (chamada) => (depoisDoEnvio ? leituraPendente.resposta(chamada) : pagina([SUV_SEM_FOTO])));
    definirRota('PUT', CAMINHO_FOTO_SUV, () => {
      depoisDoEnvio = true;
      return SUV_COM_FOTO;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    escolher(dialogo, arquivoPng());

    await waitFor(() => expect(dialogo.querySelector('img')?.getAttribute('src')).toBe(URL_SUV));
    expect(chamadasDe('PUT', CAMINHO_FOTO_SUV)).toHaveLength(1);
  });

  it('tipo de arquivo recusado no navegador: a frase aparece e nada vai ao servidor', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    escolher(dialogo, new File(['gif'], 'animado.gif', { type: 'image/gif' }));

    expect(await within(dialogo).findByText(MENSAGEM_FOTOS_ERRO_TIPO)).toBeTruthy();
    expect(chamadasDe('PUT', CAMINHO_FOTO_SUV)).toHaveLength(0);
  });

  it('arquivo maior que 10 MB é recusado no navegador, sem chamada', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const grande = arquivoPng('grande.png');
    Object.defineProperty(grande, 'size', { value: 10_485_761 });

    escolher(dialogo, grande);

    expect(await within(dialogo).findByText(MENSAGEM_FOTOS_ERRO_TAMANHO)).toBeTruthy();
    expect(chamadasDe('PUT', CAMINHO_FOTO_SUV)).toHaveLength(0);
  });

  it('400 do servidor: a frase do servidor aparece embaixo da miniatura e a pessoa pode tentar de novo', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    definirRota('PUT', CAMINHO_FOTO_SUV, falhaCom(400, FRASE_ERRO_SERVIDOR));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    escolher(dialogo, arquivoPng());

    const frase = await within(dialogo).findByText(FRASE_ERRO_SERVIDOR);
    expect(frase.getAttribute('role')).toBe('alert');
    const botao = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_ENVIAR });
    expect(botao.getAttribute('aria-disabled')).toBeNull();
  });

  it('502 do servidor no envio: mostra o texto do armazenamento e nunca o texto técnico', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    definirRota('PUT', CAMINHO_FOTO_SUV, falhaCom(502, FRASE_ERRO_TECNICO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    escolher(dialogo, arquivoPng());

    expect(await within(dialogo).findByText(MENSAGEM_FOTOS_ERRO_ARMAZENAMENTO)).toBeTruthy();
    expect(screen.queryByText(FRASE_ERRO_TECNICO)).toBeNull();
  });

  it('envio com 429: a frase do servidor aparece embaixo da miniatura, Enviar foto segue disponível e a categoria não muda', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    definirRota('PUT', CAMINHO_FOTO_SUV, falhaCom(429, MENSAGEM_LIMITE_FOTO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    escolher(dialogo, arquivoPng());

    expect(await within(dialogo).findByText(MENSAGEM_LIMITE_FOTO)).toBeTruthy();
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_ENVIAR }).getAttribute('aria-disabled')).toBeNull();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA)).toBeNull();
  });

  it('remover com 429: a frase do servidor aparece, o botão Remover segue na gaveta e a foto não some', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_COM_FOTO])));
    definirRota('DELETE', CAMINHO_FOTO_SUV, falhaCom(429, MENSAGEM_LIMITE_FOTO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    const confirmacao = await pedirRemocao(dialogo, user);
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOVER }));

    expect(await within(dialogo).findByText(MENSAGEM_LIMITE_FOTO)).toBeTruthy();
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_PLATAFORMA_FOTO_REMOVIDA)).toBeNull();
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(1);
  });

  it('remover com confirmação: depois de confirmar manda DELETE, avisa, tira o botão Remover e o foco vai para Enviar foto', async () => {
    let comFoto = true;
    definirRota('GET', CAMINHO_LISTA, () => pagina([comFoto ? SUV_COM_FOTO : SUV_SEM_FOTO]));
    definirRota('DELETE', CAMINHO_FOTO_SUV, () => {
      comFoto = false;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    const confirmacao = await pedirRemocao(dialogo, user);
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(0);
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOVER }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_FOTO_REMOVIDA)).toBeTruthy();
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(1);
    await waitFor(() => expect(within(dialogo).queryByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBeNull());
    const botaoEnviar = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_ENVIAR });
    await waitFor(() => expect(document.activeElement).toBe(botaoEnviar));
  });

  it('cancelar a remoção: não manda DELETE e o foco volta ao botão Remover foto', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_COM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const botaoRemover = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER });

    const confirmacao = await pedirRemocao(dialogo, user);
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_FOTOS_CONFIRMAR_CANCELAR }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO })).toBeNull());
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(0);
    await waitFor(() => expect(document.activeElement).toBe(botaoRemover));
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBeTruthy();
  });

  it('Esc dentro da confirmação de remover foto: o painel não fecha com o Esc, o que foi digitado continua e nada é removido', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_COM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const campoNome = within(dialogo).getByRole('textbox', { name: /^Nome/ }) as HTMLInputElement;
    await user.clear(campoNome);
    await user.type(campoNome, 'SUV Nova');

    const confirmacao = await pedirRemocao(dialogo, user);
    await user.keyboard('{Escape}');
    // O navegador manda "cancel" ao diálogo nativo no Esc; o Modal fecha por esse evento. O jsdom não faz isso sozinho.
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeTruthy();
    fireEvent(confirmacao, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO })).toBeNull());
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeTruthy();
    expect(campoNome.value).toBe('SUV Nova');
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(0);
  });

  it('Esc na confirmação de remover fecha só a confirmação: a foto fica, a gaveta segue aberta com o que foi digitado e o foco volta ao Remover foto', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_COM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const botaoRemover = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER });
    const campoNome = within(dialogo).getByRole('textbox', { name: /^Nome/ }) as HTMLInputElement;
    await user.clear(campoNome);
    await user.type(campoNome, 'SUV Nova');

    const confirmacao = await pedirRemocao(dialogo, user);
    fireEvent(confirmacao, new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO })).toBeNull());
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeTruthy();
    expect(campoNome.value).toBe('SUV Nova');
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(0);
    expect(dialogo.querySelector('img')?.getAttribute('src')).toBe(URL_SUV);
    await waitFor(() => expect(document.activeElement).toBe(botaoRemover));
  });

  it('fechar a confirmação pelo botão Fechar (X) não remove a foto e devolve o foco ao botão Remover foto', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_COM_FOTO])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const botaoRemover = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER });

    const confirmacao = await pedirRemocao(dialogo, user);
    fireEvent.click(within(confirmacao).getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOCAO_TITULO })).toBeNull());
    expect(screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR })).toBeTruthy();
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(0);
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBe(botaoRemover);
    expect(dialogo.querySelector('img')?.getAttribute('src')).toBe(URL_SUV);
    await waitFor(() => expect(document.activeElement).toBe(botaoRemover));
  });

  it('estado de erro sem arquivo: mostra Trocar e Remover, o erro embaixo da miniatura e não a frase de sem foto; remover a partir daí funciona', async () => {
    let comErro = true;
    definirRota('GET', CAMINHO_LISTA, () =>
      pagina([comErro ? { ...SUV_SEM_FOTO, erroFotoCategoria: FRASE_ERRO_FOTO } : SUV_SEM_FOTO]),
    );
    definirRota('DELETE', CAMINHO_FOTO_SUV, () => {
      comErro = false;
      return undefined;
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_TROCAR })).toBeTruthy();
    // Arquivo que não abre: a frase orienta a trocar ou remover; a frase do servidor não aparece na gaveta.
    expect(within(dialogo).getByRole('alert').textContent).toBe(MENSAGEM_AVARIA_FOTO_COM_ERRO);
    expect(within(dialogo).queryByText(FRASE_ERRO_FOTO)).toBeNull();
    expect(within(dialogo).queryByText(MENSAGEM_PLATAFORMA_FOTO_SEM)).toBeNull();

    const confirmacao = await pedirRemocao(dialogo, user);
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOVER }));

    expect(await screen.findByText(MENSAGEM_PLATAFORMA_FOTO_REMOVIDA)).toBeTruthy();
    expect(chamadasDe('DELETE', CAMINHO_FOTO_SUV)).toHaveLength(1);
  });

  it('502 ao remover: o botão Remover continua, o erro aparece embaixo da miniatura e o foco não se perde', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_COM_FOTO])));
    definirRota('DELETE', CAMINHO_FOTO_SUV, falhaCom(502, FRASE_ERRO_TECNICO));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const botaoRemover = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER });

    const confirmacao = await pedirRemocao(dialogo, user);
    await user.click(within(confirmacao).getByRole('button', { name: MENSAGEM_FOTOS_CONFIRMAR_REMOVER }));

    expect(await within(dialogo).findByText(MENSAGEM_FOTOS_ERRO_ARMAZENAMENTO)).toBeTruthy();
    expect(screen.queryByText(FRASE_ERRO_TECNICO)).toBeNull();
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBe(botaoRemover);
    await waitFor(() => expect(document.activeElement).toBe(botaoRemover));
  });

  it('ocupado: o botão fica em aria-disabled (sem disabled, com o foco e com a aparência de bloqueado) e um segundo envio não sai', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([SUV_SEM_FOTO])));
    const adiada = respostaAdiada();
    definirRota('PUT', CAMINHO_FOTO_SUV, adiada.resposta);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    const botao = within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_ENVIAR });

    escolher(dialogo, arquivoPng());

    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.className).toContain('cursor-not-allowed');
    expect(botao.className).toContain('opacity-60');
    expect(document.activeElement).toBe(botao);
    await user.click(botao);
    escolher(dialogo, arquivoPng('segunda.png'));
    // Descarga da fila de promessas: a análise do segundo arquivo é assíncrona e um envio duplicado sairia depois dela.
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 20));
    });
    expect(chamadasDe('PUT', CAMINHO_FOTO_SUV)).toHaveLength(1);

    adiada.liberar(SUV_COM_FOTO);
    expect(await screen.findByText(MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA)).toBeTruthy();
  });

  it('envio com sucesso invalida a lista pública de categorias', async () => {
    let comFoto = false;
    definirRota('GET', CAMINHO_LISTA, () => pagina([comFoto ? SUV_COM_FOTO : SUV_SEM_FOTO]));
    definirRota('PUT', CAMINHO_FOTO_SUV, () => {
      comFoto = true;
      return SUV_COM_FOTO;
    });
    const tela = renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    tela.cliente.setQueryData(chaveCategorias(), { marcador: 'foto' });

    escolher(dialogo, arquivoPng());

    await waitFor(() => expect(tela.cliente.getQueryState(chaveCategorias())?.isInvalidated).toBe(true));
  });

  it('erro da categoria na lista aparece embaixo da miniatura', async () => {
    const comErro: CategoriaPlataforma = { ...SUV_SEM_FOTO, erroFotoCategoria: FRASE_ERRO_FOTO };
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina([comErro])));
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);

    // A gaveta mostra a frase que orienta (uma só); a frase do servidor não aparece.
    const frase = within(dialogo).getByText(MENSAGEM_AVARIA_FOTO_COM_ERRO);
    expect(frase.getAttribute('role')).toBe('alert');
    expect(within(dialogo).queryByText(FRASE_ERRO_FOTO)).toBeNull();
  });

  it('imagem que não abre: refaz a consulta da lista uma vez; falhando de novo, mostra o erro da miniatura sem nova consulta', async () => {
    let leituras = 0;
    definirRota('GET', CAMINHO_LISTA, () => {
      leituras += 1;
      const url = leituras === 1 ? 'https://arq.exemplo/antiga.jpg' : 'https://arq.exemplo/nova.jpg';
      return pagina([{ ...SUV_SEM_FOTO, fotoCategoria: { url, expiraEm: '2026-12-01T10:00:00' } }]);
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    expect(dialogo.querySelector('img')?.getAttribute('src')).toBe('https://arq.exemplo/antiga.jpg');

    fireEvent.error(dialogo.querySelector('img') as HTMLImageElement);

    await waitFor(() => expect(dialogo.querySelector('img')?.getAttribute('src')).toBe('https://arq.exemplo/nova.jpg'));
    expect(leituras).toBe(2);

    fireEvent.error(dialogo.querySelector('img') as HTMLImageElement);

    expect(await within(dialogo).findByText(MENSAGEM_AVARIA_FOTO_COM_ERRO)).toBeTruthy();
    expect(dialogo.querySelector('img')).toBeNull();
    expect(leituras).toBe(2);
  });

  it('imagem que não abre e a lista refeita volta com erro: a frase que orienta aparece uma vez, com Trocar e Remover, sem nova consulta', async () => {
    let leituras = 0;
    definirRota('GET', CAMINHO_LISTA, () => {
      leituras += 1;
      if (leituras === 1) {
        return pagina([{ ...SUV_SEM_FOTO, fotoCategoria: { url: 'https://arq.exemplo/antiga.jpg', expiraEm: '2026-12-01T10:00:00' } }]);
      }
      // A leitura refeita: o arquivo sumiu do armazenamento, então volta sem foto e com a frase do servidor.
      return pagina([{ ...SUV_SEM_FOTO, erroFotoCategoria: FRASE_ERRO_FOTO }]);
    });
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();
    const dialogo = await abrirEdicaoSuv(user);
    expect(dialogo.querySelector('img')?.getAttribute('src')).toBe('https://arq.exemplo/antiga.jpg');

    fireEvent.error(dialogo.querySelector('img') as HTMLImageElement);

    await waitFor(() => expect(leituras).toBe(2));
    // Descarga da fila: nenhuma leitura extra depois da refeita.
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 20));
    });
    expect(leituras).toBe(2);
    const alertas = within(dialogo).getAllByRole('alert');
    expect(alertas).toHaveLength(1);
    expect(alertas[0].textContent).toBe(MENSAGEM_AVARIA_FOTO_COM_ERRO);
    expect(dialogo.querySelector('img')).toBeNull();
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_TROCAR })).toBeTruthy();
    expect(within(dialogo).getByRole('button', { name: MENSAGEM_PLATAFORMA_FOTO_REMOVER })).toBeTruthy();
    expect(within(dialogo).queryByText(FRASE_ERRO_FOTO)).toBeNull();
    expect(within(dialogo).queryByText(MENSAGEM_PLATAFORMA_FOTO_SEM)).toBeNull();
  });
});
