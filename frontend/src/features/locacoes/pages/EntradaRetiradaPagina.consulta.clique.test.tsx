// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { criarClienteTeste } from '@/test/clique';
import { MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA, MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import { MENSAGENS_DEVOLUCAO } from '@/lib/mensagensDevolucao';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import type { CargoFuncionario } from '@/types/enums';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { DevolucaoPendente } from '@/types/devolucao';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import EntradaRetiradaPagina from './EntradaRetiradaPagina';

/**
 * API falsa desta tela. Cada GET responde pela rota definida no teste. Qualquer POST, PATCH, PUT ou DELETE fica registrado e
 * falha, para o teste ver se a tela tentou gravar (a visão da equipe não pode gravar ao abrir).
 */
const falso = vi.hoisted(() => {
  interface ChamadaFalsa { metodo: string; caminho: string; parametros: unknown }
  const chamadas: ChamadaFalsa[] = [];
  const rotas = new Map<string, (parametros: unknown) => unknown>();
  const gravacaoRecusada = (metodo: string) => async (caminho: string): Promise<never> => {
    chamadas.push({ metodo, caminho, parametros: undefined });
    throw new Error(`Gravação inesperada ao abrir a tela: ${metodo} ${caminho}`);
  };
  const api = {
    get: async (caminho: string, configuracao?: { params?: unknown }): Promise<{ data: unknown }> => {
      const parametros = configuracao?.params;
      chamadas.push({ metodo: 'GET', caminho, parametros });
      const rota = rotas.get(caminho);
      if (rota === undefined) throw new Error(`Sem rota de teste para GET ${caminho}`);
      return { data: await rota(parametros) };
    },
    post: gravacaoRecusada('POST'),
    patch: gravacaoRecusada('PATCH'),
    put: gravacaoRecusada('PUT'),
    delete: gravacaoRecusada('DELETE'),
  };
  return { api, chamadas, rotas };
});

vi.mock('@/api/client', () => ({ api: falso.api }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';
const CAMINHO_PENDENTES = '/api/locacoes';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const TAMANHO_PAGINA = 10;

function rota(caminho: string, resposta: (parametros: unknown) => unknown): void {
  falso.rotas.set(caminho, resposta);
}

function chamadasGet(caminho: string) {
  return falso.chamadas.filter((chamada) => chamada.metodo === 'GET' && chamada.caminho === caminho);
}

function ultimaChamadaGet(caminho: string) {
  return chamadasGet(caminho).at(-1);
}

/** Retirada de reserva (origem RESERVA), da locadora 2 (Norte Rent). Leva à tela 16. */
const RESERVA_NORTE: ItemPainelOperacional = {
  origem: 'RESERVA', idReserva: 31, idLocacao: null, codigoReserva: 'AV-00031', dataHora: '30/11/2026 00:00',
  status: 'CONFIRMADA', idCliente: 5, nomeCliente: 'Ana Souza', idVeiculo: 2, placa: 'ABC1D23', marca: 'Jeep', modelo: 'Renegade',
  cpfMascarado: null, categoriaVeiculo: 'Grupo B', vistoriaPendente: null, idLocadora: 2, nomeLocadora: 'Norte Rent',
};
/** Locação já aberta, da locadora 3 (Sul Car). Leva à vistoria (tela 19). */
const LOCACAO_SUL: ItemPainelOperacional = {
  ...RESERVA_NORTE, origem: 'LOCACAO', idReserva: null, idLocacao: 37, codigoReserva: 'AV-00037', status: 'EM_ANDAMENTO',
  nomeCliente: 'Bruno Lima', placa: 'DEF2G34', marca: 'Fiat', modelo: 'Toro', idLocadora: 3, nomeLocadora: 'Sul Car',
};

const PAINEL: RespostaPainelOperacionalHoje = {
  data: '2026-11-30', dataStr: '30/11/2026', retiradas: [RESERVA_NORTE, LOCACAO_SUL], devolucoes: [],
  taxaOcupacaoPercentual: 0, veiculosLocados: 0, totalVeiculos: 0, devolucoesConcluidasHoje: 0, vistoriasPendentes: 0,
};

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 2, nomeFantasia: 'Norte Rent', cidade: 'Curitiba', uf: 'PR', desativada: false },
    { idLocadora: 3, nomeFantasia: 'Sul Car', cidade: 'Porto Alegre', uf: 'RS', desativada: false },
    { idLocadora: 4, nomeFantasia: 'Velha Rent', cidade: 'Recife', uf: 'PE', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

/** Devolução de locação (origem da lista de devoluções) da locadora 3, em andamento. Leva à tela 06. */
const PENDENTE_SUL: DevolucaoPendente = {
  idLocacao: 12, codigoReserva: 'AV-00012', nomeCliente: 'Carla Dias', placa: 'KCK1A90', marca: 'Hyundai', modelo: 'HB20',
  status: 'EM_ANDAMENTO', atrasada: false, devolucaoPrevistaEfetiva: '2026-11-30T18:00:00', devolucaoPrevistaEfetivaStr: '30/11/2026 18:00',
  idLocadora: 3, nomeLocadora: 'Sul Car',
};

/** Página de devoluções com `total` itens; cada página traz uma linha com o nome da página, para o teste conferir qual veio. */
function pagina(p: number, total: number, idLocadora?: number | null): unknown {
  return {
    itens: [{ ...PENDENTE_SUL, idLocacao: 100 + p, nomeCliente: `Cliente pagina ${p}`, idLocadora: idLocadora ?? 3 }],
    total,
    pagina: p,
    tamanhoPagina: TAMANHO_PAGINA,
  };
}

function renderizarTela(cargo: CargoFuncionario, equipe: boolean, cliente: QueryClient) {
  const usuario: UsuarioSessao = {
    nome: 'Equipe', perfil: 'funcionario', cargo, empresaOperadora: equipe, equipeSuporteAutovia: equipe,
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
    <QueryClientProvider client={cliente}>
      <AutenticacaoContexto.Provider value={autenticacao}>
        <MemoryRouter initialEntries={[CAMINHOS.retiradas]}>
          <EntradaRetiradaPagina />
        </MemoryRouter>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
}

/** Cabeçalhos da tabela de índice dado (0 = retiradas de hoje; 1 = devoluções pendentes). */
function cabecalhosDaTabela(indice: number): string[] {
  const tabela = screen.getAllByRole('table')[indice];
  return within(tabela).getAllByRole('columnheader').map((cabecalho) => cabecalho.textContent ?? '');
}

/** Elemento que o `aria-describedby` do link aponta. */
function descricaoDoLink(link: HTMLElement): string {
  const id = link.getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent ?? '';
}

function filtroLocadora(): HTMLSelectElement {
  return screen.getByRole('combobox', { name: 'Locadora' }) as HTMLSelectElement;
}

function cartaoDoCodigo() {
  return screen.queryByRole('textbox', { name: /Código da reserva/ });
}

beforeEach(() => {
  falso.chamadas.length = 0;
  falso.rotas.clear();
});

afterEach(() => {
  falso.chamadas.length = 0;
});

describe('EntradaRetiradaPagina (tela de entrada da retirada): visão da equipe da plataforma', () => {
  it('fora da equipe: código da reserva, sem filtro, sem chamada às opções, e as chamadas e chaves de sempre', async () => {
    rota(CAMINHO_HOJE, () => PAINEL);
    rota(CAMINHO_PENDENTES, () => pagina(1, 1));
    rota(CAMINHO_OPCOES, () => OPCOES);
    const cliente = criarClienteTeste();
    renderizarTela('ATENDENTE', false, cliente);
    await screen.findByText('Ana Souza');
    await screen.findByText('Cliente pagina 1');

    expect(cartaoDoCodigo()).not.toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Locadora' })).toBeNull();
    expect(chamadasGet(CAMINHO_OPCOES)).toHaveLength(0);
    expect(ultimaChamadaGet(CAMINHO_HOJE)?.parametros).toBeUndefined();
    expect(ultimaChamadaGet(CAMINHO_PENDENTES)?.parametros).toEqual({ status: 'EM_ANDAMENTO', pagina: 1, tamanhoPagina: TAMANHO_PAGINA });
    expect(screen.queryByRole('link', { name: SINISTROS_VER_DETALHE })).toBeNull();
    expect(screen.queryByText(MENSAGEM_CONSULTA_ROTULO_LOCADORA)).toBeNull();

    const chaves = cliente.getQueryCache().getAll().map((consulta) => consulta.queryKey);
    expect(chaves).toContainEqual(['painel-operacional', 'hoje']);
    expect(chaves).toContainEqual(['devolucoes-pendentes', { status: 'EM_ANDAMENTO', pagina: 1, tamanhoPagina: TAMANHO_PAGINA }]);
  });

  it('fora da equipe: os botões de ação de sempre (iniciar retirada, vistoria e registrar devolução)', async () => {
    rota(CAMINHO_HOJE, () => PAINEL);
    rota(CAMINHO_PENDENTES, () => pagina(1, 1));
    renderizarTela('ATENDENTE', false, criarClienteTeste());
    await screen.findByText('Ana Souza');
    await screen.findByText('Cliente pagina 1');

    expect(screen.getByRole('link', { name: `${MENSAGENS_RETIRADA.entradaAcaoReserva} AV-00031` })).toBeTruthy();
    expect(screen.getByRole('link', { name: `${MENSAGENS_RETIRADA.continuarVistoria} AV-00037` })).toBeTruthy();
    // A página de devoluções do teste traz a locação 101 (pagina() numera as linhas pela página).
    expect(screen.getByRole('link', { name: `${MENSAGENS_DEVOLUCAO.pendentes.botao} ${MENSAGENS_RETIRADA.locacaoNumero(101)}` })).toBeTruthy();
    expect(screen.queryByRole('link', { name: SINISTROS_VER_DETALHE })).toBeNull();
  });

  it('equipe: o filtro "Locadora" ocupa o lugar do código, em "Todas", com a desativada marcada', async () => {
    rota(CAMINHO_HOJE, () => PAINEL);
    rota(CAMINHO_PENDENTES, () => pagina(1, 1, null));
    rota(CAMINHO_OPCOES, () => OPCOES);
    const cliente = criarClienteTeste();
    renderizarTela('ATENDENTE', true, cliente);
    await screen.findByText('Ana Souza');

    expect(cartaoDoCodigo()).toBeNull();
    const filtro = filtroLocadora();
    expect(filtro.value).toBe('');
    expect(within(filtro).getByRole('option', { name: 'Todas as locadoras' })).toBeTruthy();
    expect(await screen.findByRole('option', { name: 'Velha Rent (desativada)' })).toBeTruthy();

    // Painel sem id (Todas); devoluções sem o campo no servidor, com marcador "Todas" (null) só na chave do cache.
    expect(ultimaChamadaGet(CAMINHO_HOJE)?.parametros).toBeUndefined();
    expect(ultimaChamadaGet(CAMINHO_PENDENTES)?.parametros).toEqual({ status: 'EM_ANDAMENTO', pagina: 1, tamanhoPagina: TAMANHO_PAGINA });
    const chaves = cliente.getQueryCache().getAll().map((consulta) => consulta.queryKey);
    expect(chaves).toContainEqual(['devolucoes-pendentes', { status: 'EM_ANDAMENTO', pagina: 1, tamanhoPagina: TAMANHO_PAGINA, idLocadora: null }]);
  });

  it('equipe: a coluna Locadora entra logo depois de Reserva (retiradas) e a devolução mostra a locadora depois da Locação', async () => {
    rota(CAMINHO_HOJE, () => PAINEL);
    rota(CAMINHO_PENDENTES, () => pagina(1, 1));
    rota(CAMINHO_OPCOES, () => OPCOES);
    renderizarTela('ATENDENTE', true, criarClienteTeste());
    await screen.findByText('Ana Souza');
    await screen.findByText('Cliente pagina 1');

    // Retiradas continuam em tabela: a coluna Locadora vem logo depois de Reserva.
    const cabecalhosRetiradas = cabecalhosDaTabela(0);
    expect(cabecalhosRetiradas[0]).toBe(MENSAGENS_RETIRADA.entradaColunaReserva);
    expect(cabecalhosRetiradas[1]).toBe(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
    expect(within(screen.getByText('Ana Souza').closest('tr') as HTMLElement).getByText('Norte Rent')).toBeTruthy();

    // Devoluções são uma lista (região com o título, itens). Cada item traz a locação antes da locadora.
    const devolucoes = screen.getByRole('region', { name: MENSAGENS_DEVOLUCAO.pendentes.titulo });
    const item = within(devolucoes).getByText('Cliente pagina 1').closest('li') as HTMLElement;
    // A paginação também usa itens de lista: a conta é só dos itens da lista de devoluções (a ul do item).
    expect(item.parentElement?.tagName).toBe('UL');
    expect(item.parentElement?.children).toHaveLength(1);
    const texto = item.textContent ?? '';
    expect(texto).toContain('Cliente pagina 1');
    expect(texto).toContain(MENSAGENS_RETIRADA.locacaoNumero(101));
    expect(texto).toContain('Sul Car');
    expect(texto.indexOf(MENSAGENS_RETIRADA.locacaoNumero(101))).toBeLessThan(texto.indexOf('Sul Car'));
  });

  it('equipe: "Ver detalhe" da retirada vai para a 16 (reserva) e para a 19 (locação), com aria-describedby para a célula', async () => {
    rota(CAMINHO_HOJE, () => PAINEL);
    rota(CAMINHO_PENDENTES, () => pagina(1, 0));
    renderizarTela('ATENDENTE', true, criarClienteTeste());
    await screen.findByText('Ana Souza');

    const linhaReserva = screen.getByText('Ana Souza').closest('tr') as HTMLElement;
    const linkReserva = within(linhaReserva).getByRole('link', { name: SINISTROS_VER_DETALHE });
    expect(linkReserva.getAttribute('href')).toBe('/back-office/locacoes/retirada/31');
    expect(descricaoDoLink(linkReserva)).toContain('AV-00031');

    const linhaLocacao = screen.getByText('Bruno Lima').closest('tr') as HTMLElement;
    const linkLocacao = within(linhaLocacao).getByRole('link', { name: SINISTROS_VER_DETALHE });
    expect(linkLocacao.getAttribute('href')).toBe('/back-office/locacoes/37/vistoria');
    expect(descricaoDoLink(linkLocacao)).toContain('AV-00037');

    expect(screen.queryByRole('link', { name: /Iniciar retirada|Continuar para vistoria/ })).toBeNull();
  });

  it('equipe: "Ver detalhe" da devolução vai para a 06, com aria-describedby para a célula Locação, sem "Registrar devolução"', async () => {
    rota(CAMINHO_HOJE, () => ({ ...PAINEL, retiradas: [] }));
    rota(CAMINHO_PENDENTES, () => pagina(1, 1));
    renderizarTela('ATENDENTE', true, criarClienteTeste());
    await screen.findByText('Cliente pagina 1');

    const item = screen.getByText('Cliente pagina 1').closest('li') as HTMLElement;
    const link = within(item).getByRole('link', { name: SINISTROS_VER_DETALHE });
    expect(link.getAttribute('href')).toBe('/back-office/locacoes/101/devolucao');
    expect(descricaoDoLink(link)).toContain(MENSAGENS_RETIRADA.locacaoNumero(101));
    expect(screen.queryByRole('link', { name: new RegExp(MENSAGENS_DEVOLUCAO.pendentes.botao) })).toBeNull();
    expect(screen.queryByRole('button', { name: new RegExp(MENSAGENS_DEVOLUCAO.pendentes.botao) })).toBeNull();
  });

  it('equipe: trocar a locadora manda idLocadora nas duas listas e volta a lista de devoluções à página 1', async () => {
    rota(CAMINHO_HOJE, (parametros) => {
      const idLocadora = (parametros as { idLocadora?: number } | undefined)?.idLocadora;
      return idLocadora === 2 ? { ...PAINEL, retiradas: [RESERVA_NORTE] } : PAINEL;
    });
    rota(CAMINHO_PENDENTES, (parametros) => {
      const { pagina: p = 1, idLocadora } = parametros as { pagina?: number; idLocadora?: number };
      return pagina(p, idLocadora === 2 ? 3 : 25, idLocadora);
    });
    rota(CAMINHO_OPCOES, () => OPCOES);
    renderizarTela('ATENDENTE', true, criarClienteTeste());
    await screen.findByText('Cliente pagina 1');
    await screen.findByRole('option', { name: 'Norte Rent' });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    await waitFor(() => expect(ultimaChamadaGet(CAMINHO_PENDENTES)?.parametros).toEqual({ status: 'EM_ANDAMENTO', pagina: 2, tamanhoPagina: TAMANHO_PAGINA }));
    await screen.findByText('Cliente pagina 2');

    await user.selectOptions(filtroLocadora(), '2');

    await waitFor(() => expect(ultimaChamadaGet(CAMINHO_HOJE)?.parametros).toEqual({ idLocadora: 2 }));
    await waitFor(() => expect(ultimaChamadaGet(CAMINHO_PENDENTES)?.parametros).toEqual({
      status: 'EM_ANDAMENTO', pagina: 1, tamanhoPagina: TAMANHO_PAGINA, idLocadora: 2,
    }));
    await screen.findByText('Cliente pagina 1');
    expect(screen.queryByText('Cliente pagina 2')).toBeNull();
    await waitFor(() => expect(screen.queryByText('Bruno Lima')).toBeNull());
    expect(filtroLocadora().value).toBe('2');
  });

  it('equipe: erro nas opções não derruba as listas, que seguem em "Todas"', async () => {
    rota(CAMINHO_HOJE, () => PAINEL);
    rota(CAMINHO_PENDENTES, () => pagina(1, 1));
    rota(CAMINHO_OPCOES, () => {
      throw new Error('Falha de teste');
    });
    renderizarTela('ATENDENTE', true, criarClienteTeste());

    expect(await screen.findByText('Ana Souza')).toBeTruthy();
    expect(await screen.findByText('Cliente pagina 1')).toBeTruthy();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(ultimaChamadaGet(CAMINHO_HOJE)?.parametros).toBeUndefined();
    expect(ultimaChamadaGet(CAMINHO_PENDENTES)?.parametros).toEqual({ status: 'EM_ANDAMENTO', pagina: 1, tamanhoPagina: TAMANHO_PAGINA });
    expect(filtroLocadora().value).toBe('');
  });

  it('equipe: lista de retiradas cortada em 200 mostra o aviso de corte', async () => {
    rota(CAMINHO_HOJE, () => ({ ...PAINEL, listasCortadas: true }));
    rota(CAMINHO_PENDENTES, () => pagina(1, 0));
    rota(CAMINHO_OPCOES, () => OPCOES);
    renderizarTela('ATENDENTE', true, criarClienteTeste());
    expect(await screen.findByText(MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA)).toBeTruthy();
  });

  it.each<CargoFuncionario>(['ATENDENTE', 'ADMINISTRADOR', 'GESTOR_FROTA'])(
    'equipe (cargo %s): abrir a página não faz nenhuma gravação; só GET',
    async (cargo) => {
      rota(CAMINHO_HOJE, () => PAINEL);
      rota(CAMINHO_PENDENTES, () => pagina(1, 1));
      rota(CAMINHO_OPCOES, () => OPCOES);
      const { unmount } = renderizarTela(cargo, true, criarClienteTeste());
      await screen.findByText('Ana Souza');
      await screen.findByText('Cliente pagina 1');
      await screen.findByRole('option', { name: 'Norte Rent' });

      expect(falso.chamadas.filter((chamada) => chamada.metodo !== 'GET')).toEqual([]);
      unmount();
    },
  );
});
