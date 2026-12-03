// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { MENSAGEM_LOCADORAS_VAZIO } from '@/lib/mensagens';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import { ESTADO_ORIGEM_VISAO } from '@/features/plataforma/visao-geral/visaoGeralParametros';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const ROTA_ORIGEM_VISAO = '/back-office/visao-geral-teste';

describe('LocadorasPlataformaPagina em clique: entrada pela visão geral', () => {
  it('chegando pelo link "Ver locadoras" (state origemVisao), o foco vai ao título da página', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    renderizarComoFuncionario(
      <Routes>
        <Route
          path={ROTA_ORIGEM_VISAO}
          element={<Navigate to={CAMINHOS.plataformaLocadoras} state={ESTADO_ORIGEM_VISAO} replace />}
        />
        <Route path={CAMINHOS.plataformaLocadoras} element={<LocadorasPlataformaPagina />} />
      </Routes>,
      { rota: ROTA_ORIGEM_VISAO },
    );

    const titulo = await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(document.activeElement).toBe(titulo));
  });

  it('entrando direto pela rota, sem o estado da visão, o foco NÃO vai ao título (controle)', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />, { rota: CAMINHOS.plataformaLocadoras });

    // Espera a lista carregar: sem isto, o teste passaria enquanto a página ainda estivesse carregando.
    await screen.findByText(MENSAGEM_LOCADORAS_VAZIO);
    expect(document.activeElement).not.toBe(screen.getByRole('heading', { level: 1 }));
  });
});
