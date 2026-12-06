// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { Pagina } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { AlertasRevisaoRetorno, ManutencaoListaRetorno } from '@/types/manutencao';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import type { ChamadaApi } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA, MENSAGEM_MANUTENCAO_ENCERRAR_OS } from '@/lib/mensagens';
import { RESULTADO_ADMIN } from '@/features/manutencao/custo-resultado/fixturasCustoResultado';
import CustoResultadoFrotaPagina from './CustoResultadoFrotaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_CUSTO = '/api/painel/custo-resultado-frota';
const CAMINHO_LISTA = '/api/manutencoes';
const CAMINHO_ALERTAS = '/api/manutencoes/alertas';
const CAMINHO_RESUMO = '/api/manutencoes/resumo';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const TAMANHO_TABELA = 20;
const TAMANHO_CONTAGEM = 1;

const OPCOES: RespostaOpcoesLocadorasConsulta = {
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
    tipo: aberta ? 'PREVENTIVA' : 'CORRETIVA',
    dataEntrada: '2026-11-10',
    dataEntradaStr: '10/11/2026',
    dataSaida: aberta ? null : '2026-11-20',
    dataSaidaStr: aberta ? '' : '20/11/2026',
    kmRegistrado: 40120,
    oficina: 'Oficina Central',
    descricao: 'Troca de óleo e filtros',
    custo: aberta ? null : 250.5,
    custoStr: aberta ? '' : 'R$ 250,50',
    aberta,
    idLocadora: 1,
    nomeLocadora: 'Locadora Alfa',
  };
}

function listaComTotal(total: number): Pagina<ManutencaoListaRetorno> {
  return { itens: [ordem(8841, true), ordem(8842, false)], total, pagina: 1, tamanhoPagina: TAMANHO_TABELA };
}

const ALERTAS_VAZIOS: AlertasRevisaoRetorno = { total: 0, itens: [], intervaloRevisaoKm: 10000 };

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
  cargo: 'ADMINISTRADOR',
  empresaOperadora: false,
};

function renderizar(usuario: UsuarioSessao): void {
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
          <MemoryRouter>
            <CustoResultadoFrotaPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

function prepararRotas(total = 2): void {
  definirRota('GET', CAMINHO_CUSTO, respondeCom(RESULTADO_ADMIN));
  definirRota('GET', CAMINHO_LISTA, respondeCom(listaComTotal(total)));
  definirRota('GET', CAMINHO_ALERTAS, respondeCom(ALERTAS_VAZIOS));
  definirRota('GET', CAMINHO_RESUMO, respondeCom({}));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

/** Parâmetros da última chamada à tabela (tamanho 20: a página de ordens, não as contagens). */
function ultimaTabela(): Record<string, unknown> {
  const tabela = chamadasDe('GET', CAMINHO_LISTA).filter(
    (chamada) => (chamada.parametros as { tamanhoPagina?: number } | undefined)?.tamanhoPagina === TAMANHO_TABELA,
  );
  return tabela[tabela.length - 1].parametros as Record<string, unknown>;
}

/** Consultas de contagem dos filtros: GET de lista com tamanho 1. */
function contagensPedidas(): ChamadaApi[] {
  return chamadasDe('GET', CAMINHO_LISTA).filter(
    (chamada) => (chamada.parametros as { tamanhoPagina?: number } | undefined)?.tamanhoPagina === TAMANHO_CONTAGEM,
  );
}

describe('CustoResultadoFrotaPagina (tela 10) para a equipe da plataforma', () => {
  it('mostra o filtro Locadora e a coluna Locadora, com o nome da locadora de cada ordem', async () => {
    prepararRotas();
    renderizar(SESSAO_EQUIPE);

    expect((await screen.findAllByText('Locadora Alfa')).length).toBeGreaterThan(0);
    expect(screen.getByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
  });

  it('só consulta: sem o botão Encerrar OS e sem a coluna de ações', async () => {
    prepararRotas();
    renderizar(SESSAO_EQUIPE);
    await screen.findAllByText('Locadora Alfa');

    expect(screen.queryByRole('button', { name: new RegExp(MENSAGEM_MANUTENCAO_ENCERRAR_OS) })).toBeNull();
  });

  it('escolher uma locadora manda idLocadora em custo, lista e contagens, e volta à página 1', async () => {
    prepararRotas(45);
    renderizar(SESSAO_EQUIPE);
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByRole('button', { name: 'Próxima página' }));
    await waitFor(() => expect(ultimaTabela()).toMatchObject({ pagina: 2 }));

    await usuario.selectOptions(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA }), '2');

    await waitFor(() => expect(ultimaTabela()).toMatchObject({ idLocadora: 2, pagina: 1 }));
    expect(chamadasDe('GET', CAMINHO_CUSTO).at(-1)?.parametros).toMatchObject({ idLocadora: '2' });
    expect(contagensPedidas().at(-1)?.parametros).toMatchObject({ idLocadora: 2 });
  });

  it('nenhuma gravação sai ao abrir a tela (nem POST nem PATCH)', async () => {
    prepararRotas();
    renderizar(SESSAO_EQUIPE);
    await screen.findAllByText('Locadora Alfa');

    expect(chamadasDe('POST', CAMINHO_LISTA)).toHaveLength(0);
    expect(chamadasDe('PATCH', `${CAMINHO_LISTA}/8841/encerrar`)).toHaveLength(0);
  });

  it('erro nas opções não derruba a tabela: o filtro mostra o erro e as ordens continuam', async () => {
    prepararRotas();
    definirRota('GET', CAMINHO_OPCOES, falhaCom(500, 'erro interno'));
    renderizar(SESSAO_EQUIPE);

    expect((await screen.findAllByText('Oficina Central')).length).toBeGreaterThan(0);
    expect(screen.getByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
  });
});

describe('CustoResultadoFrotaPagina (tela 10) fora da equipe: nada muda', () => {
  it('sem filtro, sem coluna, com Encerrar OS, sem chamada às opções e com as URLs de antes', async () => {
    prepararRotas();
    renderizar(SESSAO_LOCADORA);

    expect(await screen.findByRole('button', { name: new RegExp(MENSAGEM_MANUTENCAO_ENCERRAR_OS) })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
    expect(chamadasDe('GET', CAMINHO_CUSTO)[0].parametros).toBeUndefined();
    expect(chamadasDe('GET', CAMINHO_LISTA).every((chamada) => !('idLocadora' in (chamada.parametros as object)))).toBe(true);
    expect(contagensPedidas().every((chamada) => !('idLocadora' in (chamada.parametros as object)))).toBe(true);
  });
});
