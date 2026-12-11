// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { CadastroContexto, type CadastroContextoValor } from '@/features/clientes/cadastro/ContextoCadastro';
import type { DadosPessoaisCadastro } from '@/features/clientes/cadastro/esquemaCadastro';
import { mensagemDeDuplicidade } from '@/features/clientes/cadastro/verificacaoCadastro';
import CadastroDadosPessoaisPagina from '@/features/clientes/pages/CadastroDadosPessoaisPagina';
import { guardarPreenchimentoGoogle, limparPreenchimentoGoogle } from '@/lib/preenchimentoGoogle';
import { GOOGLE_CADASTRO_NECESSARIO } from '@/lib/mensagensGoogle';
import { chamadasDe, definirRota } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';

// A verificação de CPF e e-mail passa pelo cliente HTTP: a API é de mentira, sem rede.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VERIFICAR = '/api/clientes/verificar-cadastro';

/** Dados válidos da etapa 1 (CPF com dígitos verificadores certos; nascimento com mais de 18 anos). */
const DADOS_VALIDOS = {
  nome: 'Mariana Carvalho Souza',
  cpf: '529.982.247-25',
  nascimento: '1992-08-14',
  email: 'mariana@email.com',
  telefone: '(11) 98765-4321',
};

const DADOS_SALVOS: DadosPessoaisCadastro = {
  nome: DADOS_VALIDOS.nome,
  cpf: DADOS_VALIDOS.cpf,
  dataNascimento: DADOS_VALIDOS.nascimento,
  email: DADOS_VALIDOS.email,
  telefone: DADOS_VALIDOS.telefone,
};

/** Resposta da verificação: `existe` vale só para o campo indicado (CPF ou e-mail). */
function verificacaoQueExisteEm(campoExistente: 'CPF' | 'EMAIL' | null): void {
  definirRota('POST', CAMINHO_VERIFICAR, (chamada) => {
    const corpo = chamada.corpo as { campo: string };
    return { existe: corpo.campo === campoExistente };
  });
}

function contextoAnonimo(salvarDadosPessoais: CadastroContextoValor['salvarDadosPessoais']): CadastroContextoValor {
  return {
    dadosPessoais: null,
    documentos: null,
    veioDoGoogle: false,
    arquivosDocumentos: {},
    errosServidor: [],
    salvarDadosPessoais,
    salvarDocumentos: () => undefined,
    salvarArquivosDocumentos: () => undefined,
    validadeCnhSugerida: false,
    salvarValidadeCnhSugerida: () => undefined,
    definirErrosServidor: () => undefined,
    removerErrosServidor: () => undefined,
  };
}

const anonimo: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

/** Monta a etapa 1 com as rotas reais: a etapa 2 vira um marcador de texto, para ver para onde a pessoa foi. */
function renderizarEtapa1(salvarDadosPessoais: CadastroContextoValor['salvarDadosPessoais']) {
  return render(
    <QueryClientProvider client={criarClienteTeste()}>
      <AvisoProvider>
        <AutenticacaoContexto.Provider value={anonimo}>
          <CadastroContexto.Provider value={contextoAnonimo(salvarDadosPessoais)}>
            <MemoryRouter initialEntries={[CAMINHOS.cadastroDadosPessoais]}>
              <Routes>
                <Route path={CAMINHOS.cadastroDadosPessoais} element={<CadastroDadosPessoaisPagina />} />
                <Route path={CAMINHOS.cadastroDocumentos} element={<p>Tela de documentos</p>} />
              </Routes>
            </MemoryRouter>
          </CadastroContexto.Provider>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

/**
 * Preenche os cinco campos da etapa 1 com os dados válidos. Usa a troca de valor de uma vez (fireEvent.change):
 * digitar tecla a tecla no jsdom perdia caracteres nos campos com re-render a cada tecla, e o teste ficava
 * medindo a digitação, não a tela. Os campos com máscara recebem o valor já formatado.
 */
function preencherEtapa1(): void {
  fireEvent.change(screen.getByLabelText(/Nome completo/), { target: { value: DADOS_VALIDOS.nome } });
  fireEvent.change(screen.getByLabelText(/^CPF/), { target: { value: DADOS_VALIDOS.cpf } });
  fireEvent.change(screen.getByLabelText(/Data de nascimento/), { target: { value: DADOS_VALIDOS.nascimento } });
  fireEvent.change(screen.getByLabelText(/E-mail pessoal ou comercial/), { target: { value: DADOS_VALIDOS.email } });
  fireEvent.change(screen.getByLabelText(/Telefone celular/), { target: { value: DADOS_VALIDOS.telefone } });
}

function botaoContinuar() {
  return screen.getByRole('button', { name: 'Continuar para documentos' });
}

describe('CadastroDadosPessoaisPagina (comportamento): avanço para documentos', () => {
  beforeEach(() => {
    verificacaoQueExisteEm(null);
  });

  afterEach(() => {
    cleanup();
    limparPreenchimentoGoogle();
  });

  it('etapa 1 válida e sem duplicidade: guarda os dados e avança para /cadastro/documentos', async () => {
    const salvar = vi.fn();
    const usuario = userEvent.setup();
    renderizarEtapa1(salvar);

    preencherEtapa1();
    await usuario.click(botaoContinuar());

    expect(await screen.findByText('Tela de documentos')).toBeTruthy();
    expect(salvar).toHaveBeenCalledTimes(1);
    expect(salvar.mock.calls[0][0]).toEqual(DADOS_SALVOS);
    expect(salvar.mock.calls[0][1]).toBe(false);
    // Antes de avançar, o CPF e o e-mail foram conferidos na API.
    const campos = chamadasDe('POST', CAMINHO_VERIFICAR).map((chamada) => (chamada.corpo as { campo: string }).campo);
    expect(campos).toContain('CPF');
    expect(campos).toContain('EMAIL');
  });
});

describe('CadastroDadosPessoaisPagina (comportamento): CPF ou e-mail já usados', () => {
  afterEach(() => {
    cleanup();
  });

  it('CPF já cadastrado: mostra a mensagem no campo CPF, marca o campo e não avança', async () => {
    verificacaoQueExisteEm('CPF');
    const salvar = vi.fn();
    const usuario = userEvent.setup();
    renderizarEtapa1(salvar);

    preencherEtapa1();
    await usuario.click(botaoContinuar());

    const campoCpf = screen.getByLabelText(/^CPF/);
    await waitFor(() => expect(campoCpf.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText(mensagemDeDuplicidade('cpf'))).toBeTruthy();
    expect(screen.queryByText('Tela de documentos')).toBeNull();
    expect(salvar).not.toHaveBeenCalled();
    // A mensagem fica no CPF, não no e-mail.
    expect(screen.getByLabelText(/E-mail pessoal ou comercial/).getAttribute('aria-invalid')).not.toBe('true');
  });

  it('e-mail já usado: mostra a mensagem no campo e-mail, marca o campo e não avança', async () => {
    verificacaoQueExisteEm('EMAIL');
    const salvar = vi.fn();
    const usuario = userEvent.setup();
    renderizarEtapa1(salvar);

    preencherEtapa1();
    await usuario.click(botaoContinuar());

    const campoEmail = screen.getByLabelText(/E-mail pessoal ou comercial/);
    await waitFor(() => expect(campoEmail.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText(mensagemDeDuplicidade('email'))).toBeTruthy();
    expect(screen.queryByText('Tela de documentos')).toBeNull();
    expect(salvar).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^CPF/).getAttribute('aria-invalid')).not.toBe('true');
  });
});

describe('CadastroDadosPessoaisPagina (comportamento): aviso do Google', () => {
  afterEach(() => {
    cleanup();
    limparPreenchimentoGoogle();
  });

  it('com dados vindos do Google, mostra o aviso de que é preciso completar o cadastro', () => {
    verificacaoQueExisteEm(null);
    guardarPreenchimentoGoogle({ nome: 'Mariana Carvalho Souza', email: 'mariana@email.com' });

    renderizarEtapa1(() => undefined);

    expect(screen.getByText(GOOGLE_CADASTRO_NECESSARIO)).toBeTruthy();
  });

  it('sem dados do Google, não mostra o aviso', () => {
    verificacaoQueExisteEm(null);

    renderizarEtapa1(() => undefined);

    expect(screen.queryByText(GOOGLE_CADASTRO_NECESSARIO)).toBeNull();
  });
});
