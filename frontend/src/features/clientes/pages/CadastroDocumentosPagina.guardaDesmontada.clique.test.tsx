// @vitest-environment jsdom
import { useState, type ReactNode } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { CadastroContexto, type CadastroContextoValor } from '@/features/clientes/cadastro/ContextoCadastro';
import type { DadosPessoaisCadastro } from '@/features/clientes/cadastro/esquemaCadastro';
import CadastroDocumentosPagina from '@/features/clientes/pages/CadastroDocumentosPagina';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { ArquivosDocumento } from '@/lib/documentosCliente';
import { MENSAGEM_CADASTRO_ROTULO_CNH_NUMERO } from '@/lib/mensagensCadastro';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';

// Só este arquivo segura o `trigger` do formulário. Ele fica preso enquanto o teste quer, e é liberado
// depois que a tela já saiu. Os outros arquivos de teste usam o react-hook-form de verdade.
const controle = vi.hoisted(() => ({
  segurar: false,
  liberar: null as (() => void) | null,
}));

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

vi.mock('react-hook-form', async (importOriginal) => {
  const real = await importOriginal<typeof import('react-hook-form')>();
  return {
    ...real,
    useForm: (...args: Parameters<typeof real.useForm>) => {
      const form = real.useForm(...args);
      const trigger = ((...alvo: Parameters<typeof form.trigger>) => {
        if (!controle.segurar) return form.trigger(...alvo);
        return new Promise<boolean>((resolver) => {
          controle.liberar = () => resolver(form.trigger(...alvo));
        });
      }) as typeof form.trigger;
      return { ...form, trigger };
    },
  };
});

const CAMINHO_LEITURA = '/api/clientes/leitura-cnh';
const CAMINHO_VERIFICAR = '/api/clientes/verificar-cadastro';
const NUMERO_CNH = '12345678901';

const DADOS: DadosPessoaisCadastro = {
  nome: 'Mariana Carvalho Souza',
  cpf: '529.982.247-25',
  dataNascimento: '1992-08-14',
  email: 'mariana@email.com',
  telefone: '(11) 98765-4321',
};

const LIDO: RespostaLeituraCnh = {
  numeroCnh: NUMERO_CNH,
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

/** JPG válido (assinatura nos primeiros bytes), para o navegador simulado aceitar a imagem. */
function jpg(): File {
  const bytes = new Uint8Array(1024);
  bytes.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  return new File([bytes], 'cnh.jpg', { type: 'image/jpeg' });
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
    validadeCnhSugerida: false,
    salvarValidadeCnhSugerida: () => undefined,
    definirErrosServidor: () => undefined,
    removerErrosServidor: () => undefined,
  };
  return <CadastroContexto.Provider value={valor}>{children}</CadastroContexto.Provider>;
}

function renderizarCadastro() {
  const contexto: AutenticacaoContextoValor = ANONIMO;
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

describe('CadastroDocumentosPagina: a verificação da CNH não roda depois que a tela saiu', () => {
  beforeAll(() => {
    // O navegador simulado não tem o recurso de prévia da imagem: o cartão só precisa de uma URL de faz de conta.
    URL.createObjectURL = vi.fn(() => 'blob:cnh-de-teste');
    URL.revokeObjectURL = vi.fn();
  });

  it('tela desmontada enquanto a validação do número está presa: nenhuma verificação da CNH é chamada depois', async () => {
    definirRota('POST', CAMINHO_VERIFICAR, respondeCom({ existe: false }));
    definirRota('POST', CAMINHO_LEITURA, respondeCom(LIDO));
    controle.segurar = true;
    controle.liberar = null;
    try {
      const tela = renderizarCadastro();

      escolherCnh(jpg());
      await waitFor(() => expect(campoNumero().value).toBe(NUMERO_CNH));
      // A validação do número ficou presa: a página já pediu o trigger e ele ainda não respondeu.
      expect(controle.liberar).not.toBeNull();
      const verificacoesAntes = chamadasDe('POST', CAMINHO_VERIFICAR).length;
      expect(verificacoesAntes).toBe(0);

      tela.unmount();
      await act(async () => {
        controle.liberar?.();
        // Só promessas no caminho: uma volta do laço de eventos basta para a cadeia terminar.
        await new Promise((resolver) => setTimeout(resolver, 0));
      });

      expect(chamadasDe('POST', CAMINHO_VERIFICAR)).toHaveLength(verificacoesAntes);
    } finally {
      controle.segurar = false;
      controle.liberar = null;
    }
  });
});
