// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  ContextoCadastroLocadora,
  type ContextoCadastroLocadoraValor,
} from '@/features/locadoras/cadastro/ContextoCadastroLocadora';
import type { FormularioEmpresa } from '@/features/locadoras/cadastro/esquemaLocadora';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import {
  chamadasDe,
  definirRota,
  falhaCom,
  respondeCom,
  respostaAdiada,
  respostasEmSequencia,
} from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import CadastroLocadoraResponsavelPagina from './CadastroLocadoraResponsavelPagina';

// Só a rede some: a tela, o esquema e a verificação são os de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const ROTA_VERIFICAR = '/api/empresas/verificar-cadastro';
const ROTA_CADASTRO = '/api/empresas';
const MENSAGEM_EM_USO = 'Este e-mail já está em uso.';
const MENSAGEM_409_RESPONSAVEL = 'Já existe um usuário cadastrado com o e-mail do responsável.';
const EMAIL = 'marina@rotasul.com.br';
const OUTRO_EMAIL = 'outra@rotasul.com.br';

const DADOS_EMPRESA: FormularioEmpresa = {
  razaoSocial: 'Rota Sul Locadora de Veículos Ltda',
  nomeFantasia: 'Rota Sul Locadora',
  cnpj: '11222333000181',
  telefone: '5133429000',
  email: 'contato@rotasul.com.br',
  cep: '90200310',
  logradouro: 'Av. Severo Dullius',
  numero: '1240',
  complemento: '',
  bairro: 'São João',
  cidade: 'Porto Alegre',
  uf: 'RS',
};

const SEM_SESSAO: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

const CONTEXTO: ContextoCadastroLocadoraValor = {
  dadosEmpresa: DADOS_EMPRESA,
  salvarDadosEmpresa: () => undefined,
  dadosResponsavel: null,
  salvarDadosResponsavel: () => undefined,
  errosServidor: [],
  definirErrosServidor: () => undefined,
  removerErrosServidor: () => undefined,
  conflitos: {},
  registrarConflitos: () => undefined,
  resultado: null,
  salvarResultado: () => undefined,
};

type Usuario = ReturnType<typeof userEvent.setup>;

/** Monta a etapa 2 e devolve a função que a desmonta (para o teste de tela desmontada). */
function renderizarEtapa2(): () => void {
  const resultado = render(
    <QueryClientProvider client={criarClienteTeste()}>
      <AutenticacaoContexto.Provider value={SEM_SESSAO}>
        <ContextoCadastroLocadora.Provider value={CONTEXTO}>
          <MemoryRouter initialEntries={[CAMINHOS.cadastroLocadoraResponsavel]}>
            <Routes>
              <Route path={CAMINHOS.cadastroLocadoraResponsavel} element={<CadastroLocadoraResponsavelPagina />} />
              <Route path={CAMINHOS.cadastroLocadoraConfirmacao} element={<p>CONFIRMACAO</p>} />
            </Routes>
          </MemoryRouter>
        </ContextoCadastroLocadora.Provider>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
  return resultado.unmount;
}

function campo(rotulo: RegExp): HTMLInputElement {
  return screen.getByLabelText(rotulo) as HTMLInputElement;
}

function campoEmail(): HTMLInputElement {
  return campo(/E-mail do responsável/);
}

function botaoCriar(): HTMLElement {
  return screen.getByRole('button', { name: /Criar conta da locadora/ });
}

/** Preenche a etapa 2 com dados válidos. O e-mail vem por último, para a saída do campo ser controlada pelo teste. */
async function preencherResponsavel(usuario: Usuario): Promise<void> {
  await usuario.type(campo(/Nome completo do responsável/), 'Marina Costa');
  await usuario.type(campo(/^CPF/), '52998224725');
  // O rótulo do campo é "Senha" (com o asterisco do obrigatório); a seção "Senha de acesso" também tem nome, e fica de fora.
  await usuario.type(campo(/^Senha\*?$/), 'Rotasul@2025!');
  await usuario.type(campo(/Confirmar senha/), 'Rotasul@2025!');
  await usuario.click(screen.getByRole('checkbox'));
  await usuario.type(campoEmail(), EMAIL);
}

/** Deixa as respostas já liberadas chegarem à tela (uma volta do temporizador, sem esperar um sinal). */
async function deixarChegar(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolver) => setTimeout(resolver, 0));
  });
}

describe('CadastroLocadoraResponsavelPagina (tela 37): e-mail do responsável já em uso', () => {
  it('nenhuma consulta é feita antes de sair do campo de e-mail', async () => {
    const usuario = userEvent.setup();
    definirRota('POST', ROTA_VERIFICAR, respondeCom({ existe: false }));
    renderizarEtapa2();
    await preencherResponsavel(usuario);
    await deixarChegar();
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(0);

    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));
  });

  it('sair do campo com e-mail em uso marca o campo, e o Criar conta não envia (foco volta ao campo)', async () => {
    const usuario = userEvent.setup();
    definirRota('POST', ROTA_VERIFICAR, respondeCom({ existe: true }));
    definirRota('POST', ROTA_CADASTRO, respostaAdiada().resposta);
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    await usuario.tab();
    await screen.findByText(MENSAGEM_EM_USO);
    expect(campoEmail().getAttribute('aria-invalid')).toBe('true');
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(0);

    await usuario.click(botaoCriar());
    await waitFor(() => expect(document.activeElement).toBe(campoEmail()));
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(0);
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);
    expect(screen.getByText(MENSAGEM_EM_USO)).toBeTruthy();
  });

  it('com a verificação em falha (500), o Criar conta segue e envia o cadastro', async () => {
    const usuario = userEvent.setup();
    definirRota('POST', ROTA_VERIFICAR, falhaCom(500, 'Erro interno do servidor.'));
    definirRota('POST', ROTA_CADASTRO, respostaAdiada().resposta);
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR).length).toBeGreaterThanOrEqual(1));
    await deixarChegar();
    expect(screen.queryByText(MENSAGEM_EM_USO)).toBeNull();

    await usuario.click(botaoCriar());
    await waitFor(() => expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(1));
  });

  it('editar o campo limpa o erro de e-mail em uso', async () => {
    const usuario = userEvent.setup();
    definirRota('POST', ROTA_VERIFICAR, respondeCom({ existe: true }));
    definirRota('POST', ROTA_CADASTRO, respostaAdiada().resposta);
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    await usuario.tab();
    await screen.findByText(MENSAGEM_EM_USO);

    await usuario.type(campoEmail(), 'x');
    await waitFor(() => expect(screen.queryByText(MENSAGEM_EM_USO)).toBeNull());
    expect(campoEmail().getAttribute('aria-invalid')).toBeNull();
  });

  it('o mesmo e-mail não é consultado de novo ao sair do campo outra vez', async () => {
    const usuario = userEvent.setup();
    definirRota('POST', ROTA_VERIFICAR, respondeCom({ existe: true }));
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    await usuario.tab();
    await screen.findByText(MENSAGEM_EM_USO);

    await usuario.click(campoEmail());
    await usuario.tab();
    await deixarChegar();
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);
    expect(screen.getByText(MENSAGEM_EM_USO)).toBeTruthy();
  });

  it('a resposta de um e-mail antigo é descartada, e o e-mail antigo volta a ser consultado', async () => {
    const usuario = userEvent.setup();
    const primeira = respostaAdiada();
    definirRota('POST', ROTA_VERIFICAR, respostasEmSequencia(primeira.resposta, respondeCom({ existe: false })));
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    // Primeiro valor: a verificação fica pendente. Depois a pessoa troca o e-mail e sai do campo.
    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));
    await usuario.clear(campoEmail());
    await usuario.type(campoEmail(), OUTRO_EMAIL);
    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(2));
    await deixarChegar();

    // Chega a resposta do valor antigo ("já existe"): não pode marcar o e-mail novo.
    await act(async () => {
      primeira.liberar({ existe: true });
      await new Promise<void>((resolver) => setTimeout(resolver, 0));
    });
    expect(screen.queryByText(MENSAGEM_EM_USO)).toBeNull();
    expect(campoEmail().getAttribute('aria-invalid')).toBeNull();

    // O registro foi descartado: voltar ao e-mail antigo e sair do campo consulta de novo (não usa a resposta velha).
    await usuario.clear(campoEmail());
    await usuario.type(campoEmail(), EMAIL);
    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(3));
    await deixarChegar();
    expect(screen.queryByText(MENSAGEM_EM_USO)).toBeNull();
  });

  it('Criar conta com a verificação ainda pendente aproveita a consulta em andamento e não envia se der "já existe"', async () => {
    const usuario = userEvent.setup();
    const pendente = respostaAdiada();
    definirRota('POST', ROTA_VERIFICAR, pendente.resposta);
    definirRota('POST', ROTA_CADASTRO, respostaAdiada().resposta);
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));
    await usuario.click(botaoCriar());
    await deixarChegar();
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(0);

    await act(async () => {
      pendente.liberar({ existe: true });
      await new Promise<void>((resolver) => setTimeout(resolver, 0));
    });
    await waitFor(() => expect(document.activeElement).toBe(campoEmail()));
    expect(screen.getByText(MENSAGEM_EM_USO)).toBeTruthy();
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(0);
  });

  it('Criar conta com a verificação pendente envia quando a resposta é "livre", sem segunda consulta', async () => {
    const usuario = userEvent.setup();
    const pendente = respostaAdiada();
    definirRota('POST', ROTA_VERIFICAR, pendente.resposta);
    definirRota('POST', ROTA_CADASTRO, respostaAdiada().resposta);
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));
    await usuario.click(botaoCriar());
    await deixarChegar();
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);

    await act(async () => {
      pendente.liberar({ existe: false });
      await new Promise<void>((resolver) => setTimeout(resolver, 0));
    });
    await waitFor(() => expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(1));
    expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1);
  });

  it('e-mail trocado durante a checagem do envio aborta sem enviar', async () => {
    const usuario = userEvent.setup();
    const pendente = respostaAdiada();
    definirRota('POST', ROTA_VERIFICAR, pendente.resposta);
    definirRota('POST', ROTA_CADASTRO, respostaAdiada().resposta);
    renderizarEtapa2();
    await preencherResponsavel(usuario);

    // Clicar no botão tira o foco do e-mail (verificação pendente) e o envio espera essa mesma consulta.
    await usuario.click(botaoCriar());
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));

    fireEvent.change(campoEmail(), { target: { value: OUTRO_EMAIL } });
    await act(async () => {
      pendente.liberar({ existe: false });
      await new Promise<void>((resolver) => setTimeout(resolver, 0));
    });
    await deixarChegar();
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(0);
    expect(campoEmail().value).toBe(OUTRO_EMAIL);
  });

  it('tela desmontada durante a verificação: nenhuma atualização depois e nenhum erro no console', async () => {
    const usuario = userEvent.setup();
    const pendente = respostaAdiada();
    definirRota('POST', ROTA_VERIFICAR, pendente.resposta);
    const desmontar = renderizarEtapa2();
    await preencherResponsavel(usuario);
    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));

    const erroConsole = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const avisoConsole = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      desmontar();
      await act(async () => {
        pendente.liberar({ existe: true });
        await new Promise<void>((resolver) => setTimeout(resolver, 0));
      });
      expect(erroConsole).not.toHaveBeenCalled();
      expect(avisoConsole).not.toHaveBeenCalled();
      expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(0);
    } finally {
      erroConsole.mockRestore();
      avisoConsole.mockRestore();
    }
  });

  it('depois do 409 do e-mail do responsável, Criar conta sem editar não envia outro POST; editar volta a enviar', async () => {
    const usuario = userEvent.setup();
    definirRota('POST', ROTA_VERIFICAR, respondeCom({ existe: false }));
    definirRota(
      'POST',
      ROTA_CADASTRO,
      respostasEmSequencia(falhaCom(409, MENSAGEM_409_RESPONSAVEL), respostaAdiada().resposta),
    );
    renderizarEtapa2();
    await preencherResponsavel(usuario);
    await usuario.tab();
    await waitFor(() => expect(chamadasDe('POST', ROTA_VERIFICAR)).toHaveLength(1));

    await usuario.click(botaoCriar());
    await screen.findByText(MENSAGEM_EM_USO);
    expect(campoEmail().getAttribute('aria-invalid')).toBe('true');
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(1);

    // Sem editar: o valor já foi recusado pelo servidor, então não sai outro POST.
    await usuario.click(botaoCriar());
    await waitFor(() => expect(document.activeElement).toBe(campoEmail()));
    await deixarChegar();
    expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(1);
    expect(screen.getByText(MENSAGEM_EM_USO)).toBeTruthy();

    // Editando o campo, o valor muda: consulta de novo e volta a enviar.
    await usuario.type(campoEmail(), 'x');
    await waitFor(() => expect(screen.queryByText(MENSAGEM_EM_USO)).toBeNull());
    await usuario.click(botaoCriar());
    await waitFor(() => expect(chamadasDe('POST', ROTA_CADASTRO)).toHaveLength(2));
  });
});
