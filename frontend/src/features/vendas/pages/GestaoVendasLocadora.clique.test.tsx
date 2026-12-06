// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, falhaCom, limparApiDeMentira, respondeCom } from '@/test/apiDeMentira';
import type { CargoFuncionario } from '@/types/enums';
import type { Pagina } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { Negociacao, ResumoNegociacoes } from '@/types/gestaoVendas';
import { GESTAO_VENDAS_FILTRO_ETAPA } from '@/lib/mensagensGestaoVendas';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import GestaoVendasPagina from './GestaoVendasPagina';

// A rede é a API de mentira; os hooks, o filtro e a URL são os de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

// A sessão de teste: se a pessoa é da equipe da plataforma (ehEquipeSuporte = somenteConsulta).
const sessao = vi.hoisted(() => ({ equipe: false, cargo: 'ADMINISTRADOR' as CargoFuncionario }));
vi.mock('@/routes/autenticacao/usePermissoes', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/routes/autenticacao/usePermissoes')>();
  return {
    ...original,
    usePermissoes: () => ({
      ...original.calcularPermissoes(null),
      cargo: sessao.cargo,
      ehEquipeSuporte: sessao.equipe,
      somenteConsulta: sessao.equipe,
    }),
  };
});

const CAMINHO_NEGOCIACOES = '/api/vendas/negociacoes';
const CAMINHO_RESUMO = '/api/vendas/negociacoes/resumo';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

const RESUMO: ResumoNegociacoes = {
  propostasEmAberto: 2,
  valorPropostasEmAberto: 196000,
  valorPropostasEmAbertoStr: 'R$ 196.000,00',
  emTransferencia: 0,
  vendasNoMes: 0,
  veiculosAVenda: 4,
};

function negociacao(id: number, sobrescritas: Partial<Negociacao> = {}): Negociacao {
  return {
    idPropostaCompra: id,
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
    idLocadora: 1,
    nomeLocadora: 'Rota Sul',
    ...sobrescritas,
  };
}

function pagina(itens: readonly Negociacao[]): Pagina<Negociacao> {
  return { itens: [...itens], total: itens.length, pagina: 1, tamanhoPagina: 20 };
}

function renderizar(rota: string): void {
  const autenticacao: AutenticacaoContextoValor = {
    usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo: sessao.cargo, empresaNomeFantasia: 'AutoVia' },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
  render(
    <AutenticacaoContexto.Provider value={autenticacao}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[rota]}>
          <AvisoProvider>
            <GestaoVendasPagina />
          </AvisoProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </AutenticacaoContexto.Provider>,
  );
}

beforeEach(() => {
  sessao.equipe = false;
  sessao.cargo = 'ADMINISTRADOR';
  definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([negociacao(1), negociacao(2, { idLocadora: 2, nomeLocadora: 'Velha Frota' })])));
  definirRota('GET', CAMINHO_RESUMO, respondeCom(RESUMO));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
});

afterEach(() => {
  cleanup();
  limparApiDeMentira();
});

describe('Vendas: a equipe da plataforma em clique', () => {
  it('a equipe troca a locadora: a lista pede com idLocadora, volta à página 1 e mantém a etapa', async () => {
    sessao.equipe = true;
    renderizar(`/back-office/vendas?etapa=PROPOSTA_ENVIADA&pagina=2`);
    const user = userEvent.setup();

    const filtro = await screen.findByLabelText('Locadora');
    await screen.findByRole('option', { name: /Velha Frota/ });
    await user.selectOptions(filtro, '2');

    await waitFor(() => {
      const chamadas = chamadasDe('GET', CAMINHO_NEGOCIACOES);
      expect(chamadas[chamadas.length - 1].parametros).toEqual({ pagina: 1, tamanhoPagina: 20, etapa: 'PROPOSTA_ENVIADA', idLocadora: 2 });
    });
    expect((screen.getByLabelText(GESTAO_VENDAS_FILTRO_ETAPA) as HTMLSelectElement).value).toBe('PROPOSTA_ENVIADA');
  });

  it('a equipe ao abrir a tela não faz gravação, e cada linha tem o "Ver detalhe" descrito pela célula do veículo', async () => {
    sessao.equipe = true;
    renderizar('/back-office/vendas');

    const tabela = await screen.findByRole('table');
    const verDetalhe = await within(tabela).findAllByRole('button', { name: new RegExp(SINISTROS_VER_DETALHE) });
    expect(verDetalhe).toHaveLength(2);
    const descrito = verDetalhe[0].getAttribute('aria-describedby');
    expect(descrito).toBeTruthy();
    expect(document.getElementById(descrito ?? '')).not.toBeNull();
    expect(chamadasDe('POST', '/api/vendas')).toHaveLength(0);
    expect(chamadasDe('PATCH', '/api/vendas/1/documentacao')).toHaveLength(0);
  });

  it('com erro nas opções, o aviso aparece embaixo do select, a lista segue em "Todas" e a tabela aparece', async () => {
    sessao.equipe = true;
    definirRota('GET', CAMINHO_OPCOES, falhaCom(500, 'Falha de teste'));
    renderizar('/back-office/vendas');

    await waitFor(() => expect(screen.getByText('Falha de teste')).toBeTruthy());
    expect(within(await screen.findByRole('table')).getAllByText('João Pereira').length).toBeGreaterThan(0);
    const chamadas = chamadasDe('GET', CAMINHO_NEGOCIACOES);
    expect(chamadas[chamadas.length - 1].parametros).toEqual({ pagina: 1, tamanhoPagina: 20 });
  });

  it('a equipe não tem o botão de efetivar: nada de gravação na tabela', async () => {
    sessao.equipe = true;
    renderizar('/back-office/vendas');

    const tabela = await screen.findByRole('table');
    expect(within(tabela).queryByRole('button', { name: /Efetivar venda/ })).toBeNull();
  });
});

describe('Vendas: quem não é da equipe não chama as opções de locadora', () => {
  it('sem filtro, e a lista pede sem idLocadora; /opcoes nunca é chamada', async () => {
    renderizar('/back-office/vendas');
    await screen.findByRole('table');

    expect(screen.queryByLabelText('Locadora')).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
    const chamadas = chamadasDe('GET', CAMINHO_NEGOCIACOES);
    expect(chamadas[chamadas.length - 1].parametros).toEqual({ pagina: 1, tamanhoPagina: 20 });
  });
});
