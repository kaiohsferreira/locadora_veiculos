// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import { chaveFamiliaManutencao } from '@/features/manutencao/hooks/chavesManutencao';
import {
  MENSAGEM_CUSTO_ERRO_ATUALIZAR,
  MENSAGEM_CUSTO_ERRO_CARTOES,
  MENSAGEM_CUSTO_ERRO_INTERVALO,
  MENSAGEM_CUSTO_LINK_TELA_14,
  MENSAGEM_CUSTO_TABELA_TITULO,
  MENSAGEM_CUSTO_TENTAR_NOVAMENTE,
  MENSAGEM_CUSTO_TITULO,
} from '@/lib/mensagensCustoResultadoFrota';
import {
  MENSAGEM_CONFLITO,
  MENSAGEM_MANUTENCAO_BOTAO_CANCELAR,
  MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM,
  MENSAGEM_MANUTENCAO_CAMPO_KM_SAIDA,
  MENSAGEM_MANUTENCAO_ERRO_LISTA,
  MENSAGEM_MANUTENCAO_LIMPAR_FILTROS,
  MENSAGEM_MANUTENCAO_LISTA_VAZIA,
  MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR,
  MENSAGEM_MANUTENCAO_TIPO_TODAS,
  MENSAGEM_REGISTRO_NAO_ENCONTRADO,
  mensagemManutencaoEncerrarTitulo,
} from '@/lib/mensagens';
import type { ManutencaoListaRetorno, AlertasRevisaoRetorno, ResumoManutencaoRetorno } from '@/types/manutencao';
import type { Pagina } from '@/types/api';
import { RESULTADO_ADMIN, RESULTADO_GESTOR } from '@/features/manutencao/custo-resultado/fixturasCustoResultado';
import ManutencaoFrotaPagina from '@/features/manutencao/pages/ManutencaoFrotaPagina';
import CustoResultadoFrotaPagina from './CustoResultadoFrotaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_CUSTO = '/api/painel/custo-resultado-frota';
const CAMINHO_LISTA = '/api/manutencoes';
const CAMINHO_ALERTAS = '/api/manutencoes/alertas';
const CAMINHO_RESUMO = '/api/manutencoes/resumo';

function ordem(id: number, tipo: 'PREVENTIVA' | 'CORRETIVA', aberta: boolean): ManutencaoListaRetorno {
  return {
    idManutencao: id,
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Jeep',
    modelo: 'Renegade',
    fotoCapa: null,
    erroFotoCapa: null,
    tipo,
    dataEntrada: '2026-11-10',
    dataEntradaStr: '10/11/2026',
    dataSaida: aberta ? null : '2026-11-20',
    dataSaidaStr: aberta ? '' : '20/11/2026',
    kmRegistrado: 40120,
    oficina: 'Oficina Central AutoVia CGH',
    descricao: 'Troca de óleo e filtros',
    custo: aberta ? null : 250.5,
    custoStr: aberta ? '' : 'R$ 250,50',
    aberta,
  };
}

/** Lista com `total` ordens (a página mostra até 20). Cada chamada devolve a mesma página. */
function listaComTotal(total: number): Pagina<ManutencaoListaRetorno> {
  return {
    itens: [ordem(8841, 'PREVENTIVA', true), ordem(8842, 'CORRETIVA', false)],
    total,
    pagina: 1,
    tamanhoPagina: 20,
  };
}

const ALERTAS_VAZIOS: AlertasRevisaoRetorno = { total: 0, itens: [], intervaloRevisaoKm: 10000 };
const RESUMO: ResumoManutencaoRetorno = {
  ordensAbertas: 38,
  periodoInicio: '2026-11-01',
  periodoInicioStr: '01/11/2026',
  periodoFim: '2026-11-30',
  periodoFimStr: '30/11/2026',
  custoPeriodo: 142800,
  custoPeriodoStr: 'R$ 142.800,00',
};

function prepararLista(total = 2): void {
  definirRota('GET', CAMINHO_LISTA, respondeCom(listaComTotal(total)));
}

function campoData(nome: RegExp): HTMLInputElement {
  return screen.getByLabelText(nome) as HTMLInputElement;
}

function botaoAplicar(): HTMLElement {
  return screen.getByRole('button', { name: 'Aplicar' });
}

/** Texto de toda a tela (sem os atributos), para conferir o que aparece e o que não aparece. */
function textoDaTela(): string {
  return document.body.textContent ?? '';
}

describe('CustoResultadoFrotaPagina (tela 10) em clique', () => {
  it('administrador vê faturamento, variação, ticket, composição e o custo', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });

    expect(await screen.findByRole('heading', { name: MENSAGEM_CUSTO_TITULO, level: 1 })).toBeTruthy();
    expect(await screen.findByText('R$ 1.842.650,00')).toBeTruthy();
    expect(screen.getByText('+14,2%')).toBeTruthy();
    expect(screen.getByText('Ticket Médio / Locação')).toBeTruthy();
    expect(screen.getByText('R$ 1.146,16')).toBeTruthy();
    expect(screen.getByText('Composição da receita')).toBeTruthy();
    expect(screen.getByText('R$ 142.800,00')).toBeTruthy();
  });

  it('os campos nascem com o período do servidor, e o cabeçalho e o "vs." usam as datas prontas dele', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });

    const periodo = await screen.findByText('Período: 01/11/2026 a 30/11/2026');
    expect(periodo).toBeTruthy();
    // O período não quebra no meio, e o selo e o período só dividem a linha a partir de xl.
    expect(periodo.className).toContain('whitespace-nowrap');
    expect(periodo.parentElement?.className).toContain('xl:flex-row');
    expect(campoData(/Data inicial/).value).toBe('2026-11-01');
    expect(campoData(/Data final/).value).toBe('2026-11-30');
    expect(screen.getByText('vs. 02/10/2026 a 31/10/2026 (R$ 1.613.500,00)')).toBeTruthy();
    // O subtítulo separa o que segue o período do que é a situação atual.
    expect(textoDaTela()).toContain('Veículos parados e ordens mostram a situação atual.');
    expect(textoDaTela()).not.toContain('veículos parados e ordens da frota no período escolhido');
    // O número em oficina é 38 no fixture, com o plural.
    expect(textoDaTela()).toContain('veículos (2,8% da frota total)');
  });

  it('gestor de frota não vê faturamento, ticket nem composição, e a tela não mostra R$ desses blocos', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_GESTOR));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'GESTOR_FROTA' });

    expect(await screen.findByText('R$ 142.800,00')).toBeTruthy();
    expect(screen.queryByText('Faturamento')).toBeNull();
    expect(screen.queryByText('Ticket Médio / Locação')).toBeNull();
    expect(screen.queryByText('Composição da receita')).toBeNull();
    expect(screen.queryByText(/da receita/)).toBeNull();
    const texto = textoDaTela();
    expect(texto).not.toContain('R$ 1.842.650');
    expect(texto).not.toContain('Locações:');
    expect(texto).not.toContain('Seminovos:');
    expect(texto).not.toContain('vs. período anterior');
    // Os cartões de custo e de imobilização continuam: a grade não perde colunas.
    expect(screen.getByText('Custo Manutenção Frota')).toBeTruthy();
    expect(screen.getByText('Imobilização em Oficina')).toBeTruthy();
  });

  it('período invertido barra no campo, mostra o erro com aria-invalid e não chama a API de novo', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    const user = userEvent.setup();

    fireEvent.change(campoData(/Data inicial/), { target: { value: '2026-12-05' } });
    await user.click(botaoAplicar());

    expect(await screen.findByText(MENSAGEM_CUSTO_ERRO_INTERVALO)).toBeTruthy();
    expect(campoData(/Data inicial/).getAttribute('aria-invalid')).toBe('true');
    expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(1);
  });

  it('período com mais de 366 dias barra no campo final e não chama a API', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    const user = userEvent.setup();

    fireEvent.change(campoData(/Data inicial/), { target: { value: '2025-01-01' } });
    fireEvent.change(campoData(/Data final/), { target: { value: '2026-11-30' } });
    await user.click(botaoAplicar());

    expect(await screen.findByText('O período informado passa do limite de 366 dias.')).toBeTruthy();
    expect(campoData(/Data final/).getAttribute('aria-invalid')).toBe('true');
    expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(1);
  });

  it('"Aplicar" com período válido chama a rota com de e ate, e os cartões mostram o período novo', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    const user = userEvent.setup();

    fireEvent.change(campoData(/Data inicial/), { target: { value: '2026-10-01' } });
    fireEvent.change(campoData(/Data final/), { target: { value: '2026-10-31' } });
    await user.click(botaoAplicar());

    await waitFor(() => expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(2));
    expect(chamadasDe('GET', CAMINHO_CUSTO)[1].parametros).toEqual({ de: '2026-10-01', ate: '2026-10-31' });
  });

  it('a tabela busca, filtra por tipo e pagina chamando GET /api/manutencoes com os parâmetros certos', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista(45);
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    await screen.findByRole('heading', { name: MENSAGEM_CUSTO_TABELA_TITULO, level: 2 });
    const user = userEvent.setup();

    await user.type(screen.getByRole('searchbox', { name: /Buscar por placa/ }), 'bra2e19');
    await waitFor(() =>
      expect(chamadasDe('GET', CAMINHO_LISTA).some((chamada) => (chamada.parametros as { busca?: string }).busca === 'bra2e19')).toBe(true),
    );

    await user.click(screen.getByRole('button', { name: 'Corretivas' }));
    await waitFor(() =>
      expect(chamadasDe('GET', CAMINHO_LISTA).at(-1)?.parametros).toMatchObject({ tipo: 'CORRETIVA', pagina: 1, busca: 'bra2e19' }),
    );

    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_TIPO_TODAS }));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_LISTA).at(-1)?.parametros).not.toHaveProperty('tipo'));

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_LISTA).at(-1)?.parametros).toMatchObject({ pagina: 2, tamanhoPagina: 20 }));
  });

  it('erro dos cartões mostra Tentar novamente, e a nova tentativa mostra os números', async () => {
    definirRota('GET', CAMINHO_CUSTO, respostasEmSequencia(falhaCom(500, 'erro interno'), respondeCom(RESULTADO_ADMIN)));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_CUSTO_ERRO_CARTOES)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: MENSAGEM_CUSTO_TENTAR_NOVAMENTE }));

    expect(await screen.findByText('R$ 1.842.650,00')).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(2);
  });

  it('falha de atualização mantém os números que já estavam na tela e mostra o aviso com nova tentativa', async () => {
    definirRota('GET', CAMINHO_CUSTO, respostasEmSequencia(respondeCom(RESULTADO_ADMIN), falhaCom(409, MENSAGEM_CONFLITO)));
    prepararLista();
    const tela = renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');

    await act(async () => {
      await tela.cliente.invalidateQueries({ queryKey: chaveFamiliaManutencao() });
    });

    expect(await screen.findByText(MENSAGEM_CUSTO_ERRO_ATUALIZAR)).toBeTruthy();
    expect(screen.getByText('R$ 1.842.650,00')).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_CUSTO_ERRO_CARTOES)).toBeNull();
  });

  it('o link "Custos e resultado" da tela 14 leva à tela 10', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(listaComTotal(2)));
    definirRota('GET', CAMINHO_ALERTAS, respondeCom(ALERTAS_VAZIOS));
    definirRota('GET', CAMINHO_RESUMO, respondeCom(RESUMO));
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_GESTOR));
    const rotas = (
      <Routes>
        <Route path={CAMINHOS.manutencao} element={<ManutencaoFrotaPagina />} />
        <Route path={CAMINHOS.custoResultadoFrota} element={<CustoResultadoFrotaPagina />} />
      </Routes>
    );
    const tela = renderizarComoFuncionario(rotas, { cargo: 'GESTOR_FROTA', rota: CAMINHOS.manutencao });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: MENSAGEM_CUSTO_LINK_TELA_14 }));

    expect(tela.caminhoAtual()).toBe(CAMINHOS.custoResultadoFrota);
    expect(await screen.findByRole('heading', { name: MENSAGEM_CUSTO_TITULO, level: 1 })).toBeTruthy();
    expect(within(document.body).queryByRole('heading', { name: 'Manutenção da Frota' })).toBeNull();
  });

  it('erro da tabela é independente do erro dos cartões, e Tentar novamente da tabela recarrega só a tabela', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    definirRota('GET', CAMINHO_LISTA, respostasEmSequencia(falhaCom(500, 'erro'), respondeCom(listaComTotal(2))));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    expect(await screen.findByText(MENSAGEM_MANUTENCAO_ERRO_LISTA)).toBeTruthy();
    expect(screen.getByText('R$ 1.842.650,00')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: MENSAGEM_CUSTO_TENTAR_NOVAMENTE }));

    expect(await screen.findByText('Em aberto')).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(1);
    expect(chamadasDe('GET', CAMINHO_LISTA)).toHaveLength(2);
  });

  it('Aplicar com período novo mostra os números novos e NÃO refaz a tabela', async () => {
    const novo = { ...RESULTADO_ADMIN, de: '2026-10-01', ate: '2026-10-31', faturamentoStr: 'R$ 999,00' };
    definirRota('GET', CAMINHO_CUSTO, respostasEmSequencia(respondeCom(RESULTADO_ADMIN), respondeCom(novo)));
    prepararLista(2);
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    await screen.findByText('Em aberto');
    const listasAntes = chamadasDe('GET', CAMINHO_LISTA).length;
    const user = userEvent.setup();

    fireEvent.change(campoData(/Data inicial/), { target: { value: '2026-10-01' } });
    fireEvent.change(campoData(/Data final/), { target: { value: '2026-10-31' } });
    await user.click(botaoAplicar());

    expect(await screen.findByText('R$ 999,00')).toBeTruthy();
    expect(screen.queryByText('R$ 1.842.650,00')).toBeNull();
    expect(chamadasDe('GET', CAMINHO_LISTA)).toHaveLength(listasAntes);
  });

  it('o foco vai para o primeiro campo com erro, e o campo fica com aria-invalid', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    const user = userEvent.setup();

    fireEvent.change(campoData(/Data inicial/), { target: { value: '2026-12-05' } });
    await user.click(botaoAplicar());

    await screen.findByText(MENSAGEM_CUSTO_ERRO_INTERVALO);
    expect(document.activeElement).toBe(campoData(/Data inicial/));
    expect(campoData(/Data inicial/).getAttribute('aria-invalid')).toBe('true');
  });

  it('aplicar o mesmo período duas vezes não chama a API de novo', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    const user = userEvent.setup();

    fireEvent.change(campoData(/Data inicial/), { target: { value: '2026-10-01' } });
    fireEvent.change(campoData(/Data final/), { target: { value: '2026-10-31' } });
    await user.click(botaoAplicar());
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(2));
    await user.click(botaoAplicar());
    await user.click(botaoAplicar());

    expect(chamadasDe('GET', CAMINHO_CUSTO)).toHaveLength(2);
  });

  it('valoresVisiveis verdadeiro com nulos: traços nos valores, selo da receita com o traço, e a tela não quebra', async () => {
    const nulos = {
      ...RESULTADO_ADMIN,
      faturamento: null,
      faturamentoStr: '',
      variacaoFaturamentoPercentual: null,
      faturamentoAnterior: null,
      faturamentoAnteriorStr: '',
      ticketMedioLocacao: null,
      ticketMedioLocacaoStr: '',
      quantidadeLocacoesFaturadas: null,
      percentualCustoSobreFaturamento: null,
      percentualLocacoes: null,
      percentualSeminovos: null,
      tempoMedioOficinaDias: null,
      tempoMedioOficinaStr: '',
    };
    definirRota('GET', CAMINHO_CUSTO, respondeCom(nulos));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });

    expect(await screen.findByText('Ticket Médio / Locação')).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.getByText('— da receita')).toBeTruthy();
    expect(screen.getByText('Composição da receita')).toBeTruthy();
  });

  it('vazamento: valoresVisiveis falso com valores preenchidos não mostra faturamento, ticket, composição nem Locações', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom({ ...RESULTADO_ADMIN, valoresVisiveis: false }));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'GESTOR_FROTA' });

    expect(await screen.findByText('R$ 142.800,00')).toBeTruthy();
    // Sem valores, a tela mostra o custo total, o da preventiva e o da corretiva, e esconde o faturamento.
    expect(screen.getByText('R$ 81.300,00')).toBeTruthy();
    expect(screen.getByText('R$ 61.500,00')).toBeTruthy();
    expect(screen.queryByText('Faturamento')).toBeNull();
    const texto = textoDaTela();
    expect(texto).not.toContain('R$ 1.842.650');
    expect(texto).not.toContain('R$ 1.146,16');
    expect(texto).not.toContain('Composição da receita');
    expect(texto).not.toContain('Locações:');
    expect(texto).not.toContain('Ticket Médio');
    expect(texto).not.toContain('vs. 02/10/2026');
  });

  it('o aviso de falha de atualização some depois de uma nova tentativa que dá certo', async () => {
    definirRota('GET', CAMINHO_CUSTO, respostasEmSequencia(respondeCom(RESULTADO_ADMIN), falhaCom(503, MENSAGEM_CONFLITO), respondeCom(RESULTADO_ADMIN)));
    prepararLista();
    const tela = renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    await act(async () => {
      await tela.cliente.invalidateQueries({ queryKey: chaveFamiliaManutencao() });
    });
    expect(await screen.findByText(MENSAGEM_CUSTO_ERRO_ATUALIZAR)).toBeTruthy();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: MENSAGEM_CUSTO_TENTAR_NOVAMENTE }));

    await waitFor(() => expect(screen.queryByText(MENSAGEM_CUSTO_ERRO_ATUALIZAR)).toBeNull());
    expect(screen.getByText('R$ 1.842.650,00')).toBeTruthy();
  });

  it('o rodapé da tabela diz "ordem de serviço" no singular quando há uma só', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    definirRota('GET', CAMINHO_LISTA, respondeCom(listaComTotal(1)));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });

    // O resumo do rodapé tem números em spans próprios: confere-se o texto da tela inteira.
    await waitFor(() => expect(textoDaTela()).toContain('de 1 ordem de serviço'));
    expect(textoDaTela()).not.toContain('ordens de serviço');
  });

  it('a busca sem resultado mostra o vazio com "Limpar filtros", que zera a busca', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.type(screen.getByRole('searchbox', { name: /Buscar por placa/ }), 'zzz');
    expect(await screen.findByText(MENSAGEM_MANUTENCAO_LISTA_VAZIA)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_LIMPAR_FILTROS }));

    expect((screen.getByRole('searchbox', { name: /Buscar por placa/ }) as HTMLInputElement).value).toBe('');
  });

  it('o cabeçalho tolera a data inicial nula: mostra o traço no lugar dela, sem quebrar nem escrever "null"', async () => {
    // O tipo diz texto, mas o teste simula um servidor que manda nulo: a tela não pode quebrar.
    definirRota('GET', CAMINHO_CUSTO, respondeCom({ ...RESULTADO_ADMIN, deStr: null as unknown as string }));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });

    expect(await screen.findByText('Período: — a 30/11/2026')).toBeTruthy();
    expect(textoDaTela()).not.toContain('null');
  });

  it('403 nos cartões: mostra o estado de erro com a mensagem do servidor, sem valores e sem quebrar', async () => {
    definirRota('GET', CAMINHO_CUSTO, falhaCom(403, 'Seu cargo não pode ver o resultado da frota.'));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'GESTOR_FROTA' });

    expect(await screen.findByText(MENSAGEM_CUSTO_ERRO_CARTOES)).toBeTruthy();
    expect(screen.getByText('Seu cargo não pode ver o resultado da frota.')).toBeTruthy();
    expect(screen.getByRole('button', { name: MENSAGEM_CUSTO_TENTAR_NOVAMENTE })).toBeTruthy();
    expect(screen.queryByText('Faturamento')).toBeNull();
    expect(screen.queryByText('Custo Manutenção Frota')).toBeNull();
    expect(screen.queryByText('R$ 142.800,00')).toBeNull();
    expect(screen.queryByText('R$ 1.842.650,00')).toBeNull();
    // A tabela de ordens segue na tela: o erro dos cartões não derruba a lista.
    expect(await screen.findByText('Em aberto')).toBeTruthy();
  });

  it('não existem na tela os blocos cortados do desenho: exportar DRE, conciliação, upsell, gateway, telemetria, rentabilidade, peças, teto, meta, laudo, orçamento, extrato e previsão', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    await screen.findByText('R$ 1.842.650,00');
    await screen.findByText('Em aberto');

    const texto = textoDaTela();
    for (const termo of [
      'Exportar DRE',
      'Conciliação',
      'Upsell',
      'Gateway',
      'Telemetria',
      'Rentabilidade',
      'Aguardando Peças',
      'Limite teto',
      'Meta',
      'Laudo',
      'Orçamento',
      'Extrato',
      'Previsão',
    ]) {
      expect(texto, termo).not.toContain(termo);
    }
  });
});

describe('CustoResultadoFrotaPagina (tela 10): Encerrar OS na coluna de ações', () => {
  const CAMINHO_ENCERRAR_ABERTA = `${CAMINHO_LISTA}/8841/encerrar`;

  function campoKm(): HTMLElement {
    return screen.getByRole('spinbutton', { name: MENSAGEM_MANUTENCAO_CAMPO_KM_SAIDA });
  }

  it('a ordem aberta tem o botão "Encerrar OS"; a encerrada não tem botão', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });

    expect(await screen.findByRole('button', { name: 'Encerrar OS #8841' })).toBeTruthy();
    expect(screen.getByText('Encerrar OS')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Encerrar OS #8842' })).toBeNull();
  });

  it('clicar em "Encerrar OS" abre o modal da ordem certa', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Encerrar OS #8841' }));

    expect(await screen.findByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(8841) })).toBeTruthy();
    expect(chamadasDe('PATCH', CAMINHO_ENCERRAR_ABERTA)).toHaveLength(0);
  });

  it('cancelar fecha o modal e não envia o PATCH', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Encerrar OS #8841' }));
    await screen.findByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(8841) });
    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_CANCELAR }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(chamadasDe('PATCH', CAMINHO_ENCERRAR_ABERTA)).toHaveLength(0);
  });

  it('confirmar envia o PATCH da ordem certa com o km digitado', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    definirRota('PATCH', CAMINHO_ENCERRAR_ABERTA, respondeCom(ordem(8841, 'PREVENTIVA', false)));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Encerrar OS #8841' }));
    await user.type(campoKm(), '5200');
    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM }));

    await waitFor(() => expect(chamadasDe('PATCH', CAMINHO_ENCERRAR_ABERTA)).toHaveLength(1));
    expect(chamadasDe('PATCH', CAMINHO_ENCERRAR_ABERTA)[0].corpo).toMatchObject({ kmAtual: 5200 });
  });

  it('depois do sucesso: a lista e o resultado da frota são consultados de novo, aparece o aviso e o modal fecha', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    definirRota('PATCH', CAMINHO_ENCERRAR_ABERTA, respondeCom(ordem(8841, 'PREVENTIVA', false)));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();
    await screen.findByText('R$ 1.842.650,00');
    await user.click(await screen.findByRole('button', { name: 'Encerrar OS #8841' }));
    await user.type(campoKm(), '5200');
    const listasAntes = chamadasDe('GET', CAMINHO_LISTA).length;
    const custoAntes = chamadasDe('GET', CAMINHO_CUSTO).length;

    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM }));

    expect(await screen.findByText(MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_LISTA).length).toBeGreaterThan(listasAntes));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_CUSTO).length).toBeGreaterThan(custoAntes));
  });

  it('erro 409 aparece dentro do modal, e o modal continua aberto', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    definirRota('PATCH', CAMINHO_ENCERRAR_ABERTA, falhaCom(409, MENSAGEM_CONFLITO));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Encerrar OS #8841' }));
    await user.type(campoKm(), '5200');
    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM }));

    const dialogo = await screen.findByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(8841) });
    expect(within(dialogo).getByText(MENSAGEM_CONFLITO)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR)).toBeNull();
  });

  it('erro 404 (a ordem não existe mais) aparece dentro do modal, e o modal continua aberto sem aviso de sucesso', async () => {
    definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
    prepararLista();
    definirRota('PATCH', CAMINHO_ENCERRAR_ABERTA, falhaCom(404, MENSAGEM_REGISTRO_NAO_ENCONTRADO));
    renderizarComoFuncionario(<CustoResultadoFrotaPagina />, { cargo: 'ADMINISTRADOR' });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Encerrar OS #8841' }));
    await user.type(campoKm(), '5200');
    await user.click(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM }));

    const dialogo = await screen.findByRole('dialog', { name: mensagemManutencaoEncerrarTitulo(8841) });
    expect(within(dialogo).getByText(MENSAGEM_REGISTRO_NAO_ENCONTRADO)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR)).toBeNull();
  });
});
