// @vitest-environment jsdom
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { CAMINHOS } from '@/routes/caminhos';
import { FiltrosDisponibilidade } from './FiltrosDisponibilidade';
import { BUSCA_VAZIA, type ErrosBusca } from './parametrosBusca';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** Painel de filtros: o botão "Filtros" (só no celular) controla o painel pelo `aria-controls`. */
function botaoFiltros(): HTMLElement {
  return screen.getByRole('button', { name: texto.tituloFiltros });
}

/** O painel de filtros é o elemento que o botão "Filtros" controla. Aberto: sem a classe `hidden`. */
function painelDo(botao: HTMLElement): HTMLElement {
  const id = botao.getAttribute('aria-controls');
  if (id === null) throw new Error('O botão Filtros não aponta para um painel.');
  const painel = document.getElementById(id);
  if (painel === null) throw new Error('O painel de filtros não está no documento.');
  return painel;
}

function renderizarPainel(aoAplicar: () => boolean, erros: ErrosBusca = {}) {
  definirRota('GET', '/api/categorias', respondeCom({ itens: [], total: 0 }));
  return renderizarComoFuncionario(
    <FiltrosDisponibilidade
      rascunho={BUSCA_VAZIA}
      erros={erros}
      aoAlterar={() => undefined}
      aoLimpar={() => undefined}
      aoAplicar={aoAplicar}
    />,
    { cargo: 'ADMINISTRADOR', rota: CAMINHOS.resultadosBusca },
  );
}

/** Monta o painel e deixa o erro de filtro chegar depois da montagem (botão de teste "Chegar erro de filtro"). */
function MontagemComErroDepois({ aoAplicar }: { aoAplicar: () => boolean }) {
  const [comErro, definirComErro] = useState(false);
  return (
    <>
      <button type="button" onClick={() => definirComErro(true)}>
        Chegar erro de filtro
      </button>
      <FiltrosDisponibilidade
        rascunho={BUSCA_VAZIA}
        erros={comErro ? { valorDiariaMin: 'Informe um valor válido.' } : {}}
        aoAlterar={() => undefined}
        aoLimpar={() => undefined}
        aoAplicar={aoAplicar}
      />
    </>
  );
}

describe('FiltrosDisponibilidade (painel recolhível do celular) em clique', () => {
  it('o botão Filtros abre o painel', async () => {
    renderizarPainel(() => true);
    const user = userEvent.setup();
    const botao = botaoFiltros();
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(painelDo(botao).classList.contains('hidden')).toBe(true);

    await user.click(botao);

    expect(botao.getAttribute('aria-expanded')).toBe('true');
    expect(painelDo(botao).classList.contains('hidden')).toBe(false);
  });

  it('"Aplicar filtros" com erro de validação: o painel fica aberto e o foco não volta ao botão Filtros', async () => {
    const aoAplicar = vi.fn(() => false);
    renderizarPainel(aoAplicar);
    const user = userEvent.setup();
    const botao = botaoFiltros();
    await user.click(botao);

    await user.click(screen.getByRole('button', { name: texto.aplicarFiltros }));

    expect(aoAplicar).toHaveBeenCalledTimes(1);
    expect(botao.getAttribute('aria-expanded')).toBe('true');
    expect(painelDo(botao).classList.contains('hidden')).toBe(false);
    // Com erro, o foco fica no próprio botão "Aplicar filtros" (onde o usuário clicou), e não volta ao botão "Filtros".
    expect(document.activeElement).toBe(screen.getByRole('button', { name: texto.aplicarFiltros }));
    expect(document.activeElement).not.toBe(botao);
  });

  it('"Aplicar filtros" sem erro: o painel fecha e o foco volta ao botão Filtros', async () => {
    const aoAplicar = vi.fn(() => true);
    renderizarPainel(aoAplicar);
    const user = userEvent.setup();
    const botao = botaoFiltros();
    await user.click(botao);

    await user.click(screen.getByRole('button', { name: texto.aplicarFiltros }));

    expect(aoAplicar).toHaveBeenCalledTimes(1);
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(painelDo(botao).classList.contains('hidden')).toBe(true);
    expect(document.activeElement).toBe(botao);
  });

  it('um erro de filtro que chega depois da montagem abre o painel sozinho', async () => {
    definirRota('GET', '/api/categorias', respondeCom({ itens: [], total: 0 }));
    renderizarComoFuncionario(<MontagemComErroDepois aoAplicar={() => true} />, {
      cargo: 'ADMINISTRADOR',
      rota: CAMINHOS.resultadosBusca,
    });
    const user = userEvent.setup();
    expect(botaoFiltros().getAttribute('aria-expanded')).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Chegar erro de filtro' }));

    expect(botaoFiltros().getAttribute('aria-expanded')).toBe('true');
    expect(painelDo(botaoFiltros()).classList.contains('hidden')).toBe(false);
  });
});
