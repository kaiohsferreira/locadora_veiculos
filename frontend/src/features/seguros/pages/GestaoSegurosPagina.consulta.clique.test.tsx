// @vitest-environment jsdom
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { chamadasDe, definirRota, falhaCom, respondeCom, type ChamadaApi, type RespostaRota } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { Apolice, RespostaApolices } from '@/types/seguros';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import GestaoSegurosPagina from './GestaoSegurosPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_SEGUROS = '/api/seguros';
const CAMINHO_SINISTROS = '/api/sinistros';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const PLACA = 'BRA2E19';

function apolice(parcial: Partial<Apolice> = {}): Apolice {
  return {
    idSeguro: 3,
    idVeiculo: 7,
    placaVeiculo: PLACA,
    seguradora: 'Porto Seguro',
    numeroApolice: 'AP-1001',
    dataInicio: '2026-01-01',
    dataInicioStr: '01/01/2026',
    dataFim: '2027-01-01',
    dataFimStr: '01/01/2027',
    valorPremio: 1200,
    valorPremioStr: 'R$ 1.200,00',
    cobertura: 'Compreensiva',
    diasParaVencer: 200,
    venceEm60Dias: false,
    ...parcial,
  };
}

function pagina(itens: Apolice[]): RespostaApolices {
  return { itens, total: itens.length, pagina: 1, tamanhoPagina: 20 };
}

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 2, nomeFantasia: 'Rota Sul Locadora', cidade: 'Curitiba', uf: 'PR', desativada: false },
    { idLocadora: 5, nomeFantasia: 'Litoral Locadora', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

const SINISTROS_VAZIOS = { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 };

/** Caminho atual da navegação (com a busca), para ver o endereço depois da troca de locadora. */
let caminhoAtual = '';
function Sonda() {
  const localizacao = useLocation();
  useEffect(() => {
    caminhoAtual = `${localizacao.pathname}${localizacao.search}`;
  }, [localizacao]);
  return null;
}

function renderizar(rota: string, opcoes: { equipe: boolean; cargo: CargoFuncionario }) {
  const usuario: UsuarioSessao = { nome: 'Teste', perfil: 'funcionario', cargo: opcoes.cargo, equipeSuporteAutovia: opcoes.equipe };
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
          <MemoryRouter initialEntries={[rota]}>
            <Sonda />
            <GestaoSegurosPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

/** Respostas padrão das três rotas que a tela consulta. */
function definirRotasPadrao(apolices: Apolice[], opcoes: RespostaRota | null = respondeCom(OPCOES)): void {
  definirRota('GET', CAMINHO_SEGUROS, respondeCom(pagina(apolices)));
  definirRota('GET', CAMINHO_SINISTROS, respondeCom(SINISTROS_VAZIOS));
  if (opcoes !== null) definirRota('GET', CAMINHO_OPCOES, opcoes);
}

/** Parâmetros de cada chamada, como objeto, para as asserções de query. */
function parametrosDe(chamadas: ChamadaApi[]): Record<string, unknown>[] {
  return chamadas.map((chamada) => (chamada.parametros ?? {}) as Record<string, unknown>);
}

describe('GestaoSegurosPagina para quem não é da equipe da plataforma', () => {
  it('sem filtro, sem coluna e sem chamada às opções; a consulta e os botões de hoje ficam como estavam', async () => {
    definirRotasPadrao([apolice()]);
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    expect((await screen.findAllByText(PLACA)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(screen.queryAllByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toHaveLength(0);
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
    for (const parametros of parametrosDe(chamadasDe('GET', CAMINHO_SEGUROS))) {
      expect(Object.keys(parametros)).not.toContain('idLocadora');
    }
    expect(parametrosDe(chamadasDe('GET', CAMINHO_SEGUROS))).toContainEqual({ pagina: 1, tamanhoPagina: 20 });
    expect(screen.queryAllByRole('button', { name: /Cadastrar apólice/ }).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('button', { name: /^Editar / }).length).toBeGreaterThan(0);
  });
});

describe('GestaoSegurosPagina na equipe da plataforma (só consulta)', () => {
  it('filtro e coluna Locadora aparecem; os botões de gravação somem e a lista segue', async () => {
    definirRotasPadrao([apolice({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })]);
    renderizar('/back-office/seguros', { equipe: true, cargo: 'ADMINISTRADOR' });

    const filtro = await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });
    expect((filtro as HTMLSelectElement).value).toBe('');
    expect(screen.getAllByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA }).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(PLACA)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rota Sul Locadora').length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('button', { name: /Cadastrar apólice/ })).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: /^Editar / })).toHaveLength(0);
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(1);
  });

  it('trocar a locadora manda idLocadora às duas listas, leva a página 1 e entra no endereço', async () => {
    definirRotasPadrao([apolice({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })]);
    renderizar('/back-office/seguros?pagina=3', { equipe: true, cargo: 'ADMINISTRADOR' });
    const usuario = userEvent.setup();
    const filtro = await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });
    await screen.findByRole('option', { name: /Litoral Locadora/ });

    await usuario.selectOptions(filtro, '5');

    await waitFor(() => expect(caminhoAtual).toContain('locadora=5'));
    expect(caminhoAtual).not.toContain('pagina=');
    await waitFor(() => {
      const ultima = parametrosDe(chamadasDe('GET', CAMINHO_SEGUROS)).at(-1);
      expect(ultima).toMatchObject({ idLocadora: 5, pagina: 1 });
    });
    await waitFor(() => {
      const ultima = parametrosDe(chamadasDe('GET', CAMINHO_SINISTROS)).at(-1);
      expect(ultima).toMatchObject({ idLocadora: 5, pagina: 1 });
    });
  });

  it('erro nas opções não derruba a lista: a tela segue em "Todas"', async () => {
    definirRotasPadrao([apolice({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })], falhaCom(500, 'Erro interno'));
    renderizar('/back-office/seguros', { equipe: true, cargo: 'ADMINISTRADOR' });

    expect((await screen.findAllByText(PLACA)).length).toBeGreaterThan(0);
    expect(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
    const ultima = parametrosDe(chamadasDe('GET', CAMINHO_SEGUROS)).at(-1);
    expect(Object.keys(ultima ?? {})).not.toContain('idLocadora');
  });
});

/** Resposta da consulta de sinistros com o total dado (a lista e a contagem leem a mesma rota). */
function sinistrosComTotal(total: number): RespostaRota {
  return respondeCom({ itens: [], total, pagina: 1, tamanhoPagina: 1 });
}

describe('GestaoSegurosPagina: sinistros em aberto na frase do resumo', () => {
  it('a contagem sai com status=ABERTO e tamanhoPagina=1, e a frase mostra o número (plural)', async () => {
    definirRotasPadrao([apolice()]);
    definirRota('GET', CAMINHO_SINISTROS, sinistrosComTotal(2));
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    expect(await screen.findByText('2 sinistros')).toBeTruthy();
    expect(screen.getByText(/seguem em aberto\./)).toBeTruthy();
    expect(parametrosDe(chamadasDe('GET', CAMINHO_SINISTROS))).toContainEqual(
      expect.objectContaining({ status: 'ABERTO', tamanhoPagina: 1 }),
    );
  });

  it('um sinistro: singular, "segue em aberto."', async () => {
    definirRotasPadrao([apolice()]);
    definirRota('GET', CAMINHO_SINISTROS, sinistrosComTotal(1));
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    expect(await screen.findByText('1 sinistro')).toBeTruthy();
    expect(screen.getByText(/segue em aberto\./)).toBeTruthy();
  });

  it('zero sinistros em aberto: a frase não aparece e o resumo das apólices segue', async () => {
    definirRotasPadrao([apolice()]);
    definirRota('GET', CAMINHO_SINISTROS, sinistrosComTotal(0));
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    expect((await screen.findAllByText(PLACA)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/em aberto/)).toBeNull();
    expect(screen.getByText(/cadastrada/)).toBeTruthy();
  });

  it('erro na contagem: a frase não aparece, e as apólices continuam na tela', async () => {
    definirRotasPadrao([apolice()]);
    definirRota('GET', CAMINHO_SINISTROS, falhaCom(500, 'Erro interno'));
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    expect((await screen.findAllByText(PLACA)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/em aberto/)).toBeNull();
  });

  it('na equipe com locadora escolhida, a contagem leva a mesma locadora da lista', async () => {
    definirRotasPadrao([apolice({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })]);
    definirRota('GET', CAMINHO_SINISTROS, sinistrosComTotal(3));
    renderizar('/back-office/seguros?locadora=2', { equipe: true, cargo: 'ADMINISTRATIVO' });

    expect(await screen.findByText('3 sinistros')).toBeTruthy();
    expect(parametrosDe(chamadasDe('GET', CAMINHO_SINISTROS))).toContainEqual(
      expect.objectContaining({ status: 'ABERTO', tamanhoPagina: 1, idLocadora: 2 }),
    );
  });
});

describe('GestaoSegurosPagina: contagem de sinistros sem total numérico', () => {
  it('resposta da consulta sem o campo total: a frase dos sinistros não aparece, nem o número de itens', async () => {
    definirRotasPadrao([apolice()]);
    definirRota('GET', CAMINHO_SINISTROS, respondeCom({ itens: [], pagina: 1, tamanhoPagina: 1 }));
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    expect((await screen.findAllByText(PLACA)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/em aberto/)).toBeNull();
  });
});

describe('GestaoSegurosPagina: clique no resumo e no filtro de situação', () => {
  it('o botão "1 vence em até 60 dias" do resumo liga o filtro "Vencendo em breve" (aVencer=1 no endereço)', async () => {
    definirRotasPadrao([apolice({ diasParaVencer: 30, venceEm60Dias: true })]);
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    const botao = await screen.findByRole('button', { name: '1 vence em até 60 dias' });
    expect(botao.className).toContain('min-h-11');
    expect(botao.className).toContain('underline');
    await userEvent.setup().click(botao);

    await waitFor(() => expect(caminhoAtual).toContain('aVencer=1'));
    expect(screen.getByRole('button', { name: /Vencendo em breve/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('o filtro de situação alterna entre "Vencendo em breve" e "Todas" pelo endereço', async () => {
    definirRotasPadrao([apolice({ diasParaVencer: 30, venceEm60Dias: true })]);
    renderizar('/back-office/seguros', { equipe: false, cargo: 'GESTOR_FROTA' });

    const usuario = userEvent.setup();
    await usuario.click(await screen.findByRole('button', { name: /Vencendo em breve \(1\)/ }));
    await waitFor(() => expect(caminhoAtual).toContain('aVencer=1'));

    await usuario.click(screen.getByRole('button', { name: /^Todas \(1\)/ }));
    await waitFor(() => expect(caminhoAtual).not.toContain('aVencer=1'));
  });
});
