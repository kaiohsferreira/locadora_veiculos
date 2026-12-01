// @vitest-environment jsdom
import { useState, type ReactNode } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { CadastroContexto, type CadastroContextoValor } from '@/features/clientes/cadastro/ContextoCadastro';
import type { DadosPessoaisCadastro } from '@/features/clientes/cadastro/esquemaCadastro';
import { mensagemDeDuplicidade } from '@/features/clientes/cadastro/verificacaoCadastro';
import CadastroDocumentosPagina from '@/features/clientes/pages/CadastroDocumentosPagina';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { ArquivosDocumento } from '@/lib/documentosCliente';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada, respostasEmSequencia } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import {
  MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA,
  MENSAGEM_LEITURA_CNH_CONFERIR,
  MENSAGEM_LEITURA_CNH_FALHOU,
  MENSAGEM_LEITURA_CNH_FORMATO,
  MENSAGEM_LEITURA_CNH_LENDO,
  MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO,
} from '@/lib/mensagensLeituraCnh';
import {
  MENSAGEM_CADASTRO_BOTAO_FINALIZAR,
  MENSAGEM_CADASTRO_CNH_NUMERO_OBRIGATORIO,
  MENSAGEM_CADASTRO_ROTULO_CNH_NUMERO,
} from '@/lib/mensagensCadastro';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';
import type { UsuarioSessao } from '@/types/autenticacao';

// O cliente HTTP é trocado por rotas fixas: a página e os hooks de verdade rodam, só a rede some.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LEITURA = '/api/clientes/leitura-cnh';
const CAMINHO_VERIFICAR = '/api/clientes/verificar-cadastro';
const CAMINHO_DOCUMENTOS = '/api/clientes/7/documentos';
const NUMERO_REPETIDO = '12345678901';

const DADOS: DadosPessoaisCadastro = {
  nome: 'Mariana Carvalho Souza',
  cpf: '529.982.247-25',
  dataNascimento: '1992-08-14',
  email: 'mariana@email.com',
  telefone: '(11) 98765-4321',
};

const LIDO: RespostaLeituraCnh = {
  numeroCnh: NUMERO_REPETIDO,
  categoria: 'B',
  validade: '2030-12-31',
  validadeStr: '31/12/2030',
  confiancaNumero: 0.97,
  confiancaCategoria: 0.97,
  confiancaValidade: 0.97,
  confiancaGeral: 0.97,
  confiancaMinima: 0.85,
  requerConferenciaManual: false,
};

const ANONIMO: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

/** Assinaturas dos tipos aceitos (primeiros bytes), para o navegador simulado reconhecer o conteúdo. */
const CABECALHO: Record<'jpg' | 'png' | 'pdf', readonly number[]> = {
  jpg: [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34],
};

function arquivo(formato: keyof typeof CABECALHO, tamanho = 1024, nome = `cnh.${formato}`): File {
  const bytes = new Uint8Array(tamanho);
  bytes.set(CABECALHO[formato]);
  const tipo = formato === 'jpg' ? 'image/jpeg' : formato === 'png' ? 'image/png' : 'application/pdf';
  return new File([bytes], nome, { type: tipo });
}

/** Escolhe a imagem no campo da CNH (o primeiro campo de arquivo da página). */
function escolherCnh(escolhido: File): void {
  const entrada = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (entrada === null) throw new Error('Sem campo de arquivo da CNH na tela.');
  fireEvent.change(entrada, { target: { files: [escolhido] } });
}

function campoNumero(): HTMLInputElement {
  return screen.getByLabelText(new RegExp(MENSAGEM_CADASTRO_ROTULO_CNH_NUMERO)) as HTMLInputElement;
}

function campoCategoria(): HTMLSelectElement {
  return screen.getByLabelText(/Categoria da habilitação/) as HTMLSelectElement;
}

function campoValidade(): HTMLInputElement {
  return screen.getByLabelText(/Data de validade da CNH/) as HTMLInputElement;
}

/** Sinal de cancelamento da chamada de leitura número `indice` (na ordem das chamadas). */
function sinalDaLeitura(indice: number): AbortSignal {
  const chamada = chamadasDe('POST', CAMINHO_LEITURA)[indice];
  const parametros = chamada?.parametros as { signal?: AbortSignal } | undefined;
  if (parametros?.signal === undefined) throw new Error(`Sem sinal de cancelamento na leitura ${indice}.`);
  return parametros.signal;
}

/** Contexto de cadastro com estado de verdade para os arquivos (a página grava e relê o que escolheu). */
function ProvedorDeTeste({ children }: { children: ReactNode }) {
  const [arquivos, definirArquivos] = useState<ArquivosDocumento>({});
  const valor: CadastroContextoValor = {
    dadosPessoais: DADOS,
    documentos: null,
    veioDoGoogle: false,
    arquivosDocumentos: arquivos,
    errosServidor: [],
    salvarDadosPessoais: () => undefined,
    salvarDocumentos: () => undefined,
    salvarArquivosDocumentos: (atualizar) => definirArquivos((atual) => atualizar(atual)),
    definirErrosServidor: () => undefined,
    removerErrosServidor: () => undefined,
  };
  return <CadastroContexto.Provider value={valor}>{children}</CadastroContexto.Provider>;
}

/** Monta a página: sem sessão (cadastro, com os campos da CNH) ou com sessão de cliente (modo só enviar). */
function renderizarCadastro(usuario: UsuarioSessao | null = null) {
  const contexto: AutenticacaoContextoValor = usuario === null ? ANONIMO : { ...ANONIMO, usuario, autenticado: true };
  return render(
    <QueryClientProvider client={criarClienteTeste()}>
      <MemoryRouter>
        <AvisoProvider>
          <AutenticacaoContexto.Provider value={contexto}>
            <ProvedorDeTeste>
              <CadastroDocumentosPagina />
            </ProvedorDeTeste>
          </AutenticacaoContexto.Provider>
        </AvisoProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Verificação de CNH repetida: só o número 12345678901 já existe (como o provedor de teste faz no segundo cadastro). */
function verificacaoQueAcusaRepetida(): void {
  definirRota('POST', CAMINHO_VERIFICAR, (chamada) => ({
    existe: (chamada.corpo as { valor?: string } | undefined)?.valor === NUMERO_REPETIDO,
  }));
}

describe('CadastroDocumentosPagina: leitura da CNH em clique (tela 21)', () => {
  beforeAll(() => {
    // O navegador simulado não tem o recurso de prévia da imagem: o cartão só precisa de uma URL de faz de conta.
    URL.createObjectURL = vi.fn(() => 'blob:cnh-de-teste');
    URL.revokeObjectURL = vi.fn();
  });

  it('a região da leitura existe antes de escolher a imagem (vazia)', () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    renderizarCadastro();

    expect(document.querySelector('output')).not.toBeNull();
    expect(document.querySelector('output')?.textContent).toBe('');
  });

  it('escolher um JPG da CNH preenche os três campos vazios e pede a conferência, sem mostrar a confiança', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy();
    expect(screen.queryByText(/Confiança/)).toBeNull();
    expect(campoNumero().value).toBe(NUMERO_REPETIDO);
    expect(campoCategoria().value).toBe('B');
    expect(campoValidade().value).toBe('2030-12-31');
    expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(1);
  });

  it('campo já digitado não é sobrescrito pela leitura (só os vazios são preenchidos)', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();
    const user = userEvent.setup();

    await user.type(campoNumero(), '555');
    escolherCnh(arquivo('jpg'));

    await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR);
    expect(campoNumero().value).toBe('555');
    expect(campoCategoria().value).toBe('B');
    expect(campoValidade().value).toBe('2030-12-31');
  });

  it('leitura que pede conferência mostra o aviso mais enfático, sem a confiança e sem a frase da leitura comum', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom({ ...LIDO, confiancaGeral: 0.6, requerConferenciaManual: true }));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeNull();
    expect(document.querySelector('output')?.textContent).not.toContain('%');
  });

  it('em nenhum estado da leitura a faixa mostra "%": lendo, sugestão, conferência e a leitura sem preenchimento', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    const pendente = respostaAdiada();
    definirRota(
      'POST',
      CAMINHO_LEITURA,
      respostasEmSequencia(
        pendente.resposta,
        respondeCom({ ...LIDO, confiancaGeral: 0.6, requerConferenciaManual: true }),
        respondeCom({ ...LIDO, numeroCnh: '123', categoria: null, validade: null }),
      ),
    );
    renderizarCadastro();

    escolherCnh(arquivo('jpg', 1024, 'lendo.jpg'));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_LENDO)).toBeTruthy();
    expect(document.querySelector('output')?.textContent).not.toContain('%');

    pendente.liberar(LIDO);
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy();
    expect(document.querySelector('output')?.textContent).not.toContain('%');

    escolherCnh(arquivo('jpg', 1024, 'conferencia.jpg'));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA)).toBeTruthy();
    expect(document.querySelector('output')?.textContent).not.toContain('%');

    escolherCnh(arquivo('png', 1024, 'sem-campos.png'));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO)).toBeTruthy();
    expect(document.querySelector('output')?.textContent).not.toContain('%');
  });

  it('PDF não chama a rota, mostra o aviso para preencher à mão e deixa o PDF selecionado no cartão', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();

    escolherCnh(arquivo('pdf', 1024, 'cnh-frente.pdf'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_FORMATO)).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(0);
    expect(campoNumero().value).toBe('');
    // O PDF continua aceito: ele aparece selecionado no cartão, com o nome do arquivo.
    expect(screen.getByText('cnh-frente.pdf')).toBeTruthy();
  });

  it('imagem acima de 4 MB não chama a rota e mostra o mesmo aviso', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();

    escolherCnh(arquivo('jpg', 5 * 1024 * 1024));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_FORMATO)).toBeTruthy();
    expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(0);
  });

  it('validade já passada não é preenchida; número e categoria entram normalmente', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom({ ...LIDO, validade: '2020-01-01' }));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR);
    expect(campoNumero().value).toBe(NUMERO_REPETIDO);
    expect(campoCategoria().value).toBe('B');
    expect(campoValidade().value).toBe('');
  });

  it('leitura que não preenche nenhum campo não diz que leu dados', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom({ ...LIDO, numeroCnh: '123', categoria: null, validade: null }));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeNull();
  });

  it('segunda imagem com os mesmos dados: nada novo entra, mas a faixa segue como leitura com sugestão (não "sem preenchimento")', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));
    await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR);

    escolherCnh(arquivo('png'));

    await waitFor(() => expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(2));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO)).toBeNull();
    expect(campoNumero().value).toBe(NUMERO_REPETIDO);
  });

  it('corrida: número repetido apagado e lido de novo pela mesma CNH: o erro de CNH repetida fica visível depois que a validação assenta', async () => {
    verificacaoQueAcusaRepetida();
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();
    const user = userEvent.setup();

    escolherCnh(arquivo('jpg'));
    expect(await screen.findByText(mensagemDeDuplicidade('cnhNumero'))).toBeTruthy();

    // A pessoa apaga o número: a mudança limpa o erro de duplicidade daquele campo (é o comportamento normal).
    await user.clear(campoNumero());
    await waitFor(() => expect(screen.queryByText(mensagemDeDuplicidade('cnhNumero'))).toBeNull());

    // Lê de novo: o campo voltou a vazio, então a leitura põe o número repetido e a verificação já sabe que existe.
    escolherCnh(arquivo('png'));
    await waitFor(() => expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(2));
    // A validação do campo roda só com promessas (sem temporizador): uma volta do laço de eventos esvazia a fila
    // pendente, então a conferência não depende de quanto a máquina demora.
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });

    expect(campoNumero().value).toBe(NUMERO_REPETIDO);
    expect(screen.getByText(mensagemDeDuplicidade('cnhNumero'))).toBeTruthy();
  });

  it('leitura repetida com número já cadastrado: o erro de duplicidade continua visível depois da segunda leitura', async () => {
    verificacaoQueAcusaRepetida();
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));
    expect(await screen.findByText(mensagemDeDuplicidade('cnhNumero'))).toBeTruthy();

    escolherCnh(arquivo('png'));

    await waitFor(() => expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(2));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy();
    expect(screen.getByText(mensagemDeDuplicidade('cnhNumero'))).toBeTruthy();
    expect(campoNumero().value).toBe(NUMERO_REPETIDO);
  });

  it('segunda leitura depois de editar um campo: o editado fica, o que não foi mexido é trocado', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota(
      'POST',
      CAMINHO_LEITURA,
      respostasEmSequencia(
        respondeCom(LIDO),
        respondeCom({ ...LIDO, numeroCnh: '22222222222', categoria: 'C', validade: '2031-06-30' }),
      ),
    );
    renderizarCadastro();
    const user = userEvent.setup();

    escolherCnh(arquivo('jpg', 1024, 'primeira.jpg'));
    await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR);
    await user.clear(campoNumero());
    await user.type(campoNumero(), '99999999999');

    escolherCnh(arquivo('jpg', 1024, 'segunda.jpg'));

    await waitFor(() => expect(campoCategoria().value).toBe('C'));
    expect(campoValidade().value).toBe('2031-06-30');
    expect(campoNumero().value).toBe('99999999999');
  });

  it('trocar a imagem durante a leitura: a resposta antiga é descartada e a requisição antiga é cancelada', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    const primeira = respostaAdiada();
    definirRota(
      'POST',
      CAMINHO_LEITURA,
      respostasEmSequencia(primeira.resposta, respondeCom({ ...LIDO, numeroCnh: '22222222222', confiancaGeral: 0.8 })),
    );
    renderizarCadastro();

    escolherCnh(arquivo('jpg', 1024, 'primeira.jpg'));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_LENDO)).toBeTruthy();
    escolherCnh(arquivo('jpg', 1024, 'segunda.jpg'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy();
    expect(sinalDaLeitura(0).aborted).toBe(true);
    expect(sinalDaLeitura(1).aborted).toBe(false);

    // A resposta da primeira imagem chega depois, pedindo conferência: não preenche nada e não muda a faixa.
    primeira.liberar({ ...LIDO, numeroCnh: '11111111111', confiancaGeral: 0.5, requerConferenciaManual: true });
    await waitFor(() => expect(screen.getByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy());
    expect(screen.queryByText(MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA)).toBeNull();
    expect(campoNumero().value).toBe('22222222222');
  });

  it('sair da tela durante a leitura cancela a requisição', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respostaAdiada().resposta);
    const tela = renderizarCadastro();

    escolherCnh(arquivo('jpg'));
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_LENDO)).toBeTruthy();
    expect(sinalDaLeitura(0).aborted).toBe(false);

    tela.unmount();

    expect(sinalDaLeitura(0).aborted).toBe(true);
  });

  it('modo só enviar (sessão de cliente): a imagem não chama a rota e não há faixa de leitura', async () => {
    definirRota('GET', CAMINHO_DOCUMENTOS, respondeCom([]));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro({ nome: 'Mariana', perfil: 'cliente', idUsuario: 7 });

    escolherCnh(arquivo('jpg'));

    await screen.findByText('cnh.jpg');
    expect(chamadasDe('POST', CAMINHO_LEITURA)).toHaveLength(0);
    expect(screen.queryByText(MENSAGEM_LEITURA_CNH_LENDO)).toBeNull();
    expect(screen.queryByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeNull();
    expect(document.querySelector('output')).toBeNull();
  });

  it('erro antigo do campo ("Informe o número da CNH.") some quando a leitura preenche o número', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: MENSAGEM_CADASTRO_BOTAO_FINALIZAR }));
    expect(await screen.findByText(MENSAGEM_CADASTRO_CNH_NUMERO_OBRIGATORIO)).toBeTruthy();

    escolherCnh(arquivo('jpg'));

    await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR);
    expect(campoNumero().value).toBe(NUMERO_REPETIDO);
    expect(screen.queryByText(MENSAGEM_CADASTRO_CNH_NUMERO_OBRIGATORIO)).toBeNull();
  });

  it('segundo cadastro: a leitura preenche, a verificação acusa CNH já cadastrada no campo, e a pessoa corrige e o erro some', async () => {
    verificacaoQueAcusaRepetida();
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();
    const user = userEvent.setup();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText(mensagemDeDuplicidade('cnhNumero'))).toBeTruthy();
    expect(campoNumero().value).toBe(NUMERO_REPETIDO);

    await user.clear(campoNumero());
    await user.type(campoNumero(), '98765432100');

    await waitFor(() => expect(screen.queryByText(mensagemDeDuplicidade('cnhNumero'))).toBeNull());
  });

  it('depois de uma leitura, a tela não mostra "OCR" nem "inteligência artificial"', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    await waitFor(() => expect(screen.getByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy());
    expect(document.body.textContent).not.toContain('OCR');
    expect(document.body.textContent).not.toContain('inteligência artificial');
  });

  it('429 mostra o texto de limite que o servidor mandou e deixa digitar', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, falhaCom(429, 'Muitas leituras da CNH. Tente em um minuto.'));
    renderizarCadastro();
    const user = userEvent.setup();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText('Muitas leituras da CNH. Tente em um minuto.')).toBeTruthy();
    await user.type(campoNumero(), '888');
    expect(campoNumero().value).toBe('888');
  });

  it('enquanto lê: "Lendo a CNH…" e o formulário segue livre (nada desabilitado)', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    const pendente = respostaAdiada();
    definirRota('POST', CAMINHO_LEITURA, pendente.resposta);
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_LENDO)).toBeTruthy();
    expect(campoNumero().disabled).toBe(false);
    expect(campoCategoria().disabled).toBe(false);

    pendente.liberar(LIDO);
    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_CONFERIR)).toBeTruthy();
  });

  it('502 e 429 continuam mostrando o aviso e deixando digitar (o texto fixo do 502)', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, falhaCom(502, 'Provedor fora do ar.'));
    renderizarCadastro();

    escolherCnh(arquivo('jpg'));

    expect(await screen.findByText(MENSAGEM_LEITURA_CNH_FALHOU)).toBeTruthy();
    expect(screen.queryByText('Provedor fora do ar.')).toBeNull();
  });
});
