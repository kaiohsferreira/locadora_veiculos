// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';
import { Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const LINHA: LinhaReserva = {
  idReserva: 7,
  codigo: 'AV-00007',
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  nomeCategoria: 'Econômico',
  dataReserva: '2026-11-01T09:00:00',
  dataRetiradaPrevista: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  diarias: 3,
  situacao: 'CONFIRMADA',
  valorEstimado: 450,
};

function Casca() {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

function Localizacao({ aoMudar }: { aoMudar: (busca: string, tipo: string, chave: string) => void }) {
  const local = useLocation();
  aoMudar(local.search, useNavigationType(), local.key);
  return null;
}

describe('Reservas: página acima da máxima sai do endereço numa troca só', () => {
  it('?pagina=7 vira endereço sem pagina, com replace e no máximo 2 pedidos', async () => {
    definirRota('GET', CAMINHO_RESERVAS, (chamada) => {
      const numero = (chamada.parametros as { pagina?: number } | undefined)?.pagina ?? 1;
      const pagina: PaginaCompras<LinhaReserva> = {
        itens: [LINHA],
        total: 45,
        pagina: numero,
        tamanhoPagina: 20,
        limiteAtingido: false,
        de: null,
        ate: null,
      };
      return pagina;
    });
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    const sonda = { busca: '', tipo: '', chaves: [] as string[] };
    renderizarComoFuncionario(
      <>
        <Routes>
          <Route element={<Casca />}>
            <Route path="*" element={<ReservasPlataformaPagina />} />
          </Route>
        </Routes>
        <Localizacao
          aoMudar={(busca, tipo, chave) => {
            sonda.busca = busca;
            sonda.tipo = tipo;
            if (sonda.chaves[sonda.chaves.length - 1] !== chave) sonda.chaves.push(chave);
          }}
        />
      </>,
      { rota: '/back-office/plataforma/alugueis/reservas?pagina=7' },
    );

    await waitFor(() => expect(sonda.busca).not.toContain('pagina='));
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 50));
    });
    expect(sonda.busca).not.toContain('pagina=');
    expect(sonda.tipo).toBe('REPLACE');
    expect(sonda.chaves.length - 1).toBe(1);
  });
});
