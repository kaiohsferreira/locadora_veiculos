// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';
import { Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const ROTA_RESERVAS = '/back-office/plataforma/alugueis/reservas';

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

function Localizacao({ aoMudar }: { aoMudar: (busca: string, voltar: () => void) => void }) {
  const navegar = useNavigate();
  aoMudar(useLocation().search, () => navegar(-1));
  return null;
}

/** Monta a tela de reservas com o endereço dado e devolve a leitura do endereço atual. */
function renderizarReservas(rota: string) {
  definirRota('GET', CAMINHO_RESERVAS, (chamada) => {
    const pagina = (chamada.parametros as { pagina?: number } | undefined)?.pagina ?? 1;
    const resposta: PaginaCompras<LinhaReserva> = {
      itens: [LINHA],
      total: 45,
      pagina,
      tamanhoPagina: 20,
      limiteAtingido: false,
      de: null,
      ate: null,
    };
    return resposta;
  });
  definirRota('GET', `${CAMINHO_RESERVAS}/7`, respondeCom(LINHA));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
  const sonda = { busca: '', historico: [] as string[], voltar: (): void => undefined };
  renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca, voltar) => {
          sonda.busca = busca;
          sonda.historico.push(busca);
          sonda.voltar = voltar;
        }}
      />
    </>,
    { rota },
  );
  return {
    busca: () => sonda.busca,
    historico: () => sonda.historico,
    voltar: () => sonda.voltar(),
  };
}

async function esperarRespostas(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

describe('Reservas: número inválido no endereço some sem pedido de detalhe', () => {
  it('?reserva=007 some do endereço e nenhum detalhe é pedido', async () => {
    const tela = renderizarReservas(`${ROTA_RESERVAS}?reserva=007`);

    await waitFor(() => expect(tela.busca()).not.toContain('reserva='));
    await esperarRespostas();
    expect(chamadasDe('GET', `${CAMINHO_RESERVAS}/7`)).toHaveLength(0);
    expect(chamadasDe('GET', `${CAMINHO_RESERVAS}/007`)).toHaveLength(0);
  });

  it('?pagina=05 vira página 1, e nenhum pedido sai com página 5', async () => {
    const tela = renderizarReservas(`${ROTA_RESERVAS}?pagina=05`);

    await waitFor(() => expect(tela.busca()).not.toContain('pagina='));
    await esperarRespostas();
    const paginas = chamadasDe('GET', CAMINHO_RESERVAS).map((chamada) => (chamada.parametros as { pagina?: number }).pagina);
    expect(paginas.length).toBeGreaterThan(0);
    expect(paginas.every((pagina) => pagina === 1)).toBe(true);
  });

  it('a correção de ?reserva=007 troca a entrada (replace): voltar no histórico não traz o número inválido de volta', async () => {
    const tela = renderizarReservas(`${ROTA_RESERVAS}?reserva=007`);
    await waitFor(() => expect(tela.busca()).not.toContain('reserva='));
    await esperarRespostas();

    const marca = tela.historico().length;
    act(() => tela.voltar());
    await esperarRespostas();
    expect(tela.historico().slice(marca).filter((busca) => busca.includes('reserva=007'))).toEqual([]);
  });
});
