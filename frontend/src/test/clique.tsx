/**
 * Auxiliar dos testes de clique (`*.clique.test.tsx`). Não é usado pelos testes de renderização comuns.
 *
 * - `renderizarComoFuncionario`: monta a tela com QueryClient sem novas tentativas, MemoryRouter, AvisoProvider e um
 *   contexto de autenticação com o cargo pedido (padrão: ADMINISTRADOR). Devolve o caminho atual da navegação.
 * - Limpeza manual: o `afterEach` deste módulo desmonta a tela, esvazia a API de mentira e limpa os QueryClients.
 * - `<dialog>`: se o navegador simulado não tiver `showModal` e `close`, este módulo instala uma versão mínima.
 */
import type { ReactElement } from 'react';
import { afterEach } from 'vitest';
import { cleanup, render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import { limparApiDeMentira } from '@/test/apiDeMentira';
import { SondaRota } from '@/test/SondaRota';

/** Garante `showModal`, `close` e `open` no `<dialog>`, só quando o navegador simulado não os tem. */
function garantirDialogoNativo(): void {
  if (typeof HTMLDialogElement === 'undefined') return;
  const proto = HTMLDialogElement.prototype;
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function showModal(this: HTMLDialogElement): void {
      this.setAttribute('open', '');
    };
  }
  if (typeof proto.close !== 'function') {
    proto.close = function close(this: HTMLDialogElement): void {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
  if (!('open' in proto)) {
    Object.defineProperty(proto, 'open', {
      configurable: true,
      get(this: HTMLDialogElement): boolean {
        return this.hasAttribute('open');
      },
      set(this: HTMLDialogElement, valor: boolean) {
        if (valor) this.setAttribute('open', '');
        else this.removeAttribute('open');
      },
    });
  }
}

garantirDialogoNativo();

const clientes: QueryClient[] = [];

/** QueryClient de teste: sem novas tentativas, para o erro aparecer na primeira vez. */
export function criarClienteTeste(): QueryClient {
  const cliente = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  clientes.push(cliente);
  return cliente;
}

export interface OpcoesRenderizacao {
  /** Cargo do funcionário da sessão de teste. Padrão: ADMINISTRADOR. */
  cargo?: CargoFuncionario;
  /** Caminho inicial da navegação (ex.: '/back-office/seguros/sinistros/7'). */
  rota?: string;
  /** Padrão de rota quando a tela lê parâmetros (ex.: '/back-office/seguros/sinistros/:sinistroId'). */
  padraoRota?: string;
  /** QueryClient já existente (para o teste guardar o cache entre renderizações). */
  cliente?: QueryClient;
}

export interface ResultadoRenderizacao extends RenderResult {
  cliente: QueryClient;
  /** Caminho atual da navegação (lido depois de cada mudança de rota). */
  caminhoAtual: () => string;
}

/** Monta a tela como um funcionário com o cargo pedido. Use `userEvent.setup()` por cima para os cliques. */
export function renderizarComoFuncionario(ui: ReactElement, opcoes: OpcoesRenderizacao = {}): ResultadoRenderizacao {
  const cliente = opcoes.cliente ?? criarClienteTeste();
  const rotaInicial = opcoes.rota ?? '/';
  const sonda = { caminho: rotaInicial };
  const usuario: UsuarioSessao = { nome: 'Teste', perfil: 'funcionario', cargo: opcoes.cargo ?? 'ADMINISTRADOR' };
  const autenticacao: AutenticacaoContextoValor = {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
  const conteudo = opcoes.padraoRota ? (
    <Routes>
      <Route path={opcoes.padraoRota} element={ui} />
    </Routes>
  ) : (
    ui
  );
  const resultado = render(
    <QueryClientProvider client={cliente}>
      <AvisoProvider>
        <AutenticacaoContexto.Provider value={autenticacao}>
          <MemoryRouter initialEntries={[rotaInicial]}>
            <SondaRota
              aoMudar={(caminho) => {
                sonda.caminho = caminho;
              }}
            />
            {conteudo}
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </AvisoProvider>
    </QueryClientProvider>,
  );
  return { ...resultado, cliente, caminhoAtual: () => sonda.caminho };
}

/**
 * Observa o clique sem deixar o jsdom navegar: ouvinte na window, na fase de bolha (roda depois do React). Guarda se o
 * clique já vinha cancelado (defaultPrevented) e só então cancela. Antes de qualquer clique a leitura é undefined; quem
 * chama tira o ouvinte com `parar()` no afterEach.
 */
export function observarCliqueCancelado(): { lerCancelado: () => boolean | undefined; parar: () => void } {
  let cancelado: boolean | undefined;
  const ouvinte = (evento: Event): void => {
    cancelado = evento.defaultPrevented;
    evento.preventDefault();
  };
  window.addEventListener('click', ouvinte);
  return {
    lerCancelado: () => cancelado,
    parar: () => window.removeEventListener('click', ouvinte),
  };
}

afterEach(() => {
  cleanup();
  limparApiDeMentira();
  for (const cliente of clientes.splice(0)) cliente.clear();
});
