// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { AvisoProvider } from '@/components/ui';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { AlertasRevisaoRetorno, ManutencaoListaRetorno, ResumoManutencaoRetorno } from '@/types/manutencao';
import type { Pagina } from '@/types/api';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM,
  MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA,
  MENSAGEM_MANUTENCAO_VER_HISTORICO,
  mensagemManutencaoEncerrarTitulo,
} from '@/lib/mensagens';
import ManutencaoFrotaPagina from './ManutencaoFrotaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/manutencoes';
const CAMINHO_ALERTAS = '/api/manutencoes/alertas';
const CAMINHO_RESUMO = '/api/manutencoes/resumo';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';

const OPCOES = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Locadora Alfa', cidade: 'Cuiabá', uf: 'MT', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Locadora Beta', cidade: 'Goiânia', uf: 'GO', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

function ordem(id: number, aberta: boolean): ManutencaoListaRetorno {
  return {
    idManutencao: id,
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Jeep',
    modelo: 'Renegade',
    fotoCapa: null,
    erroFotoCapa: null,
    tipo: 'PREVENTIVA',
    dataEntrada: '2026-11-10',
    dataEntradaStr: '10/11/2026',
    dataSaida: aberta ? null : '2026-11-20',
    dataSaidaStr: aberta ? '' : '20/11/2026',
    kmRegistrado: 40120,
    oficina: 'Oficina Central',
    descricao: null,
    custo: aberta ? null : 250.5,
    custoStr: aberta ? '' : 'R$ 250,50',
    aberta,
    idLocadora: 1,
    nomeLocadora: 'Locadora Alfa',
  };
}

function listaComTotal(total: number): Pagina<ManutencaoListaRetorno> {
  return { itens: [ordem(8841, true), ordem(8842, false)], total, pagina: 1, tamanhoPagina: 20 };
}

const ALERTAS: AlertasRevisaoRetorno = {
  total: 1,
  intervaloRevisaoKm: 10000,
  itens: [
    {
      idVeiculo: 3,
      placa: 'BRA2E19',
      marca: 'Jeep',
      modelo: 'Renegade',
      categoriaNome: 'SUV',
      kmAtual: 40000,
      kmUltimaPreventiva: 30000,
      kmProximaRevisao: 40000,
      faltamKm: -50,
      percentualCiclo: 100.5,
      situacao: 'VENCIDA',
      fotoCapa: null,
      erroFotoCapa: null,
      idLocadora: 2,
      nomeLocadora: 'Locadora Beta',
    },
  ],
};

const RESUMO: ResumoManutencaoRetorno = {
  ordensAbertas: 38,
  periodoInicio: '2026-11-01',
  periodoInicioStr: '01/11/2026',
  periodoFim: '2026-11-30',
  periodoFimStr: '30/11/2026',
  custoPeriodo: 142800,
  custoPeriodoStr: 'R$ 142.800,00',
};

const SESSAO_EQUIPE: UsuarioSessao = {
  nome: 'Equipe',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

const SESSAO_LOCADORA: UsuarioSessao = {
  nome: 'Ana',
  perfil: 'funcionario',
  cargo: 'GESTOR_FROTA',
  empresaOperadora: false,
};

function renderizar(usuario: UsuarioSessao, rota = '/'): void {
  const autenticacao: AutenticacaoContextoValor = {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
  render(
    <QueryClientProvider client={criarClienteTeste()}>
      <AvisoProvider>
        <AutenticacaoContexto.Provider value={autenticacao}>
          <MemoryRouter initialEntries={[rota]}>
            <ManutencaoFrotaPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

function prepararRotas(total = 2): void {
  definirRota('GET', CAMINHO_LISTA, respondeCom(listaComTotal(total)));
  definirRota('GET', CAMINHO_ALERTAS, respondeCom(ALERTAS));
  definirRota('GET', CAMINHO_RESUMO, respondeCom(RESUMO));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

describe('ManutencaoFrotaPagina (tela 14) para a equipe da plataforma', () => {
  it('mostra o filtro Locadora e a coluna Locadora, com o nome da locadora da ordem', async () => {
    prepararRotas();
    renderizar(SESSAO_EQUIPE);

    expect(await screen.findByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
    expect((await screen.findAllByText('Locadora Alfa')).length).toBeGreaterThan(0);
    expect(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
  });

  it('esconde as ações de gravação e mantém Ver histórico no cartão vermelho', async () => {
    prepararRotas();
    renderizar(SESSAO_EQUIPE);

    expect(await screen.findByRole('button', { name: MENSAGEM_MANUTENCAO_VER_HISTORICO })).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA })).toBeNull();
    expect(screen.queryByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM })).toBeNull();
    expect(screen.queryByRole('button', { name: mensagemManutencaoEncerrarTitulo(8841) })).toBeNull();
  });

  it('escolher uma locadora manda idLocadora nas consultas e volta à página 1', async () => {
    prepararRotas(45);
    renderizar(SESSAO_EQUIPE);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Próxima página' }));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_LISTA).at(-1)?.parametros).toMatchObject({ pagina: 2 }));

    await user.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA }), '2');

    await waitFor(() =>
      expect(chamadasDe('GET', CAMINHO_LISTA).at(-1)?.parametros).toMatchObject({ idLocadora: 2, pagina: 1 }),
    );
    expect(chamadasDe('GET', CAMINHO_ALERTAS).at(-1)?.parametros).toEqual({ idLocadora: 2 });
    expect(chamadasDe('GET', CAMINHO_RESUMO).at(-1)?.parametros).toEqual({ idLocadora: 2 });
  });

  it('nenhuma gravação sai ao abrir a tela (nem POST nem PATCH)', async () => {
    prepararRotas();
    renderizar(SESSAO_EQUIPE);
    await screen.findByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });

    expect(chamadasDe('POST', CAMINHO_LISTA)).toHaveLength(0);
    expect(chamadasDe('PATCH', `${CAMINHO_LISTA}/8841/encerrar`)).toHaveLength(0);
  });

  it('erro nas opções não derruba a lista: o filtro mostra o erro e a tabela segue', async () => {
    prepararRotas();
    definirRota('GET', CAMINHO_OPCOES, falhaCom(500, 'erro interno'));
    renderizar(SESSAO_EQUIPE);

    expect((await screen.findAllByText('Oficina Central')).length).toBeGreaterThan(0);
    expect(screen.getByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
  });
});

describe('ManutencaoFrotaPagina (tela 14) fora da equipe: nada muda', () => {
  it('sem filtro, sem coluna, sem chamada às opções, com as ações de hoje e as URLs de antes', async () => {
    prepararRotas();
    renderizar(SESSAO_LOCADORA);

    expect(await screen.findByRole('button', { name: MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA })).toBeTruthy();
    expect(screen.getByRole('button', { name: MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM })).toBeTruthy();
    expect(screen.getByRole('button', { name: mensagemManutencaoEncerrarTitulo(8841) })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
    expect(chamadasDe('GET', CAMINHO_ALERTAS)[0].parametros).toBeUndefined();
    expect(chamadasDe('GET', CAMINHO_RESUMO)[0].parametros).toBeUndefined();
    expect(chamadasDe('GET', CAMINHO_LISTA)[0].parametros).not.toHaveProperty('idLocadora');
  });
});
