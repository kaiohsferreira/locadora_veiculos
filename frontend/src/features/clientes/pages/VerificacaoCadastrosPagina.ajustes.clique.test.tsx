// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import {
  MENSAGEM_VERIFICACAO_DESCRICAO,
  MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE,
  MENSAGEM_VERIFICACAO_SECAO_PEDIDO,
  MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE,
  MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO,
  MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE,
  MENSAGEM_VERIFICACAO_VAZIA_TITULO,
} from '@/lib/mensagens';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { ClienteFila, ClienteVerificacao } from '@/types/verificacaoCadastros';
import VerificacaoCadastrosPagina from './VerificacaoCadastrosPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_FILA = '/api/clientes/verificacoes';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const CAMINHO_DETALHE = '/api/clientes/7/verificacao';
const CAMINHO_DOCUMENTOS = '/api/clientes/7/verificacao/documentos';
const NOME = 'Mariana Ribeiro de Souza';

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [{ idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false }],
  truncado: false,
  limite: 200,
};

const EQUIPE: UsuarioSessao = { nome: 'Equipe', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: true };
const LOCADORA: UsuarioSessao = { nome: 'Ana', perfil: 'funcionario', cargo: 'ATENDENTE', empresaOperadora: false };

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

function detalhe(): ClienteVerificacao {
  return {
    ...linha({ idCliente: 7, nome: NOME }),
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

function renderizar(usuario: UsuarioSessao) {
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
          <MemoryRouter initialEntries={['/back-office/clientes/verificacao']}>
            <VerificacaoCadastrosPagina />
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

function filaVazia(): void {
  definirRota('GET', CAMINHO_FILA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 10 }));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

describe('VerificacaoCadastrosPagina (ajuste 5): os textos da visão da equipe', () => {
  it('na equipe, a descrição e o estado vazio falam das locadoras, com os textos novos', async () => {
    filaVazia();
    renderizar(EQUIPE);

    await screen.findByText(MENSAGEM_VERIFICACAO_VAZIA_TITULO);
    expect(screen.getByText(MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_VERIFICACAO_DESCRICAO)).toBeNull();
    expect(screen.queryByText(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO)).toBeNull();
  });

  it('fora da equipe, aparecem exatamente os textos de hoje e nenhum texto novo', async () => {
    filaVazia();
    renderizar(LOCADORA);

    await screen.findByText(MENSAGEM_VERIFICACAO_VAZIA_TITULO);
    expect(screen.getByText(MENSAGEM_VERIFICACAO_DESCRICAO)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE)).toBeNull();
    expect(screen.queryByText(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE)).toBeNull();
  });

  it('o título do pedido no painel segue a visão: "Pedido na locadora" na equipe e "Pedido na sua locadora" fora dela', async () => {
    definirRota('GET', CAMINHO_FILA, respondeCom({ itens: [linha({ idCliente: 7, nome: NOME, idLocadora: 1, nomeLocadora: 'Rota Sul' })], total: 1, pagina: 1, tamanhoPagina: 10 }));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    definirRota('GET', CAMINHO_DETALHE, respondeCom(detalhe()));
    definirRota('GET', CAMINHO_DOCUMENTOS, respondeCom([]));
    renderizar(EQUIPE);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: `Abrir cadastro de ${NOME}` }));
    await screen.findByText(MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE);
    expect(screen.queryByText(MENSAGEM_VERIFICACAO_SECAO_PEDIDO)).toBeNull();
  });

  it('fora da equipe, o painel mostra o título de hoje do pedido', async () => {
    definirRota('GET', CAMINHO_FILA, respondeCom({ itens: [linha({ idCliente: 7, nome: NOME })], total: 1, pagina: 1, tamanhoPagina: 10 }));
    definirRota('GET', CAMINHO_DETALHE, respondeCom(detalhe()));
    definirRota('GET', CAMINHO_DOCUMENTOS, respondeCom([]));
    renderizar(LOCADORA);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: `Abrir cadastro de ${NOME}` }));
    await screen.findByText(MENSAGEM_VERIFICACAO_SECAO_PEDIDO);
    expect(screen.queryByText(MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE)).toBeNull();
  });
});
