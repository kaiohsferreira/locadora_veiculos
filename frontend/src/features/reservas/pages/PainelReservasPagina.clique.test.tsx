// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { generatePath } from 'react-router-dom';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  chamadasDe,
  definirRota,
  falhaCom,
  respondeCom,
  respostaAdiada,
  respostasEmSequencia,
} from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { chaveFamiliaPainelOperacional, chaveRetiradasDeHoje } from '@/features/locacoes/hooks/chavesPainelOperacional';
import {
  MENSAGEM_ERRO_API_PADRAO,
  MENSAGEM_FROTA_TENTAR_NOVAMENTE,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA,
  MENSAGEM_RESERVAS_PAINEL_CARREGANDO,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS,
  mensagemReservasPainelAcao,
  mensagemReservasPainelEntregues,
  mensagemReservasPainelPendentes,
  mensagemReservasPainelResumoDoDia,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import PainelReservasPagina from './PainelReservasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';
const DATA_STR = '30/11/2026';
/** Código como aparece na tela: com "#" na frente (só nesta tela). */
const CODIGO_RESERVA = '#AV-00042';
const CODIGO_LOCACAO = '#AV-00077';
const CODIGO_DEVOLUCAO = '#AV-00060';

/** Cargos que veem "Emitir Contrato" (mesma lista da rota da tela 08). */
const CARGOS_COM_CONTRATO: readonly CargoFuncionario[] = ['ATENDENTE', 'ADMINISTRADOR'];
/** Cargos que não veem "Emitir Contrato" nem "Registrar devolução". */
const CARGOS_SEM_CONTRATO_NEM_DEVOLUCAO: readonly CargoFuncionario[] = ['VENDEDOR', 'FINANCEIRO', 'GESTOR_FROTA', 'ADMINISTRATIVO'];

function item(sobrescritas: Partial<ItemPainelOperacional> & Pick<ItemPainelOperacional, 'origem'>): ItemPainelOperacional {
  return {
    idReserva: null,
    idLocacao: null,
    codigoReserva: null,
    dataHora: '30/11/2026 00:00',
    status: 'CONFIRMADA',
    idCliente: 1,
    nomeCliente: 'Cliente',
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Fiat',
    modelo: 'Argo',
    cpfMascarado: null,
    categoriaVeiculo: 'Grupo B',
    vistoriaPendente: null,
    ...sobrescritas,
  };
}

/** Reserva com retirada hoje (ainda não virou locação). */
const RESERVA = item({
  origem: 'RESERVA',
  idReserva: 12,
  codigoReserva: 'AV-00042',
  nomeCliente: 'Ana Pereira',
  placa: 'BRA2E19',
  marca: 'Jeep',
  modelo: 'Renegade',
});
/** Locação já aberta hoje (entregue), às 10:00. */
const LOCACAO = item({
  origem: 'LOCACAO',
  idLocacao: 55,
  idReserva: 54,
  codigoReserva: 'AV-00077',
  nomeCliente: 'Bruno Lima',
  status: 'EM_ANDAMENTO',
  dataHora: '30/11/2026 10:00',
  placa: 'ONX9A11',
  marca: 'Fiat',
  modelo: 'Toro',
});
/** Devolução prevista de locação, com atraso. */
const DEVOLUCAO_ATRASADA = item({
  origem: 'LOCACAO',
  idLocacao: 60,
  codigoReserva: 'AV-00060',
  nomeCliente: 'Carla Dias',
  status: 'ATRASADA',
  placa: 'KCK1A90',
  marca: 'Hyundai',
  modelo: 'HB20',
});
/** Reserva que aparece na lista de devoluções: não pode aparecer (reserva sem locação não é devolvida). */
const DEVOLUCAO_SO_RESERVA = item({ origem: 'RESERVA', idReserva: 77, nomeCliente: 'Diego Sem Locação' });
/** Reserva com status ATRASADA: não é devolução de locação, então não entra no "com atraso" da tela. */
const DEVOLUCAO_RESERVA_ATRASADA = item({ origem: 'RESERVA', idReserva: 78, status: 'ATRASADA', nomeCliente: 'Reserva Atrasada' });
/** Locação no prazo (não atrasada): entra no total de devoluções, mas não no "com atraso". */
const DEVOLUCAO_NO_PRAZO = item({ origem: 'LOCACAO', idLocacao: 62, codigoReserva: 'AV-00062', status: 'EM_ANDAMENTO', nomeCliente: 'No Prazo' });

function resposta(parcial: Partial<RespostaPainelOperacionalHoje> = {}): RespostaPainelOperacionalHoje {
  return { data: '2026-11-30', dataStr: DATA_STR, retiradas: [RESERVA, LOCACAO], devolucoes: [DEVOLUCAO_ATRASADA], taxaOcupacaoPercentual: 0, veiculosLocados: 0, totalVeiculos: 0, devolucoesConcluidasHoje: 0, vistoriasPendentes: 0, ...parcial };
}

/** Cartão de resumo pelo nome acessível (a seção tem o rótulo como nome). */
function cartao(rotulo: string): HTMLElement {
  return screen.getByRole('region', { name: rotulo });
}

/** Linha (item) da fila pelo nome do cliente. */
function linhaDoCliente(nome: string): HTMLElement {
  return screen.getByText(nome).closest('li') as HTMLElement;
}

/** Região de aviso do carregamento: está sempre na tela e só muda o texto. Os testes leem o texto, não a existência do elemento. */
function avisoCarregamento(): HTMLElement {
  const aviso = document.querySelector('output.sr-only');
  if (!(aviso instanceof HTMLElement)) throw new Error('O aviso de carregamento não está na tela.');
  return aviso;
}

describe('PainelReservasPagina (tela 15) em clique', () => {
  it('reserva com retirada hoje aparece só na fila de retiradas, com o código uma vez', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    expect(screen.getAllByText(CODIGO_RESERVA)).toHaveLength(1);
    expect(screen.getByText(MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES)).toBeTruthy();
  });

  it('"Entregar Veículo" da reserva leva à retirada com o id da reserva (sonda de rota)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })));
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'VENDEDOR', rota: CAMINHOS.reservas });
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR, CODIGO_RESERVA) }),
    );

    expect(tela.caminhoAtual()).toBe(generatePath(CAMINHOS.retiradaVeiculo, { reservaId: '12' }));
  });

  it('locação mostra "Termo Vistoria" e "Emitir Contrato" para ATENDENTE e ADMINISTRADOR', async () => {
    for (const cargo of CARGOS_COM_CONTRATO) {
      definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })));
      const { unmount } = renderizarComoFuncionario(<PainelReservasPagina />, { cargo, rota: CAMINHOS.reservas });

      expect(await screen.findByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA, CODIGO_LOCACAO) })).toBeTruthy();
      expect(screen.getByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO, CODIGO_LOCACAO) })).toBeTruthy();
      unmount();
    }
  });

  it('para VENDEDOR, a locação mostra "Termo Vistoria" e não mostra "Emitir Contrato"', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'VENDEDOR', rota: CAMINHOS.reservas });

    expect(await screen.findByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA, CODIGO_LOCACAO) })).toBeTruthy();
    expect(screen.queryByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO, CODIGO_LOCACAO) })).toBeNull();
  });

  it('"Emitir Contrato" não aparece para GESTOR_FROTA, FINANCEIRO, ADMINISTRATIVO e VENDEDOR', async () => {
    for (const cargo of CARGOS_SEM_CONTRATO_NEM_DEVOLUCAO) {
      definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })));
      const { unmount } = renderizarComoFuncionario(<PainelReservasPagina />, { cargo, rota: CAMINHOS.reservas });

      expect(await screen.findByText('Bruno Lima')).toBeTruthy();
      expect(screen.queryByRole('link', { name: /Emitir Contrato/ })).toBeNull();
      unmount();
    }
  });

  it('"Emitir Contrato" leva ao contrato da locação, para quem pode emitir', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })));
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.reservas });
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO, CODIGO_LOCACAO) }),
    );

    expect(tela.caminhoAtual()).toBe(generatePath(CAMINHOS.contratoLocacao, { locacaoId: '55' }));
  });

  it('"Termo Vistoria" leva à vistoria da locação com o id da locação', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })));
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA, CODIGO_LOCACAO) }),
    );

    expect(tela.caminhoAtual()).toBe(generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: '55' }));
  });

  it('a lista de devoluções não mostra a reserva sem locação', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [], devolucoes: [DEVOLUCAO_SO_RESERVA] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.reservas });

    expect(await screen.findByText(MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES)).toBeTruthy();
    expect(screen.queryByText('Diego Sem Locação')).toBeNull();
  });

  it('"Registrar devolução" aparece para ATENDENTE e ADMINISTRADOR, e leva à devolução da locação', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [], devolucoes: [DEVOLUCAO_ATRASADA] })));
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('link', {
        name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO, CODIGO_DEVOLUCAO),
      }),
    );

    expect(tela.caminhoAtual()).toBe(generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: '60' }));
  });

  it('"Registrar devolução" não aparece para VENDEDOR, FINANCEIRO, GESTOR_FROTA nem ADMINISTRATIVO', async () => {
    for (const cargo of CARGOS_SEM_CONTRATO_NEM_DEVOLUCAO) {
      definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [], devolucoes: [DEVOLUCAO_ATRASADA] })));
      const { unmount } = renderizarComoFuncionario(<PainelReservasPagina />, { cargo, rota: CAMINHOS.reservas });

      expect(await screen.findByText('Carla Dias')).toBeTruthy();
      expect(screen.queryByRole('link', { name: /Registrar devolução/ })).toBeNull();
      unmount();
    }
  });

  it('"com atraso" na tela conta só as devoluções de locação com status ATRASADA (total: só de locação)', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respondeCom(resposta({ retiradas: [], devolucoes: [DEVOLUCAO_ATRASADA, DEVOLUCAO_RESERVA_ATRASADA, DEVOLUCAO_NO_PRAZO] })),
    );
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.reservas });
    await screen.findByText('Carla Dias');

    const devolucoes = cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES);
    // Duas de locação (uma atrasada, uma no prazo): total 2 e "1 c/ atraso". A de reserva atrasada fica de fora.
    expect(within(devolucoes).getByText('2')).toBeTruthy();
    expect(within(devolucoes).getByText('1 c/ atraso')).toBeTruthy();
    expect(within(devolucoes).queryByText('2 c/ atraso')).toBeNull();
  });

  it('contagens da faixa e dos cartões batem com as listas', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA, LOCACAO], devolucoes: [DEVOLUCAO_ATRASADA, DEVOLUCAO_SO_RESERVA] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.reservas });

    expect(await screen.findByText(mensagemReservasPainelEntregues(1))).toBeTruthy();
    // "1 pendente" aparece duas vezes de propósito: no cartão de retiradas e na pílula da fila.
    expect(screen.getAllByText(mensagemReservasPainelPendentes(1))).toHaveLength(2);
    expect(screen.getByText('1 c/ atraso')).toBeTruthy();
  });

  it('número grande e palavra de cada cartão, uma vez cada (a devolução de reserva não conta)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA, LOCACAO], devolucoes: [DEVOLUCAO_ATRASADA, DEVOLUCAO_SO_RESERVA] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.reservas });
    await screen.findByText('Ana Pereira');

    const retiradas = cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS);
    expect(within(retiradas).getByText('2')).toBeTruthy();
    expect(within(retiradas).getByText('agendadas')).toBeTruthy();

    // Uma devolução de locação (a de reserva fica de fora): número 1 e a palavra no singular.
    const devolucoes = cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES);
    expect(within(devolucoes).getByText('1')).toBeTruthy();
    expect(within(devolucoes).getByText('prevista')).toBeTruthy();
  });

  it('cartões vazios: 0 e a palavra no plural', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText(MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS);

    expect(within(cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS)).getByText('0')).toBeTruthy();
    expect(within(cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS)).getByText('agendadas')).toBeTruthy();
    expect(within(cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES)).getByText('0')).toBeTruthy();
    expect(within(cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES)).getByText('previstas')).toBeTruthy();
  });

  it('um item de cada cartão: a palavra no singular ("agendada" e "prevista")', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [DEVOLUCAO_ATRASADA] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Ana Pereira');

    expect(within(cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS)).getByText('agendada')).toBeTruthy();
    expect(within(cartao(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES)).getByText('prevista')).toBeTruthy();
  });

  it('a frase da faixa concorda com 1 item de cada, inclusive a vistoria: "... 1 devolução prevista e 1 vistoria pendente."', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [DEVOLUCAO_ATRASADA], vistoriasPendentes: 1 })),
    );
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Ana Pereira');

    const paragrafo = screen.getByText(/programad/).closest('p');
    expect(paragrafo?.textContent).toBe(mensagemReservasPainelResumoDoDia(1, DATA_STR, 1, 1));
    expect(paragrafo?.textContent).toBe(
      '1 retirada programada para hoje (30/11/2026), 1 devolução prevista e 1 vistoria pendente.',
    );
  });

  it('marca e modelo do veículo aparecem inteiros, em linhas separadas, sem reticências (cartão e devoluções)', async () => {
    const modeloLongo = 'T-Cross Comfortline Turbo Automático Extra Longo';
    const reservaLonga = item({ origem: 'RESERVA', idReserva: 40, codigoReserva: 'AV-00040', nomeCliente: 'Veículo Longo', marca: 'Volkswagen', modelo: modeloLongo });
    const devolucaoLonga = item({ origem: 'LOCACAO', idLocacao: 61, codigoReserva: 'AV-00061', nomeCliente: 'Devolução Longa', status: 'ATRASADA', marca: 'Volkswagen', modelo: modeloLongo });
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [reservaLonga], devolucoes: [devolucaoLonga] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Veículo Longo');

    for (const nomeDoCliente of ['Veículo Longo', 'Devolução Longa']) {
      const linha = linhaDoCliente(nomeDoCliente);
      expect(within(linha).getByText('Volkswagen').className).not.toContain('truncate');
      const modelo = within(linha).getByText(modeloLongo);
      expect(modelo.className).not.toContain('truncate');
      expect(linha.textContent).not.toContain('…');
    }
  });

  it('a hora aparece na locação e não aparece na reserva', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA, LOCACAO], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Bruno Lima');

    expect(linhaDoCliente('Ana Pereira').textContent).not.toMatch(/\d{2}:\d{2}/);
    expect(linhaDoCliente('Bruno Lima').textContent).toContain('10:00');
  });

  it('a ordem da fila na tela: pendentes (reserva) antes de entregues (locação), mesmo vindo ao contrário', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [LOCACAO, RESERVA], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Bruno Lima');

    const linhas = screen.getAllByRole('listitem');
    expect(linhas[0].textContent).toContain('Ana Pereira');
    expect(linhas[1].textContent).toContain('Bruno Lima');
  });

  it('item sem código de reserva: o botão usa o nome do cliente e a linha do código não aparece', async () => {
    const semCodigoUm = item({ origem: 'RESERVA', idReserva: 90, nomeCliente: 'Sem Código Um' });
    const semCodigoDois = item({ origem: 'RESERVA', idReserva: 91, nomeCliente: 'Sem Código Dois' });
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [semCodigoUm, semCodigoDois], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Sem Código Um');

    // Dois botões com nomes diferentes, em vez de dois com o mesmo nome (só "Entregar Veículo").
    expect(screen.getByRole('link', { name: 'Entregar Veículo Sem Código Um' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Entregar Veículo Sem Código Dois' })).toBeTruthy();
    expect(linhaDoCliente('Sem Código Um').textContent).not.toContain('#');
  });

  it('erro mostra a mensagem e "Tentar novamente", que refaz a consulta e mostra os dados', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(falhaCom(500, MENSAGEM_ERRO_API_PADRAO), respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] }))),
    );
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_ERRO_API_PADRAO)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: MENSAGEM_FROTA_TENTAR_NOVAMENTE }));

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_ERRO_API_PADRAO)).toBeNull();
    expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2);
  });

  it('falha ao atualizar com dados na tela: os dados continuam, sem o erro que apaga a tela', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })), falhaCom(500, MENSAGEM_ERRO_API_PADRAO)),
    );
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    void tela.cliente.invalidateQueries({ queryKey: chaveRetiradasDeHoje() });

    await waitFor(() => expect(tela.cliente.getQueryState(chaveRetiradasDeHoje())?.status).toBe('error'));
    expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2);
    expect(screen.getByText('Ana Pereira')).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_ERRO_API_PADRAO)).toBeNull();
    expect(screen.queryByRole('button', { name: MENSAGEM_FROTA_TENTAR_NOVAMENTE })).toBeNull();
  });

  it('carregando: mostra o esqueleto, sem as frases de vazio, e depois mostra os dados', async () => {
    const pendente = respostaAdiada();
    definirRota('GET', CAMINHO_HOJE, pendente.resposta);
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });

    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText(MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS)).toBeNull();

    pendente.liberar(resposta({ retiradas: [RESERVA], devolucoes: [] }));

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
  });

  it('estado vazio: sem retirada e sem devolução, cada lista mostra a sua frase', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [], devolucoes: [] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });

    expect(await screen.findByText(MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES)).toBeTruthy();
  });

  it('invalidar a família painel-operacional (ex.: depois de abrir a locação) recarrega a lista', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(
        respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })),
        respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })),
      ),
    );
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    void tela.cliente.invalidateQueries({ queryKey: chaveFamiliaPainelOperacional() });

    await waitFor(() => expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2));
    expect(await screen.findByText('Bruno Lima')).toBeTruthy();
    expect(screen.queryByText('Ana Pereira')).toBeNull();
  });

  it('"Atualizar painel" refaz a leitura e mostra o que voltou', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(
        respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })),
        respondeCom(resposta({ retiradas: [LOCACAO], devolucoes: [] })),
      ),
    );
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();
    expect(await screen.findByText('Ana Pereira')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR }));

    expect(await screen.findByText('Bruno Lima')).toBeTruthy();
    expect(screen.queryByText('Ana Pereira')).toBeNull();
    expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2);
  });

  it('"Atualizar painel" com falha: os dados que já estavam na tela continuam, sem a mensagem de erro', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(
        respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })),
        falhaCom(500, MENSAGEM_ERRO_API_PADRAO),
      ),
    );
    const tela = renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();
    expect(await screen.findByText('Ana Pereira')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR }));

    await waitFor(() => expect(tela.cliente.getQueryState(chaveRetiradasDeHoje())?.status).toBe('error'));
    expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2);
    expect(screen.getByText('Ana Pereira')).toBeTruthy();
    // O erro do clique aparece no aviso (useAviso), com a mensagem de obterMensagemErro.
    expect(await screen.findByText(MENSAGEM_ERRO_API_PADRAO)).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_FROTA_TENTAR_NOVAMENTE })).toBeNull();
  });

  it('aviso de carregamento para leitor de tela: existe enquanto carrega e some quando a consulta termina', async () => {
    const pendente = respostaAdiada();
    definirRota('GET', CAMINHO_HOJE, pendente.resposta);
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });

    await waitFor(() => expect(avisoCarregamento().textContent).toBe(MENSAGEM_RESERVAS_PAINEL_CARREGANDO));

    pendente.liberar(resposta({ retiradas: [RESERVA], devolucoes: [] }));

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    expect(avisoCarregamento().textContent).toBe('');
  });

  it('ao atualizar com dados na tela, o aviso de carregamento aparece e o botão fica desabilitado até a resposta', async () => {
    const pendente = respostaAdiada();
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })), pendente.resposta),
    );
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();
    expect(await screen.findByText('Ana Pereira')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR }));

    await waitFor(() => expect(avisoCarregamento().textContent).toBe(MENSAGEM_RESERVAS_PAINEL_CARREGANDO));
    expect(screen.getByRole('button', { name: MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR }).getAttribute('aria-disabled')).toBe('true');

    pendente.liberar(resposta({ retiradas: [LOCACAO], devolucoes: [] }));

    expect(await screen.findByText('Bruno Lima')).toBeTruthy();
    expect(avisoCarregamento().textContent).toBe('');
    expect(screen.getByRole('button', { name: MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR }).getAttribute('aria-disabled')).toBe('false');
  });

  it('"Atualizar painel" durante a leitura: aria-disabled sem disabled nativo, e um segundo clique não dispara outra leitura', async () => {
    const pendente = respostaAdiada();
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respostasEmSequencia(respondeCom(resposta({ retiradas: [RESERVA], devolucoes: [] })), pendente.resposta),
    );
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    const user = userEvent.setup();
    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    const botao = screen.getByRole('button', { name: MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR });

    await user.click(botao);
    await waitFor(() => expect(botao.getAttribute('aria-disabled')).toBe('true'));
    expect(botao.hasAttribute('disabled')).toBe(false);

    await user.click(botao);
    expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2);

    pendente.liberar(resposta({ retiradas: [LOCACAO], devolucoes: [] }));
    expect(await screen.findByText('Bruno Lima')).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_HOJE)).toHaveLength(2);
  });
});
