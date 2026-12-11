// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { CadastroContexto, type CadastroContextoValor } from '@/features/clientes/cadastro/ContextoCadastro';
import CadastroDocumentosPagina from '@/features/clientes/pages/CadastroDocumentosPagina';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { criarClienteTeste } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';

// Sem sessão e sem consultas nesta tela: a API de mentira só precisa existir para o cliente HTTP não tocar a rede.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** Contexto de cadastro sem dados da etapa 1 (é o caso de quem abre /cadastro/documentos direto). */
const SEM_DADOS_DA_ETAPA_1: CadastroContextoValor = {
  dadosPessoais: null,
  documentos: null,
  veioDoGoogle: false,
  arquivosDocumentos: {},
  errosServidor: [],
  salvarDadosPessoais: () => undefined,
  salvarDocumentos: () => undefined,
  salvarArquivosDocumentos: () => undefined,
  validadeCnhSugerida: false,
  salvarValidadeCnhSugerida: () => undefined,
  definirErrosServidor: () => undefined,
  removerErrosServidor: () => undefined,
};

const SEM_SESSAO: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

describe('CadastroDocumentosPagina (comportamento): acesso direto sem a etapa 1', () => {
  afterEach(() => {
    cleanup();
  });

  it('abrir /cadastro/documentos sem os dados da etapa 1 leva para /cadastro/dados-pessoais', async () => {
    render(
      <QueryClientProvider client={criarClienteTeste()}>
        <AvisoProvider>
          <AutenticacaoContexto.Provider value={SEM_SESSAO}>
            <CadastroContexto.Provider value={SEM_DADOS_DA_ETAPA_1}>
              <MemoryRouter initialEntries={[CAMINHOS.cadastroDocumentos]}>
                <Routes>
                  <Route path={CAMINHOS.cadastroDocumentos} element={<CadastroDocumentosPagina />} />
                  <Route path={CAMINHOS.cadastroDadosPessoais} element={<p>Tela de dados pessoais</p>} />
                </Routes>
              </MemoryRouter>
            </CadastroContexto.Provider>
          </AutenticacaoContexto.Provider>
        </AvisoProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Tela de dados pessoais')).toBeTruthy();
    expect(screen.queryByText('Confirmar dados e finalizar cadastro')).toBeNull();
  });
});
