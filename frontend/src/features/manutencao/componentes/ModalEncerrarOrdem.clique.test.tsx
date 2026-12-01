// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  chamadasDe,
  definirRota,
  falhaCom,
  respondeCom,
  respostaAdiada,
} from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_CONFLITO,
  MENSAGEM_DADOS_INVALIDOS,
  MENSAGEM_MANUTENCAO_BOTAO_CANCELAR,
  MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM,
  MENSAGEM_MANUTENCAO_CAMPO_KM_SAIDA,
  MENSAGEM_MANUTENCAO_ERRO_DATA_SAIDA_ANTERIOR,
  MENSAGEM_MANUTENCAO_ERRO_KM,
  MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR,
  MENSAGEM_MANUTENCAO_TITULO,
  MENSAGEM_REGISTRO_NAO_ENCONTRADO,
  mensagemManutencaoEncerrarTitulo,
} from '@/lib/mensagens';
import type { AlertasRevisaoRetorno, ManutencaoListaRetorno, ResumoManutencaoRetorno } from '@/types/manutencao';
import type { Pagina } from '@/types/api';
import { chaveFamiliaVeiculos } from '@/features/frota/hooks/chavesVeiculos';
import { chaveFamiliaVisaoGeral } from '@/features/visao-geral/chaveVisaoGeral';
import { ModalEncerrarOrdem } from './ModalEncerrarOrdem';
import ManutencaoFrotaPagina from '@/features/manutencao/pages/ManutencaoFrotaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/manutencoes';
const CAMINHO_ALERTAS = '/api/manutencoes/alertas';
const CAMINHO_RESUMO = '/api/manutencoes/resumo';
const ID_ORDEM = 8841;
const CAMINHO_ENCERRAR = `${CAMINHO_LISTA}/${ID_ORDEM}/encerrar`;

function ordemAberta(id: number, placa: string): ManutencaoListaRetorno {
  return {
    idManutencao: id,
    idVeiculo: 3,
    placa,
    marca: 'Fiat',
    modelo: 'Argo',
    fotoCapa: null,
    erroFotoCapa: null,
    tipo: 'PREVENTIVA',
    dataEntrada: '2000-01-10',
    dataEntradaStr: '10/01/2000',
    dataSaida: null,
    dataSaidaStr: '',
    kmRegistrado: 5000,
    oficina: 'Oficina Central',
    descricao: null,
    custo: null,
    custoStr: '',
    aberta: true,
  };
}

const ordem = ordemAberta(ID_ORDEM, 'ABC1D23');

function campoKm(): HTMLElement {
  return screen.getByRole('spinbutton', { name: MENSAGEM_MANUTENCAO_CAMPO_KM_SAIDA });
}

function botaoEncerrar(): HTMLElement {
  return screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM });
}

describe('ModalEncerrarOrdem (tela 14) em clique', () => {
  it('km vazio barra a tela e não chama a API', async () => {
    definirRota('PATCH', CAMINHO_ENCERRAR, respondeCom({}));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.click(botaoEncerrar());

    expect(await screen.findByText(MENSAGEM_MANUTENCAO_ERRO_KM)).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_ENCERRAR)).toHaveLength(0);
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('400 com erro de campo mostra a mensagem no campo, a janela segue aberta e não há alerta geral', async () => {
    definirRota(
      'PATCH',
      CAMINHO_ENCERRAR,
      falhaCom(400, MENSAGEM_DADOS_INVALIDOS, { dataSaida: [MENSAGEM_MANUTENCAO_ERRO_DATA_SAIDA_ANTERIOR] }),
    );
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.type(campoKm(), '5200');
    await user.click(botaoEncerrar());

    expect(await screen.findByText(MENSAGEM_MANUTENCAO_ERRO_DATA_SAIDA_ANTERIOR)).toBeTruthy();
    expect(screen.getByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(ID_ORDEM) })).toBeTruthy();
    // O erro de campo também tem role="alert"; o alerta geral é o que mostra a mensagem padrão do 400.
    expect(screen.queryByText(MENSAGEM_DADOS_INVALIDOS)).toBeNull();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('400 sem campo conhecido mostra o alerta geral e a janela segue aberta', async () => {
    definirRota('PATCH', CAMINHO_ENCERRAR, falhaCom(400, MENSAGEM_DADOS_INVALIDOS, { campoDesconhecido: ['x'] }));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.type(campoKm(), '5200');
    await user.click(botaoEncerrar());

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_DADOS_INVALIDOS)).toBeTruthy();
    expect(screen.getByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(ID_ORDEM) })).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it.each([
    { status: 404, mensagem: MENSAGEM_REGISTRO_NAO_ENCONTRADO },
    { status: 409, mensagem: MENSAGEM_CONFLITO },
  ])('$status mostra o alerta ao fim do formulário e a janela segue aberta', async ({ status, mensagem }) => {
    definirRota('PATCH', CAMINHO_ENCERRAR, falhaCom(status, mensagem));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.type(campoKm(), '5200');
    await user.click(botaoEncerrar());

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(mensagem)).toBeTruthy();
    expect(screen.getByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(ID_ORDEM) })).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('sucesso manda o km, avisa e fecha a janela', async () => {
    definirRota('PATCH', CAMINHO_ENCERRAR, respondeCom(ordem));
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.type(campoKm(), '5200');
    await user.click(botaoEncerrar());

    expect(await screen.findByText(MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR)).toBeTruthy();
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    const envios = chamadasDe('PATCH', CAMINHO_ENCERRAR);
    expect(envios).toHaveLength(1);
    expect(envios[0].corpo).toMatchObject({ kmAtual: 5200 });
  });

  it('sucesso invalida as consultas de veículos e da visão geral (a frota e o resumo mudam com a ordem)', async () => {
    definirRota('PATCH', CAMINHO_ENCERRAR, respondeCom(ordem));
    const aoFechar = vi.fn();
    const tela = renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();
    tela.cliente.setQueryData(chaveFamiliaVeiculos(), { marcador: 'veiculos' });
    tela.cliente.setQueryData(chaveFamiliaVisaoGeral(), { marcador: 'visao-geral' });
    expect(tela.cliente.getQueryState(chaveFamiliaVeiculos())?.isInvalidated).toBe(false);
    expect(tela.cliente.getQueryState(chaveFamiliaVisaoGeral())?.isInvalidated).toBe(false);

    await user.type(campoKm(), '5200');
    await user.click(botaoEncerrar());

    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(tela.cliente.getQueryState(chaveFamiliaVeiculos())?.isInvalidated).toBe(true);
    expect(tela.cliente.getQueryState(chaveFamiliaVisaoGeral())?.isInvalidated).toBe(true);
  });

  it('durante o envio, Cancelar, Esc, clique no fundo e X não fecham; ao terminar, fecha', async () => {
    const pendente = respostaAdiada();
    definirRota('PATCH', CAMINHO_ENCERRAR, pendente.resposta);
    const aoFechar = vi.fn();
    renderizarComoFuncionario(<ModalEncerrarOrdem ordem={ordem} aoFechar={aoFechar} />);
    const user = userEvent.setup();

    await user.type(campoKm(), '5200');
    await user.click(botaoEncerrar());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_CANCELAR }).hasAttribute('disabled')).toBe(true),
    );
    const dialogo = screen.getByRole('dialog');

    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_CANCELAR }));
    fireEvent(dialogo, new Event('cancel', { cancelable: true }));
    fireEvent.click(dialogo);
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(aoFechar).not.toHaveBeenCalled();

    pendente.liberar({ ...ordem, aberta: false });
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
  });
});

describe('ManutencaoFrotaPagina (tela 14): Encerrar na linha', () => {
  const listaComDuasOrdens: Pagina<ManutencaoListaRetorno> = {
    itens: [ordemAberta(ID_ORDEM, 'ABC1D23'), ordemAberta(9002, 'XYZ9W87')],
    total: 2,
    pagina: 1,
    tamanhoPagina: 20,
  };
  const alertasVazios: AlertasRevisaoRetorno = { total: 0, itens: [], intervaloRevisaoKm: 10000 };
  const resumo: ResumoManutencaoRetorno = {
    ordensAbertas: 2,
    periodoInicio: '2026-11-01',
    periodoInicioStr: '01/11/2026',
    periodoFim: '2026-11-30',
    periodoFimStr: '30/11/2026',
    custoPeriodo: 0,
    custoPeriodoStr: 'R$ 0,00',
  };

  function prepararPagina(): void {
    definirRota('GET', CAMINHO_LISTA, respondeCom(listaComDuasOrdens));
    definirRota('GET', CAMINHO_ALERTAS, respondeCom(alertasVazios));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(resumo));
  }

  it('Encerrar na linha abre a janela da ordem certa', async () => {
    prepararPagina();
    renderizarComoFuncionario(<ManutencaoFrotaPagina />);
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: MENSAGEM_MANUTENCAO_TITULO, level: 1 })).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: mensagemManutencaoEncerrarTitulo(9002) }));

    expect(screen.getByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(9002) })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(ID_ORDEM) })).toBeNull();
  });

  it('sucesso recarrega a lista, os alertas e o resumo da manutenção', async () => {
    prepararPagina();
    definirRota('PATCH', `${CAMINHO_LISTA}/9002/encerrar`, respondeCom(ordemAberta(9002, 'XYZ9W87')));
    renderizarComoFuncionario(<ManutencaoFrotaPagina />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: mensagemManutencaoEncerrarTitulo(9002) }));
    const dialogo = screen.getByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(9002) });
    await user.type(within(dialogo).getByRole('spinbutton', { name: MENSAGEM_MANUTENCAO_CAMPO_KM_SAIDA }), '5200');
    const antesLista = chamadasDe('GET', CAMINHO_LISTA).length;
    const antesAlertas = chamadasDe('GET', CAMINHO_ALERTAS).length;
    const antesResumo = chamadasDe('GET', CAMINHO_RESUMO).length;

    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM }));

    await waitFor(() => {
      expect(chamadasDe('GET', CAMINHO_LISTA).length).toBeGreaterThan(antesLista);
      expect(chamadasDe('GET', CAMINHO_ALERTAS).length).toBeGreaterThan(antesAlertas);
      expect(chamadasDe('GET', CAMINHO_RESUMO).length).toBeGreaterThan(antesResumo);
    });
    expect(await screen.findByText(MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR)).toBeTruthy();
  });
});
