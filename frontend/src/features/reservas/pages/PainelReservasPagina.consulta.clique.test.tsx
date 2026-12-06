// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste, renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_VISTORIAS,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO,
  mensagemReservasPainelComAtraso,
  mensagemReservasPainelEntregues,
  mensagemReservasPainelEntreguesHoje,
  mensagemReservasPainelPendentes,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA,
  mensagemReservasPainelAcao,
} from '@/lib/mensagens';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import PainelReservasPagina from './PainelReservasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const DATA_STR = '30/11/2026';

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

/** Reserva de hoje na Norte Rent (locadora 2). */
const RESERVA_NORTE = item({
  origem: 'RESERVA',
  idReserva: 12,
  codigoReserva: 'AV-00042',
  nomeCliente: 'Ana Pereira',
  marca: 'Jeep',
  modelo: 'Renegade',
  idLocadora: 2,
  nomeLocadora: 'Norte Rent',
});
/** Locação já aberta hoje na Norte Rent (vai para a vistoria, tela 19). */
const LOCACAO_NORTE = item({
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
  idLocadora: 2,
  nomeLocadora: 'Norte Rent',
});
/** Devolução atrasada na Sul Car (locadora 3); vai para a devolução (tela 06). */
const DEVOLUCAO_SUL = item({
  origem: 'LOCACAO',
  idLocacao: 60,
  codigoReserva: 'AV-00060',
  nomeCliente: 'Carla Dias',
  status: 'ATRASADA',
  placa: 'KCK1A90',
  marca: 'Hyundai',
  modelo: 'HB20',
  idLocadora: 3,
  nomeLocadora: 'Sul Car',
});

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 2, nomeFantasia: 'Norte Rent', cidade: 'Curitiba', uf: 'PR', desativada: false },
    { idLocadora: 3, nomeFantasia: 'Sul Car', cidade: 'Porto Alegre', uf: 'RS', desativada: false },
    { idLocadora: 4, nomeFantasia: 'Velha Rent', cidade: 'Recife', uf: 'PE', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

function resposta(parcial: Partial<RespostaPainelOperacionalHoje> = {}): RespostaPainelOperacionalHoje {
  return {
    data: '2026-11-30',
    dataStr: DATA_STR,
    retiradas: [RESERVA_NORTE, LOCACAO_NORTE],
    devolucoes: [DEVOLUCAO_SUL],
    taxaOcupacaoPercentual: 0,
    veiculosLocados: 0,
    totalVeiculos: 0,
    devolucoesConcluidasHoje: 0,
    vistoriasPendentes: 0,
    ...parcial,
  };
}

/** Monta a tela com uma sessão da equipe da plataforma (operadora e AUTOVIA), com o cargo pedido (padrão ADMINISTRADOR). */
function renderizarEquipe(cargo: CargoFuncionario = 'ADMINISTRADOR') {
  const usuario: UsuarioSessao = {
    nome: 'Equipe',
    perfil: 'funcionario',
    cargo,
    empresaOperadora: true,
    equipeSuporteAutovia: true,
  };
  const autenticacao: AutenticacaoContextoValor = {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
  return render(
    <QueryClientProvider client={criarClienteTeste()}>
      <AvisoProvider>
        <AutenticacaoContexto.Provider value={autenticacao}>
          <MemoryRouter initialEntries={[CAMINHOS.reservas]}>
            <PainelReservasPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

/** Item da fila pelo nome do cliente (o cartão é o `li`). */
function cartaoDoCliente(nome: string): HTMLElement {
  return screen.getByText(nome).closest('li') as HTMLElement;
}

/** Cartão de resumo pelo nome acessível. */
function cartaoResumo(rotulo: string): HTMLElement {
  return screen.getByRole('region', { name: rotulo });
}

function filtroLocadora(): HTMLSelectElement {
  return screen.getByRole('combobox', { name: 'Locadora' }) as HTMLSelectElement;
}

describe('PainelReservasPagina (tela 15): visão da equipe da plataforma', () => {
  it('fora da equipe: sem filtro, sem linha Locadora, sem "Ver detalhe", sem chamada às opções, e os botões de sempre', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ devolucoes: [DEVOLUCAO_SUL] })));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.reservas });
    await screen.findByText('Ana Pereira');

    expect(screen.queryByRole('combobox', { name: 'Locadora' })).toBeNull();
    expect(screen.queryByText('Norte Rent')).toBeNull();
    expect(screen.queryByRole('link', { name: SINISTROS_VER_DETALHE })).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
    expect(chamadasDe('GET', CAMINHO_HOJE)[0]?.parametros).toBeUndefined();

    const reserva = cartaoDoCliente('Ana Pereira');
    expect(within(reserva).getByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR, '#AV-00042') })).toBeTruthy();
    const locacao = cartaoDoCliente('Bruno Lima');
    expect(within(locacao).getByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA, '#AV-00077') })).toBeTruthy();
    expect(within(locacao).getByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO, '#AV-00077') })).toBeTruthy();
    const devolucao = cartaoDoCliente('Carla Dias');
    expect(within(devolucao).getByRole('link', { name: mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO, '#AV-00060') })).toBeTruthy();
  });

  it('equipe: o filtro aparece em "Todas as locadoras", com as opções (a desativada com a marca) e sem id na consulta', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta()));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();

    await screen.findByText('Ana Pereira');
    const filtro = filtroLocadora();
    expect(filtro.value).toBe('');
    expect(within(filtro).getByRole('option', { name: 'Todas as locadoras' })).toBeTruthy();
    expect(await screen.findByRole('option', { name: 'Norte Rent' })).toBeTruthy();
    expect(within(filtro).getByRole('option', { name: 'Velha Rent (desativada)' })).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_HOJE)[0]?.parametros).toBeUndefined();
  });

  it('equipe: a linha Locadora do cartão mostra o nome, a cidade e a UF da locadora da linha', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta()));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');

    const reserva = cartaoDoCliente('Ana Pereira');
    expect(await within(reserva).findByText('Curitiba/PR')).toBeTruthy();
    expect(within(reserva).getByText('Norte Rent')).toBeTruthy();
    expect(within(reserva).getByText('Locadora')).toBeTruthy();
    const devolucao = cartaoDoCliente('Carla Dias');
    expect(within(devolucao).getByText('Sul Car')).toBeTruthy();
  });

  it('equipe: não há botão de ação; "Ver detalhe" da reserva vai para a retirada (16) e o da locação para a vistoria (19)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ devolucoes: [] })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe('ADMINISTRADOR');
    await screen.findByText('Ana Pereira');

    expect(screen.queryByRole('link', { name: /Entregar Veículo/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Termo Vistoria/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Emitir Contrato/ })).toBeNull();

    const linkReserva = within(cartaoDoCliente('Ana Pereira')).getByRole('link', { name: SINISTROS_VER_DETALHE });
    expect(linkReserva.getAttribute('href')).toBe('/back-office/locacoes/retirada/12');
    const linkLocacao = within(cartaoDoCliente('Bruno Lima')).getByRole('link', { name: SINISTROS_VER_DETALHE });
    expect(linkLocacao.getAttribute('href')).toBe('/back-office/locacoes/55/vistoria');
  });

  it('equipe: "Ver detalhe" aponta com aria-describedby para a célula que identifica a linha (nome e código)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ devolucoes: [] })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');

    const link = within(cartaoDoCliente('Ana Pereira')).getByRole('link', { name: SINISTROS_VER_DETALHE });
    const idDescricao = link.getAttribute('aria-describedby');
    expect(idDescricao).toBeTruthy();
    const celula = document.getElementById(idDescricao ?? '');
    expect(celula?.textContent).toContain('Ana Pereira');
    expect(celula?.textContent).toContain('#AV-00042');
  });

  it('equipe: na devolução, "Ver detalhe" vai para a devolução (06) e "Registrar devolução" não aparece, mesmo para ADMINISTRADOR', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [], devolucoes: [DEVOLUCAO_SUL] })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe('ADMINISTRADOR');
    await screen.findByText('Carla Dias');

    expect(screen.queryByRole('link', { name: /Registrar devolução/ })).toBeNull();
    const link = within(cartaoDoCliente('Carla Dias')).getByRole('link', { name: SINISTROS_VER_DETALHE });
    expect(link.getAttribute('href')).toBe('/back-office/locacoes/60/devolucao');
  });

  it('equipe: qualquer cargo vê "Ver detalhe" no lugar dos botões de ação', async () => {
    const cargos: readonly CargoFuncionario[] = ['ATENDENTE', 'VENDEDOR', 'FINANCEIRO', 'GESTOR_FROTA', 'ADMINISTRATIVO'];
    for (const cargo of cargos) {
      definirRota('GET', CAMINHO_HOJE, respondeCom(resposta()));
      definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
      const { unmount } = renderizarEquipe(cargo);
      await screen.findByText('Ana Pereira');

      expect(screen.queryByRole('link', { name: /Entregar Veículo|Termo Vistoria|Emitir Contrato|Registrar devolução/ })).toBeNull();
      expect(screen.getAllByRole('link', { name: SINISTROS_VER_DETALHE })).toHaveLength(3);
      unmount();
    }
  });

  it('equipe: trocar a locadora manda idLocadora na consulta, e a lista mostra a locadora escolhida', async () => {
    const respostaTodas = resposta();
    const respostaNorte = resposta({ retiradas: [RESERVA_NORTE], devolucoes: [] });
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    definirRota('GET', CAMINHO_HOJE, (chamada) => {
      const idLocadora = (chamada.parametros as { idLocadora?: number } | undefined)?.idLocadora;
      return idLocadora === 2 ? respostaNorte : respostaTodas;
    });
    renderizarEquipe();
    await screen.findByText('Bruno Lima');
    await screen.findByRole('option', { name: 'Norte Rent' });

    const user = userEvent.setup();
    await user.selectOptions(filtroLocadora(), '2');

    await waitFor(() => expect(chamadasDe('GET', CAMINHO_HOJE).at(-1)?.parametros).toEqual({ idLocadora: 2 }));
    await waitFor(() => expect(screen.queryByText('Bruno Lima')).toBeNull());
    expect(screen.getByText('Ana Pereira')).toBeTruthy();
    expect(filtroLocadora().value).toBe('2');
  });

  it('equipe: erro nas opções não derruba a lista, que segue em "Todas"', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ devolucoes: [] })));
    definirRota('GET', CAMINHO_OPCOES, falhaCom(503, 'Falha de teste'));
    renderizarEquipe();

    expect(await screen.findByText('Ana Pereira')).toBeTruthy();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(chamadasDe('GET', CAMINHO_HOJE)[0]?.parametros).toBeUndefined();
    expect(filtroLocadora().value).toBe('');
  });

  it('equipe: a lista cortada em 200 mostra o aviso; lista inteira não mostra', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ listasCortadas: true })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    const { unmount } = renderizarEquipe();
    expect(await screen.findByText(MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA)).toBeTruthy();
    unmount();

    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ listasCortadas: false })));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');
    expect(screen.queryByText(MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA)).toBeNull();
  });

  it('equipe: os cartões de contagem usam retiradasTotal e devolucoesTotal quando vierem', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradasTotal: 230, devolucoesTotal: 41, listasCortadas: true })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');

    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS)).getByText('230')).toBeTruthy();
    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES)).getByText('41')).toBeTruthy();
  });

  it('equipe: sem totais do servidor, as contagens seguem a lista (como antes)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ devolucoes: [DEVOLUCAO_SUL] })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');

    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS)).getByText('2')).toBeTruthy();
    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES)).getByText('1')).toBeTruthy();
  });
});

/** Barras de progresso dos três cartões de resumo (a classe é a da barra; o cartão de ocupação não tem). */
function barrasDeProgresso(): number {
  const rotulos = [
    MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS,
    MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES,
    MENSAGEM_RESERVAS_PAINEL_CARTAO_VISTORIAS,
  ];
  return rotulos.reduce((total, rotulo) => total + cartaoResumo(rotulo).querySelectorAll('.h-1\\.5').length, 0);
}

describe('PainelReservasPagina (tela 15): lista cortada em 200 (consulta da equipe)', () => {
  it('lista cortada: sem barras de progresso e sem contadores derivados da lista; os totais do servidor continuam', async () => {
    definirRota(
      'GET',
      CAMINHO_HOJE,
      respondeCom(
        resposta({
          retiradas: [RESERVA_NORTE, LOCACAO_NORTE],
          devolucoes: [DEVOLUCAO_SUL],
          retiradasTotal: 230,
          devolucoesTotal: 41,
          devolucoesConcluidasHoje: 3,
          vistoriasPendentes: 2,
          listasCortadas: true,
        }),
      ),
    );
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');

    // Totais do servidor: continuam.
    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS)).getByText('230')).toBeTruthy();
    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES)).getByText('41')).toBeTruthy();
    expect(within(cartaoResumo(MENSAGEM_RESERVAS_PAINEL_CARTAO_VISTORIAS)).getByText('2')).toBeTruthy();
    expect(screen.getByText(MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA)).toBeTruthy();

    // Derivados da lista: somem.
    expect(barrasDeProgresso()).toBe(0);
    expect(screen.queryByText(mensagemReservasPainelEntregues(1))).toBeNull();
    expect(screen.queryByText(mensagemReservasPainelPendentes(1))).toBeNull();
    expect(screen.queryByText(mensagemReservasPainelComAtraso(1))).toBeNull();
    expect(screen.queryByText(mensagemReservasPainelEntreguesHoje(1))).toBeNull();
  });

  it('sem corte: o DOM dos cartões é o de hoje (barras e contadores da lista aparecem)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta({ retiradas: [RESERVA_NORTE, LOCACAO_NORTE], devolucoes: [DEVOLUCAO_SUL] })));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarEquipe();
    await screen.findByText('Ana Pereira');

    expect(barrasDeProgresso()).toBe(3);
    expect(screen.getByText(mensagemReservasPainelEntregues(1))).toBeTruthy();
    expect(screen.getAllByText(mensagemReservasPainelPendentes(1))).toHaveLength(2);
    expect(screen.getByText(mensagemReservasPainelComAtraso(1))).toBeTruthy();
  });
});
