// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  chamadasDe,
  definirRota,
  falhaCom,
  respondeCom,
  respostasEmSequencia,
} from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { formatarNumero } from '@/lib/formatters';
import {
  GESTAO_VENDAS_BOTAO_CONFIRMAR,
  GESTAO_VENDAS_CARTAO_MES,
  GESTAO_VENDAS_DETALHE_TITULO,
  GESTAO_VENDAS_ERRO_NOTA,
  GESTAO_VENDAS_FILTRO_ETAPA,
  GESTAO_VENDAS_JANELA_TITULO,
  GESTAO_VENDAS_LEGENDA_TABELA,
  GESTAO_VENDAS_MENU_DETALHES,
  GESTAO_VENDAS_MENU_VEICULO,
  GESTAO_VENDAS_MENU_VEICULO_LEITURA,
  GESTAO_VENDAS_ROTULO_NOTA,
  GESTAO_VENDAS_SUCESSO_DOCUMENTACAO,
  GESTAO_VENDAS_SUCESSO_EFETIVAR,
  GESTAO_VENDAS_VAZIO_FILTRO_TITULO,
  ROTULO_AVANCAR_DOCUMENTACAO,
  textoBotaoAvancarLinha,
  textoBotaoEfetivarLinha,
  textoBotaoMenuLinha,
  textoMenuLinha,
} from '@/lib/mensagensGestaoVendas';
import { caminhoEditarVeiculo } from '@/routes/caminhos';
import type { Pagina } from '@/types/api';
import type { Negociacao, ResumoNegociacoes, Venda } from '@/types/gestaoVendas';
import GestaoVendasPagina from './GestaoVendasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const ROTA_VENDAS = '/back-office/vendas';
const CAMINHO_NEGOCIACOES = '/api/vendas/negociacoes';
const CAMINHO_RESUMO = '/api/vendas/negociacoes/resumo';
const CAMINHO_VENDAS = '/api/vendas';
const MENSAGEM_VEICULO_LOCADO = 'Veículo locado: não pode ser vendido agora.';

function negociacao(sobrescritas: Partial<Negociacao> & Pick<Negociacao, 'idPropostaCompra'>): Negociacao {
  return {
    etapa: 'PROPOSTA_ENVIADA',
    dataProposta: '2026-11-20T10:00:00',
    dataPropostaStr: '20/11/2026',
    idVeiculo: 3,
    placaVeiculo: 'ABC1D23',
    marca: 'Jeep',
    modelo: 'Renegade',
    anoFabricacao: 2020,
    anoModelo: 2021,
    cor: 'Branca',
    nomeCliente: 'João Pereira',
    cpfClienteMascarado: '123.***.***-09',
    valorVenda: 98000,
    valorVendaStr: 'R$ 98.000,00',
    valorEntrada: 0,
    valorEntradaStr: 'R$ 0,00',
    numeroParcelas: 48,
    valorParcelaStr: 'R$ 1.523,95',
    idVenda: null,
    nomeVendedor: null,
    formaPagamento: null,
    numeroNotaFiscal: null,
    statusDocumentacao: null,
    dataVendaStr: null,
    fotoCapa: null,
    erroFotoCapa: null,
    ...sobrescritas,
  };
}

function pagina(itens: readonly Negociacao[]): Pagina<Negociacao> {
  return { itens: [...itens], total: itens.length, pagina: 1, tamanhoPagina: 20 };
}

function resumo(sobrescritas: Partial<ResumoNegociacoes> = {}): ResumoNegociacoes {
  return {
    propostasEmAberto: 2,
    valorPropostasEmAberto: 196000,
    valorPropostasEmAbertoStr: 'R$ 196.000,00',
    emTransferencia: 0,
    vendasNoMes: 0,
    veiculosAVenda: 4,
    ...sobrescritas,
  };
}

const proposta = negociacao({ idPropostaCompra: 501 });
const outraProposta = negociacao({ idPropostaCompra: 502, idVeiculo: 3, nomeCliente: 'Maria Lima' });
const fiat = negociacao({ idPropostaCompra: 503, idVeiculo: 9, marca: 'Fiat', modelo: 'Argo', nomeCliente: 'Carlos Dias' });

function menuDaTabela(negociacaoAlvo: Negociacao): HTMLElement {
  return within(screen.getByRole('table')).getByRole('button', {
    name: textoBotaoMenuLinha(negociacaoAlvo.marca, negociacaoAlvo.modelo, negociacaoAlvo.nomeCliente),
  });
}

function botaoNaTabela(nome: string): HTMLElement {
  return within(screen.getByRole('table')).getByRole('button', { name: nome });
}

/** Botão de uma linha, dentro da tabela: os cartões do celular repetem os mesmos botões no DOM. */
async function botaoDaTabela(nome: string): Promise<HTMLElement> {
  return within(await screen.findByRole('table')).findByRole('button', { name: nome });
}

describe('GestaoVendasPagina (tela 17) em clique', () => {
  it('o menu de três pontos abre um por vez, fecha por clique fora e por Esc (com foco de volta ao botão)', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta, fiat])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS });
    const user = userEvent.setup();
    const menuJeep = textoMenuLinha(proposta.marca, proposta.modelo);
    const menuFiat = textoMenuLinha(fiat.marca, fiat.modelo);

    await user.click(await botaoDaTabela(textoBotaoMenuLinha('Jeep', 'Renegade', 'João Pereira')));
    expect(screen.getAllByRole('menuitem')).toHaveLength(2);
    expect(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_DETALHES })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_VEICULO })).toBeTruthy();

    await user.click(menuDaTabela(fiat));
    expect(screen.queryByRole('region', { name: menuJeep })).toBeNull();
    expect(screen.getByRole('region', { name: menuFiat })).toBeTruthy();
    expect(screen.getAllByRole('menuitem')).toHaveLength(2);

    await user.click(document.body);
    expect(screen.queryAllByRole('menuitem')).toHaveLength(0);

    await user.click(menuDaTabela(proposta));
    expect(screen.getAllByRole('menuitem')).toHaveLength(2);
    await user.keyboard('{Escape}');
    expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
    expect(document.activeElement).toBe(menuDaTabela(proposta));
  });

  it('Ver detalhes abre a janela com os dados da linha e ela fecha quando a linha sai da lista', async () => {
    definirRota(
      'GET',
      CAMINHO_NEGOCIACOES,
      respostasEmSequencia(respondeCom(pagina([proposta])), respondeCom(pagina([]))),
    );
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS });
    const user = userEvent.setup();

    await user.click(await botaoDaTabela(textoBotaoMenuLinha('Jeep', 'Renegade', 'João Pereira')));
    await user.click(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_DETALHES }));

    const janelaDetalhe = screen.getByRole('dialog', { name: GESTAO_VENDAS_DETALHE_TITULO });
    expect(within(janelaDetalhe).getByText(proposta.nomeCliente)).toBeTruthy();
    expect(within(janelaDetalhe).getByText(proposta.valorVendaStr)).toBeTruthy();

    await user.selectOptions(screen.getByRole('combobox', { name: GESTAO_VENDAS_FILTRO_ETAPA }), 'CONCLUIDA');

    // O estado vazio aparece na tabela e na lista dos cartões (celular): basta existir.
    expect(await screen.findAllByText(GESTAO_VENDAS_VAZIO_FILTRO_TITULO)).not.toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: GESTAO_VENDAS_DETALHE_TITULO })).toBeNull());
  });

  it('Abrir cadastro do veículo (administrador) leva à edição do veículo da linha', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    const tela = renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS, cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.click(await botaoDaTabela(textoBotaoMenuLinha('Jeep', 'Renegade', 'João Pereira')));
    await user.click(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_VEICULO }));

    await waitFor(() => expect(tela.caminhoAtual()).toBe(caminhoEditarVeiculo(proposta.idVeiculo)));
  });

  it('VENDEDOR (lote 4): o menu tem "Ver detalhes da negociação" e "Ver cadastro do veículo"; este abre o cadastro em modo leitura', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    const tela = renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS, cargo: 'VENDEDOR' });
    const user = userEvent.setup();

    await user.click(await botaoDaTabela(textoBotaoMenuLinha('Jeep', 'Renegade', 'João Pereira')));

    expect(screen.getAllByRole('menuitem')).toHaveLength(2);
    expect(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_DETALHES })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_VEICULO_LEITURA })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: GESTAO_VENDAS_MENU_VEICULO })).toBeNull();

    await user.click(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_VEICULO_LEITURA }));
    await waitFor(() => expect(tela.caminhoAtual()).toBe(caminhoEditarVeiculo(proposta.idVeiculo)));
  });

  it('VENDEDOR: o item "Ver detalhes da negociação" abre a janela de detalhes', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS, cargo: 'VENDEDOR' });
    const user = userEvent.setup();

    await user.click(await botaoDaTabela(textoBotaoMenuLinha('Jeep', 'Renegade', 'João Pereira')));
    await user.click(screen.getByRole('menuitem', { name: GESTAO_VENDAS_MENU_DETALHES }));

    const janelaDetalhe = screen.getByRole('dialog', { name: GESTAO_VENDAS_DETALHE_TITULO });
    expect(within(janelaDetalhe).getByText(proposta.nomeCliente)).toBeTruthy();
  });

  it('efetivar com nota fiscal acima de 20 caracteres é barrado antes da API', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    definirRota('POST', CAMINHO_VENDAS, respondeCom({}));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS });
    const user = userEvent.setup();

    await user.click(
      await botaoDaTabela(textoBotaoEfetivarLinha('Jeep', 'Renegade', 'João Pereira')),
    );
    await user.type(screen.getByRole('textbox', { name: GESTAO_VENDAS_ROTULO_NOTA }), 'NF'.padEnd(21, '1'));
    await user.click(screen.getByRole('button', { name: GESTAO_VENDAS_BOTAO_CONFIRMAR }));

    expect(await screen.findByText(GESTAO_VENDAS_ERRO_NOTA)).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_VENDAS)).toHaveLength(0);
  });

  it('efetivar com 409 (veículo locado) mostra a mensagem dentro da janela, que segue aberta', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    definirRota('POST', CAMINHO_VENDAS, falhaCom(409, MENSAGEM_VEICULO_LOCADO));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS });
    const user = userEvent.setup();

    await user.click(
      await botaoDaTabela(textoBotaoEfetivarLinha('Jeep', 'Renegade', 'João Pereira')),
    );
    await user.click(screen.getByRole('button', { name: GESTAO_VENDAS_BOTAO_CONFIRMAR }));

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_VEICULO_LOCADO)).toBeTruthy();
    expect(within(screen.getByRole('dialog', { name: GESTAO_VENDAS_JANELA_TITULO })).getByRole('alert')).toBeTruthy();
    expect(screen.queryAllByText(MENSAGEM_VEICULO_LOCADO)).toHaveLength(1);
  });

  it('efetivar com 201 atualiza a linha e os cartões, e tira a outra proposta do mesmo veículo', async () => {
    definirRota(
      'GET',
      CAMINHO_NEGOCIACOES,
      respostasEmSequencia(
        respondeCom(pagina([proposta, outraProposta])),
        respondeCom(
          pagina([
            negociacao({
              idPropostaCompra: 501,
              etapa: 'DOCUMENTACAO_PENDENTE',
              idVenda: 900,
              nomeVendedor: 'Vendedor Teste',
              formaPagamento: 'FINANCIAMENTO',
              statusDocumentacao: 'PENDENTE',
              dataVendaStr: '30/11/2026',
            }),
          ]),
        ),
      ),
    );
    definirRota(
      'GET',
      CAMINHO_RESUMO,
      respostasEmSequencia(respondeCom(resumo()), respondeCom(resumo({ vendasNoMes: 1, propostasEmAberto: 0 }))),
    );
    const venda: Venda = {
      idVenda: 900,
      idVeiculo: 3,
      placaVeiculo: 'ABC1D23',
      marca: 'Jeep',
      modelo: 'Renegade',
      idCliente: 1,
      nomeCliente: 'João Pereira',
      nomeVendedor: 'Vendedor Teste',
      dataVenda: '2026-11-30T10:00:00',
      dataVendaStr: '30/11/2026',
      valorVenda: 98000,
      valorVendaStr: 'R$ 98.000,00',
      formaPagamento: 'FINANCIAMENTO',
      numeroNotaFiscal: null,
      statusDocumentacao: 'PENDENTE',
    };
    definirRota('POST', CAMINHO_VENDAS, respondeCom(venda));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS });
    const user = userEvent.setup();

    await user.click(
      await botaoDaTabela(textoBotaoEfetivarLinha('Jeep', 'Renegade', 'João Pereira')),
    );
    await user.click(screen.getByRole('button', { name: GESTAO_VENDAS_BOTAO_CONFIRMAR }));

    expect(await screen.findByText(GESTAO_VENDAS_SUCESSO_EFETIVAR)).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: GESTAO_VENDAS_JANELA_TITULO })).toBeNull();
    await waitFor(() => expect(screen.queryByText(outraProposta.nomeCliente)).toBeNull());
    expect(
      botaoNaTabela(
        textoBotaoAvancarLinha(ROTULO_AVANCAR_DOCUMENTACAO.EM_TRANSFERENCIA, 'Jeep', 'Renegade', 'João Pereira'),
      ),
    ).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_VENDAS)[0].corpo).toMatchObject({ idPropostaCompra: 501 });
    const cartaoMes = screen.getByRole('heading', { name: GESTAO_VENDAS_CARTAO_MES }).closest('section');
    expect(cartaoMes).not.toBeNull();
    expect(within(cartaoMes ?? document.body).getByText(formatarNumero(1))).toBeTruthy();
  });

  it('Concluir transferência pede confirmação antes de gravar', async () => {
    const emTransferencia = negociacao({
      idPropostaCompra: 701,
      etapa: 'EM_TRANSFERENCIA',
      idVenda: 900,
      nomeVendedor: 'Vendedor Teste',
      formaPagamento: 'FINANCIAMENTO',
      statusDocumentacao: 'EM_TRANSFERENCIA',
      dataVendaStr: '30/11/2026',
    });
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([emTransferencia])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo({ emTransferencia: 1 })));
    definirRota(
      'PATCH',
      `${CAMINHO_VENDAS}/900/documentacao`,
      respondeCom({ idVenda: 900, statusDocumentacao: 'CONCLUIDA' }),
    );
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS });
    const user = userEvent.setup();
    const rotuloConcluir = ROTULO_AVANCAR_DOCUMENTACAO.CONCLUIDA;

    await user.click(
      await botaoDaTabela(textoBotaoAvancarLinha(rotuloConcluir, 'Jeep', 'Renegade', 'João Pereira')),
    );

    const dialogo = screen.getByRole('dialog', { name: rotuloConcluir });
    expect(chamadasDe('PATCH', `${CAMINHO_VENDAS}/900/documentacao`)).toHaveLength(0);

    await user.click(within(dialogo).getByRole('button', { name: rotuloConcluir }));

    await waitFor(() => expect(chamadasDe('PATCH', `${CAMINHO_VENDAS}/900/documentacao`)).toHaveLength(1));
    expect(chamadasDe('PATCH', `${CAMINHO_VENDAS}/900/documentacao`)[0].corpo).toMatchObject({
      statusDocumentacao: 'CONCLUIDA',
    });
    expect(await screen.findByText(GESTAO_VENDAS_SUCESSO_DOCUMENTACAO)).toBeTruthy();
  });

  it('o financeiro vê 7 colunas e nenhum botão de ação na tabela', async () => {
    definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([proposta])));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo()));
    renderizarComoFuncionario(<GestaoVendasPagina />, { rota: ROTA_VENDAS, cargo: 'FINANCEIRO' });

    await screen.findByRole('table', { name: GESTAO_VENDAS_LEGENDA_TABELA });
    const tabela = screen.getByRole('table', { name: GESTAO_VENDAS_LEGENDA_TABELA });

    expect(within(tabela).getAllByRole('columnheader')).toHaveLength(7);
    expect(within(tabela).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: textoBotaoEfetivarLinha('Jeep', 'Renegade', 'João Pereira') })).toBeNull();
  });
});
