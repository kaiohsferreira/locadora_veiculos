// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate, type NavigateFunction } from 'react-router-dom';
import { criarClienteTeste } from '@/test/clique';
import type { CadastroContextoValor } from './ContextoCadastro';
import { ProvedorCadastro } from './ProvedorCadastro';
import { useCadastroEtapas } from './useCadastroEtapas';

/** O que o consumidor viu por último, para o teste ler sem depender de renderização. */
interface Registro {
  valor: CadastroContextoValor | null;
  navegar: NavigateFunction | null;
  renderizacoes: number;
}

/** Consumidor do contexto real: é desmontado e montado de novo quando a rota muda, o provedor fica. */
function Consumidor({
  aoRenderizar,
}: {
  aoRenderizar: (valor: CadastroContextoValor, navegar: NavigateFunction) => void;
}) {
  const valor = useCadastroEtapas();
  const navegar = useNavigate();
  aoRenderizar(valor, navegar);
  return null;
}

function renderizarProvedor(registro: Registro) {
  const aoRenderizar = (valor: CadastroContextoValor, navegar: NavigateFunction) => {
    registro.valor = valor;
    registro.navegar = navegar;
    registro.renderizacoes += 1;
  };
  return render(
    <QueryClientProvider client={criarClienteTeste()}>
      <MemoryRouter initialEntries={['/cadastro']}>
        <Routes>
          <Route element={<ProvedorCadastro />}>
            <Route path="/cadastro" element={<Consumidor aoRenderizar={aoRenderizar} />} />
            <Route path="/outra" element={<p>Outra tela</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Valor do contexto no último render do consumidor (falha se ele ainda não renderizou). */
function valorAtual(registro: Registro): CadastroContextoValor {
  if (registro.valor === null) throw new Error('O consumidor ainda não renderizou.');
  return registro.valor;
}

function navegarPara(registro: Registro, caminho: string): void {
  if (registro.navegar === null) throw new Error('O consumidor ainda não renderizou.');
  registro.navegar(caminho);
}

describe('ProvedorCadastro (real): marca da validade sugerida', () => {
  afterEach(() => {
    cleanup();
  });

  it('a marca gravada continua quando o consumidor sai da tela e volta, dentro do mesmo provedor', () => {
    const registro: Registro = { valor: null, navegar: null, renderizacoes: 0 };
    const tela = renderizarProvedor(registro);
    expect(valorAtual(registro).validadeCnhSugerida).toBe(false);

    act(() => valorAtual(registro).salvarValidadeCnhSugerida(true));
    expect(valorAtual(registro).validadeCnhSugerida).toBe(true);

    act(() => navegarPara(registro, '/outra'));
    expect(screen.getByText('Outra tela')).toBeTruthy();

    act(() => navegarPara(registro, '/cadastro'));
    expect(valorAtual(registro).validadeCnhSugerida).toBe(true);
    tela.unmount();
  });

  it('a função salvarValidadeCnhSugerida é a mesma entre renderizações', () => {
    const registro: Registro = { valor: null, navegar: null, renderizacoes: 0 };
    const tela = renderizarProvedor(registro);
    const primeira = valorAtual(registro).salvarValidadeCnhSugerida;

    act(() => valorAtual(registro).salvarValidadeCnhSugerida(true));
    expect(valorAtual(registro).salvarValidadeCnhSugerida).toBe(primeira);

    act(() => valorAtual(registro).salvarValidadeCnhSugerida(false));
    expect(valorAtual(registro).salvarValidadeCnhSugerida).toBe(primeira);
    tela.unmount();
  });

  it('gravar o mesmo valor de novo não provoca nova renderização', () => {
    const registro: Registro = { valor: null, navegar: null, renderizacoes: 0 };
    const tela = renderizarProvedor(registro);

    act(() => valorAtual(registro).salvarValidadeCnhSugerida(true));
    const depoisDoPrimeiro = registro.renderizacoes;

    act(() => valorAtual(registro).salvarValidadeCnhSugerida(true));
    expect(registro.renderizacoes).toBe(depoisDoPrimeiro);
    tela.unmount();
  });
});
