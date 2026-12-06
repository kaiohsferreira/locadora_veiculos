import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { api } from '@/api/client';
import {
  MENSAGEM_ERRO_API_PADRAO,
  MENSAGEM_ERRO_CARREGAMENTO,
  MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO,
  MENSAGEM_VERIFICACAO_VAZIA_TITULO,
} from '@/lib/mensagens';
import { ErroApi } from '@/types/api';
import type { UsuarioSessao } from '@/types/autenticacao';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import {
  useDecidirVerificacao,
  useDocumentosVerificacao,
  useFilaVerificacao,
  useTotalPendentesVerificacao,
  useVerificacaoCliente,
} from '@/features/clientes/hooks/useVerificacaoCadastros';
import VerificacaoCadastrosPagina from './VerificacaoCadastrosPagina';

// Nenhum teste chama a API: as consultas viram dublês, como nas outras telas de página.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/features/clientes/hooks/useVerificacaoCadastros', () => ({
  CHAVE_VERIFICACAO: 'verificacao-cadastros',
  useFilaVerificacao: vi.fn(),
  useTotalPendentesVerificacao: vi.fn(),
  useVerificacaoCliente: vi.fn(),
  useDocumentosVerificacao: vi.fn(),
  useDecidirVerificacao: vi.fn(),
}));

type ConsultaFila = ReturnType<typeof useFilaVerificacao>;
type ConsultaTotal = ReturnType<typeof useTotalPendentesVerificacao>;
type ConsultaCliente = ReturnType<typeof useVerificacaoCliente>;
type ConsultaDocumentos = ReturnType<typeof useDocumentosVerificacao>;
type ConsultaDecisao = ReturnType<typeof useDecidirVerificacao>;

const ATENDENTE: UsuarioSessao = { nome: 'Ana', perfil: 'funcionario', cargo: 'ATENDENTE', empresaOperadora: false };
const EQUIPE: UsuarioSessao = {
  nome: 'Equipe',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

function contextoCom(usuario: UsuarioSessao): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
}

/** Consulta sem dados, em repouso (nada carregando, nada com erro). */
function semDados<T>(parcial: Record<string, unknown> = {}): T {
  return {
    data: undefined,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: vi.fn(),
    ...parcial,
  } as unknown as T;
}

/** Renderiza a tela 18 com a fila dada, como o usuário e na rota (com ou sem ?locadora=ID). As outras consultas ficam em repouso. */
function renderizar(
  fila: Record<string, unknown>,
  usuario: UsuarioSessao = ATENDENTE,
  rota = '/back-office/clientes/verificacao',
): string {
  vi.mocked(useFilaVerificacao).mockReturnValue(semDados<ConsultaFila>(fila));
  vi.mocked(useTotalPendentesVerificacao).mockReturnValue(semDados<ConsultaTotal>());
  vi.mocked(useVerificacaoCliente).mockReturnValue(semDados<ConsultaCliente>());
  vi.mocked(useDocumentosVerificacao).mockReturnValue(semDados<ConsultaDocumentos>());
  vi.mocked(useDecidirVerificacao).mockReturnValue({ mutate: vi.fn(), isPending: false } as unknown as ConsultaDecisao);

  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[rota]}>
      <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
        <QueryClientProvider client={new QueryClient()}>
          <AvisoProvider>
            <VerificacaoCadastrosPagina />
          </AvisoProvider>
        </QueryClientProvider>
      </AutenticacaoContexto.Provider>
    </MemoryRouter>,
  );
}

describe('VerificacaoCadastrosPagina (tela 18): estados da fila', () => {
  beforeEach(() => {
    vi.mocked(useFilaVerificacao).mockReset();
  });

  it('fila carregando: tabela com aria-busy, sem a frase de fila vazia e sem aviso de erro', () => {
    const html = renderizar({ data: undefined, isPending: true, isFetching: true });

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain(MENSAGEM_VERIFICACAO_VAZIA_TITULO);
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('Tentar novamente');
  });

  it('fila vazia sem filtro: mostra a frase de lista vazia, sem carregamento e sem erro', () => {
    const html = renderizar({ data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 } });

    expect(html).toContain(MENSAGEM_VERIFICACAO_VAZIA_TITULO);
    expect(html).toContain(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO);
    expect(html).not.toContain('aria-busy="true"');
    expect(html).not.toContain('role="alert"');
  });

  it('erro da fila: aviso com a mensagem amigável e o botão Tentar novamente, sem a tabela', () => {
    const erro = new ErroApi({ status: 500, mensagem: 'Erro técnico interno do servidor' });
    const html = renderizar({ data: undefined, isError: true, error: erro });

    expect(html).toContain(MENSAGEM_ERRO_CARREGAMENTO);
    expect(html).toContain(MENSAGEM_ERRO_API_PADRAO);
    expect(html).not.toContain('Erro técnico interno do servidor');
    expect(html).not.toContain(MENSAGEM_VERIFICACAO_VAZIA_TITULO);
    expect(html).not.toContain('aria-busy="true"');
    expect(html).toMatch(/role="alert"[^>]*>(?:(?!<\/div>)[\s\S])*<button[^>]*>(?:(?!<\/button>)[\s\S])*Tentar novamente/);
  });
});

describe('VerificacaoCadastrosPagina: fora da equipe da plataforma nada muda', () => {
  beforeEach(() => {
    vi.mocked(useFilaVerificacao).mockReset();
    vi.mocked(api.get).mockReset();
  });

  it('sem filtro "Locadora", sem coluna e sem chamada às opções de locadoras', () => {
    const html = renderizar(
      { data: { itens: [{ idCliente: 7, nome: 'Ana Lima', cpf: '32849180845', dataCadastro: '18/11/2026 09:00', status: 'PENDENTE', dataSolicitacao: '18/11/2026 09:30', dataVerificacao: null, justificativaRecusa: null }], total: 1, pagina: 1, tamanhoPagina: 10 } },
      ATENDENTE,
      '/back-office/clientes/verificacao?locadora=2',
    );

    expect(html).not.toContain('Todas as locadoras');
    expect(html).not.toContain('>Locadora<');
    expect(vi.mocked(api.get).mock.calls.some((chamada) => String(chamada[0]).includes('locadoras/opcoes'))).toBe(false);
  });

  it('a fila e o cartão são chamados sem idLocadora, com as chaves de hoje, mesmo com ?locadora na URL', () => {
    renderizar({ data: undefined, isPending: true }, ATENDENTE, '/back-office/clientes/verificacao?locadora=2');

    const filtro = vi.mocked(useFilaVerificacao).mock.calls[0][0];
    expect(filtro).not.toHaveProperty('idLocadora');
    expect(vi.mocked(useTotalPendentesVerificacao).mock.calls[0][0]).toBeUndefined();
  });
});

describe('VerificacaoCadastrosPagina: visão da equipe da plataforma', () => {
  beforeEach(() => {
    vi.mocked(useFilaVerificacao).mockReset();
  });

  it('mostra o filtro "Locadora" com "Todas as locadoras" e a coluna "Locadora" na tabela', () => {
    const html = renderizar({ data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 } }, EQUIPE);

    expect(html).toContain('>Todas as locadoras<');
    expect(html).toContain('>Locadora<');
  });

  it('sem ?locadora, a fila vai sem idLocadora ("Todas"); com ?locadora=2, manda o id na fila e no cartão', () => {
    renderizar({ data: undefined, isPending: true }, EQUIPE);
    expect(vi.mocked(useFilaVerificacao).mock.calls[0][0]).toHaveProperty('idLocadora', null);

    renderizar({ data: undefined, isPending: true }, EQUIPE, '/back-office/clientes/verificacao?locadora=2');
    const ultima = vi.mocked(useFilaVerificacao).mock.calls.at(-1)?.[0];
    expect(ultima).toHaveProperty('idLocadora', 2);
    expect(vi.mocked(useTotalPendentesVerificacao).mock.calls.at(-1)?.[0]).toBe(2);
  });
});
