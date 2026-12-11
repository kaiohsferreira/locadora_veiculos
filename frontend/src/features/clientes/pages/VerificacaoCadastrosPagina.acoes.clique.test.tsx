// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import { MENSAGEM_VERIFICACAO_PAINEL_TITULO, MENSAGEM_VERIFICACAO_TITULO_PAGINA } from '@/lib/mensagens';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaDocumentoCliente } from '@/types/documentosCliente';
import type { ClienteFila, ClienteVerificacao } from '@/types/verificacaoCadastros';
import VerificacaoCadastrosPagina from './VerificacaoCadastrosPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_FILA = '/api/clientes/verificacoes';
const CAMINHO_DETALHE = '/api/clientes/7/verificacao';
const CAMINHO_DOCUMENTOS = '/api/clientes/7/verificacao/documentos';
const NOME = 'Mariana Ribeiro de Souza';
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

const CNH_COM_LINK: RespostaDocumentoCliente = {
  idClienteDocumento: 1,
  tipo: 'CNH',
  nomeArquivo: 'cnh-frente.jpg',
  tipoConteudo: 'image/jpeg',
  tamanhoBytes: 204800,
  dataEnvio: '18/11/2026 09:30',
  url: 'https://armazenamento.local/cnh-frente',
  expiraEm: '2026-11-19T10:00:00',
};

function renderizar() {
  const autenticacao: AutenticacaoContextoValor = {
    usuario: LOCADORA,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(LOCADORA.perfil),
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

/** Fila com uma linha, detalhe e documentos. A decisão é enviada por PATCH no detalhe do cliente. */
function prepararCadastro(documentos: RespostaDocumentoCliente[] = [CNH_COM_LINK]): void {
  definirRota('GET', CAMINHO_FILA, respondeCom({ itens: [linha({ idCliente: 7, nome: NOME })], total: 1, pagina: 1, tamanhoPagina: 10 }));
  definirRota('GET', CAMINHO_DETALHE, respondeCom(detalhe()));
  definirRota('GET', CAMINHO_DOCUMENTOS, respondeCom(documentos));
  definirRota('PATCH', CAMINHO_DETALHE, respondeCom(null));
}

async function abrirPainel(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(await screen.findByRole('button', { name: `Abrir cadastro de ${NOME}` }));
  await screen.findByText(MENSAGEM_VERIFICACAO_PAINEL_TITULO);
}

describe('VerificacaoCadastrosPagina (protótipo): ações da fila e do painel', () => {
  it('clicar no nome do cliente abre o painel com a auditoria do cadastro', async () => {
    prepararCadastro();
    renderizar();
    const user = userEvent.setup();

    await abrirPainel(user);
    expect(await screen.findByRole('heading', { name: MENSAGEM_VERIFICACAO_PAINEL_TITULO })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aprovar cadastro' })).toBeTruthy();
  });

  it('recusar sem motivo fica desligado e não envia nada à API', async () => {
    prepararCadastro();
    renderizar();
    const user = userEvent.setup();
    await abrirPainel(user);

    const recusar = screen.getByRole('button', { name: 'Recusar' });
    expect((recusar as HTMLButtonElement).disabled).toBe(true);
    await user.click(recusar);
    expect(chamadasDe('PATCH', CAMINHO_DETALHE)).toHaveLength(0);
  });

  it('recusar com motivo envia PATCH com decisão RECUSADO e a justificativa sem espaços nas pontas', async () => {
    prepararCadastro();
    renderizar();
    const user = userEvent.setup();
    await abrirPainel(user);

    await user.type(screen.getByLabelText('Justificativa da recusa'), '  Foto ilegível  ');
    await user.click(screen.getByRole('button', { name: 'Recusar' }));

    await waitFor(() => expect(chamadasDe('PATCH', CAMINHO_DETALHE)).toHaveLength(1));
    expect(chamadasDe('PATCH', CAMINHO_DETALHE)[0].corpo).toEqual({ decisao: 'RECUSADO', justificativa: 'Foto ilegível' });
  });

  it('aprovar envia PATCH com decisão APROVADO e sem justificativa', async () => {
    prepararCadastro();
    renderizar();
    const user = userEvent.setup();
    await abrirPainel(user);

    await user.click(screen.getByRole('button', { name: 'Aprovar cadastro' }));

    await waitFor(() => expect(chamadasDe('PATCH', CAMINHO_DETALHE)).toHaveLength(1));
    expect(chamadasDe('PATCH', CAMINHO_DETALHE)[0].corpo).toEqual({ decisao: 'APROVADO' });
  });

  it('"Abrir documento" abre o arquivo certo em nova aba, com rel seguro', async () => {
    prepararCadastro();
    renderizar();
    const user = userEvent.setup();
    await abrirPainel(user);

    const abrir = await screen.findByRole('link', { name: 'Abrir documento (CNH) em nova aba' });
    expect(abrir.getAttribute('href')).toBe('https://armazenamento.local/cnh-frente');
    expect(abrir.getAttribute('target')).toBe('_blank');
    expect(abrir.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('o rodapé da fila segue o protótipo: "Exibindo 1 a 10 de 14 cadastros" com Anterior desligado e Próxima', async () => {
    definirRota('GET', CAMINHO_FILA, respondeCom({ itens: [linha({ idCliente: 7, nome: NOME })], total: 14, pagina: 1, tamanhoPagina: 10 }));
    renderizar();

    await screen.findByRole('button', { name: `Abrir cadastro de ${NOME}` });
    expect(screen.getByText((_, elemento) => elemento?.tagName === 'P' && elemento.textContent === 'Exibindo 1 a 10 de 14 cadastros')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Página anterior' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Próxima página' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole('heading', { name: MENSAGEM_VERIFICACAO_TITULO_PAGINA })).toBeTruthy();
  });
});
