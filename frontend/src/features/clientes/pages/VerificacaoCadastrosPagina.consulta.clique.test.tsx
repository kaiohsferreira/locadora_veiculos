// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, respondeCom, type ChamadaApi } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import {
  MENSAGEM_VERIFICACAO_BOTAO_APROVAR,
  MENSAGEM_VERIFICACAO_BOTAO_RECUSAR,
  MENSAGEM_VERIFICACAO_PAINEL_TITULO,
} from '@/lib/mensagens';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { ClienteFila, ClienteVerificacao } from '@/types/verificacaoCadastros';
import VerificacaoCadastrosPagina from './VerificacaoCadastrosPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_FILA = '/api/clientes/verificacoes';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const CAMINHO_TELA = '/back-office/clientes/verificacao';
const NOME_MARIANA = 'Mariana Ribeiro de Souza';
const NOME_BRUNO = 'Bruno Lima';

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: false },
  ],
  truncado: false,
  limite: 200,
};

/** Linha da fila. Na visão da equipe o servidor manda idLocadora e nomeLocadora; fora dela, não manda. */
function linha(parcial: Pick<ClienteFila, 'idCliente' | 'nome'> & Partial<ClienteFila>): ClienteFila {
  return {
    cpf: '32849180845',
    dataCadastro: '18/11/2026 09:00',
    status: 'PENDENTE',
    dataSolicitacao: '18/11/2026 09:30',
    dataVerificacao: null,
    justificativaRecusa: null,
    ...parcial,
  };
}

function detalhe(idCliente: number, nome: string): ClienteVerificacao {
  return {
    ...linha({ idCliente, nome }),
    dataNascimento: '14/08/1992',
    email: 'mariana.souza@email.com.br',
    telefone: '11987654321',
    cnhNumero: '06284918230',
    cnhCategoria: 'B',
    cnhValidade: '22/10/2028',
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: null,
    uf: null,
    cep: null,
  };
}

function pagina(itens: ClienteFila[], total: number, pagina = 1) {
  return { itens, total, pagina, tamanhoPagina: 10 };
}

/** Monta a tela com a sessão pedida: da equipe da plataforma (operadora e AUTOVIA) ou de uma locadora comum. */
function renderizar(usuario: UsuarioSessao, rota = CAMINHO_TELA) {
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
            <VerificacaoCadastrosPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

function equipe(cargo: CargoFuncionario = 'ADMINISTRADOR'): UsuarioSessao {
  return { nome: 'Equipe', perfil: 'funcionario', cargo, empresaOperadora: true, equipeSuporteAutovia: true };
}

const LOCADORA_COMUM: UsuarioSessao = { nome: 'Ana', perfil: 'funcionario', cargo: 'ATENDENTE', empresaOperadora: false };

/** Painel aberto (a complementary com o título da tela 18). */
function painel(): HTMLElement {
  return screen.getByRole('complementary', { name: MENSAGEM_VERIFICACAO_PAINEL_TITULO });
}

/** Botão de abrir o painel de um cliente (há um por linha; a ordem é a da fila). */
function botoesAbrir(nome: string): HTMLElement[] {
  return screen.getAllByRole('button', { name: `Abrir cadastro de ${nome}` });
}

/** Última chamada da fila de listagem (não a do cartão de pendentes, que pede uma linha só). */
function ultimaChamadaFila(): ChamadaApi | undefined {
  return chamadasDe('GET', CAMINHO_FILA).filter((chamada) => (chamada.parametros as { tamanhoPagina?: number })?.tamanhoPagina === 10).at(-1);
}

describe('VerificacaoCadastrosPagina (tela 18): clique na visão da equipe', () => {
  it('abrir uma linha manda o idLocadora DAQUELA linha no detalhe e nos documentos (o servidor exige o par)', async () => {
    definirRota(
      'GET',
      CAMINHO_FILA,
      respondeCom(
        pagina(
          [
            linha({ idCliente: 7, nome: NOME_MARIANA, idLocadora: 1, nomeLocadora: 'Rota Sul' }),
            linha({ idCliente: 7, nome: NOME_MARIANA, idLocadora: 2, nomeLocadora: 'Velha Frota' }),
          ],
          2,
        ),
      ),
    );
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    definirRota('GET', '/api/clientes/7/verificacao', respondeCom(detalhe(7, NOME_MARIANA)));
    definirRota('GET', '/api/clientes/7/verificacao/documentos', respondeCom([]));
    renderizar(equipe());

    const user = userEvent.setup();
    const botoes = await screen.findAllByRole('button', { name: `Abrir cadastro de ${NOME_MARIANA}` });
    await user.click(botoes[1]);
    await waitFor(() => expect(chamadasDe('GET', '/api/clientes/7/verificacao').at(-1)?.parametros).toEqual({ idLocadora: 2 }));
    await waitFor(() =>
      expect(chamadasDe('GET', '/api/clientes/7/verificacao/documentos').at(-1)?.parametros).toEqual({ idLocadora: 2 }),
    );

    await user.click(botoesAbrir(NOME_MARIANA)[0]);
    await waitFor(() => expect(chamadasDe('GET', '/api/clientes/7/verificacao').at(-1)?.parametros).toEqual({ idLocadora: 1 }));
    await waitFor(() =>
      expect(chamadasDe('GET', '/api/clientes/7/verificacao/documentos').at(-1)?.parametros).toEqual({ idLocadora: 1 }),
    );
  });

  it('o painel da equipe mostra a linha Locadora com a locadora da linha aberta, e não mostra Aprovar nem Recusar', async () => {
    definirRota(
      'GET',
      CAMINHO_FILA,
      respondeCom(pagina([linha({ idCliente: 8, nome: NOME_BRUNO, idLocadora: 2, nomeLocadora: 'Velha Frota' })], 1)),
    );
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    definirRota('GET', '/api/clientes/8/verificacao', respondeCom(detalhe(8, NOME_BRUNO)));
    definirRota('GET', '/api/clientes/8/verificacao/documentos', respondeCom([]));
    renderizar(equipe());

    const user = userEvent.setup();
    await user.click((await screen.findAllByRole('button', { name: `Abrir cadastro de ${NOME_BRUNO}` }))[0]);

    expect(await within(painel()).findByText('Velha Frota')).toBeTruthy();
    expect(within(painel()).getByText('Locadora')).toBeTruthy();
    expect(screen.queryByRole('button', { name: MENSAGEM_VERIFICACAO_BOTAO_APROVAR })).toBeNull();
    expect(screen.queryByRole('button', { name: MENSAGEM_VERIFICACAO_BOTAO_RECUSAR })).toBeNull();
  });

  it('trocar a locadora no filtro manda o novo idLocadora na fila e volta à página 1', async () => {
    const comTotal = (itens: ClienteFila[], paginaPedida: number) => pagina(itens, 25, paginaPedida);
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    definirRota('GET', CAMINHO_FILA, (chamada) => {
      const parametros = chamada.parametros as { pagina: number; tamanhoPagina: number; idLocadora?: number };
      if (parametros.tamanhoPagina === 1) return pagina([], 0);
      return comTotal([linha({ idCliente: 8, nome: NOME_BRUNO, idLocadora: 2, nomeLocadora: 'Velha Frota' })], parametros.pagina);
    });
    renderizar(equipe());
    await screen.findByText(NOME_BRUNO);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    await waitFor(() => expect(ultimaChamadaFila()?.parametros).toEqual({ pagina: 2, tamanhoPagina: 10 }));

    await screen.findByRole('option', { name: 'Rota Sul' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Locadora' }), '1');

    await waitFor(() =>
      expect(ultimaChamadaFila()?.parametros).toEqual({ pagina: 1, tamanhoPagina: 10, idLocadora: 1 }),
    );
  });
});

describe('VerificacaoCadastrosPagina (tela 18): clique fora da equipe da plataforma', () => {
  it('abrir uma linha sai sem idLocadora, igual à de hoje, e a decisão aparece com os botões', async () => {
    definirRota('GET', CAMINHO_FILA, respondeCom(pagina([linha({ idCliente: 7, nome: NOME_MARIANA })], 1)));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    definirRota('GET', '/api/clientes/7/verificacao', respondeCom(detalhe(7, NOME_MARIANA)));
    definirRota('GET', '/api/clientes/7/verificacao/documentos', respondeCom([]));
    renderizar(LOCADORA_COMUM);

    const user = userEvent.setup();
    await user.click((await screen.findAllByRole('button', { name: `Abrir cadastro de ${NOME_MARIANA}` }))[0]);

    await waitFor(() => expect(chamadasDe('GET', '/api/clientes/7/verificacao')).toHaveLength(1));
    expect(chamadasDe('GET', '/api/clientes/7/verificacao')[0].parametros).toBeUndefined();
    expect(chamadasDe('GET', '/api/clientes/7/verificacao/documentos')[0].parametros).toBeUndefined();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);

    expect(await within(painel()).findByText('mariana.souza@email.com.br')).toBeTruthy();
    expect(within(painel()).queryByText('Locadora')).toBeNull();
    expect(screen.getByRole('button', { name: MENSAGEM_VERIFICACAO_BOTAO_APROVAR })).toBeTruthy();
    expect(screen.getByRole('button', { name: MENSAGEM_VERIFICACAO_BOTAO_RECUSAR })).toBeTruthy();
  });
});
