// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, type RouteObject } from 'react-router-dom';
import type { ReactElement } from 'react';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_ABA_PROPOSTAS, MENSAGEM_COMPRAS_ABA_VENDAS } from '@/lib/mensagens';
import { rotas } from '@/routes/rotas';
import { CAMINHOS } from '@/routes/caminhos';
import LayoutVendasPlataforma from './LayoutVendasPlataforma';

function acharRota(lista: readonly RouteObject[], caminho: string): RouteObject | undefined {
  for (const rota of lista) {
    if (rota.path === caminho) return rota;
    if (rota.children) {
      const achada = acharRota(rota.children, caminho);
      if (achada) return achada;
    }
  }
  return undefined;
}

function renderizarLayout(rota: string) {
  return renderizarComoFuncionario(
    <Routes>
      <Route element={<LayoutVendasPlataforma />}>
        <Route path={CAMINHOS.plataformaVendasSeminovos} element={<p>conteudo das vendas</p>} />
        <Route path={CAMINHOS.plataformaVendasPropostas} element={<p>conteudo das propostas</p>} />
      </Route>
    </Routes>,
    { rota },
  );
}

describe('/vendas sem aba: cai na primeira aba', () => {
  it('a rota de /vendas redireciona para a aba de vendas (seminovos)', () => {
    const rotaPai = acharRota(rotas, CAMINHOS.plataformaVendas);
    expect(rotaPai).toBeDefined();
    const elemento = rotaPai?.element as ReactElement<{ to: string }>;
    expect(elemento.props.to).toBe(CAMINHOS.plataformaVendasSeminovos);
  });
});

describe('abas de vendas: aria-current', () => {
  it('a aba atual leva aria-current="page"; a outra não leva', () => {
    renderizarLayout(CAMINHOS.plataformaVendasSeminovos);
    expect(screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_VENDAS }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_PROPOSTAS }).getAttribute('aria-current')).toBeNull();
  });

  it('trocar de aba move o aria-current para a aba de propostas', async () => {
    renderizarLayout(CAMINHOS.plataformaVendasSeminovos);
    const user = userEvent.setup();
    await user.click(screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_PROPOSTAS }));
    expect(await screen.findByText('conteudo das propostas')).toBeTruthy();
    expect(screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_PROPOSTAS }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_VENDAS }).getAttribute('aria-current')).toBeNull();
  });
});
