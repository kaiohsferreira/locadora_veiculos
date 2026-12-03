// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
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

interface Registro {
  chave: string;
  busca: string;
}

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

function Localizacao({ aoMudar }: { aoMudar: (registro: Registro) => void }) {
  const local = useLocation();
  aoMudar({ chave: local.key, busca: local.search });
  return null;
}

/** Monta a tela de reservas dentro de StrictMode, com o endereço dado. Registra cada leitura do endereço e da chave. */
function renderizarReservasEstrito(rota: string) {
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
  const registros: Registro[] = [];
  renderizarComoFuncionario(
    <StrictMode>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>
      <Localizacao aoMudar={(registro) => registros.push(registro)} />
    </StrictMode>,
    { rota },
  );
  return {
    buscaAtual: () => registros[registros.length - 1]?.busca ?? '',
    mudancasDeChave: () => {
      let mudancas = 0;
      for (let indice = 1; indice < registros.length; indice++) {
        if (registros[indice].chave !== registros[indice - 1].chave) mudancas++;
      }
      return mudancas;
    },
  };
}

async function esperarMs(ms: number): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, ms));
  });
}

describe('Reservas em modo estrito: a correção do endereço termina no endereço certo e não gera mudanças depois', () => {
  it('?pagina=9 sai do endereço e a contagem de mudanças de location.key não cresce em 50 ms', async () => {
    const tela = renderizarReservasEstrito(`${ROTA_RESERVAS}?pagina=9`);

    await waitFor(() => expect(tela.buscaAtual()).toBe(''));
    await esperarMs(50);
    const antes = tela.mudancasDeChave();
    await esperarMs(50);

    expect(tela.buscaAtual()).toBe('');
    expect(tela.mudancasDeChave()).toBe(antes);
    expect(antes).toBeGreaterThanOrEqual(1);
    expect(antes).toBeLessThanOrEqual(2);
  });

  it('?reserva=abc sai do endereço e a contagem de mudanças de location.key não cresce em 50 ms', async () => {
    const tela = renderizarReservasEstrito(`${ROTA_RESERVAS}?reserva=abc`);

    await waitFor(() => expect(tela.buscaAtual()).toBe(''));
    await esperarMs(50);
    const antes = tela.mudancasDeChave();
    await esperarMs(50);

    expect(tela.buscaAtual()).toBe('');
    expect(tela.mudancasDeChave()).toBe(antes);
    expect(antes).toBeGreaterThanOrEqual(1);
    expect(antes).toBeLessThanOrEqual(2);
  });

  it('?locadora=007 sai do endereço, não muda de novo depois de 50 ms, e nenhum pedido sai com idLocadora', async () => {
    const tela = renderizarReservasEstrito(`${ROTA_RESERVAS}?locadora=007`);

    await waitFor(() => expect(tela.buscaAtual()).toBe(''));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_RESERVAS).length).toBeGreaterThan(0));
    await esperarMs(50);
    const antes = tela.mudancasDeChave();
    await esperarMs(50);

    expect(tela.buscaAtual()).toBe('');
    expect(tela.mudancasDeChave()).toBe(antes);
    expect(antes).toBeGreaterThanOrEqual(1);
    expect(antes).toBeLessThanOrEqual(2);
    const idsDosPedidos = chamadasDe('GET', CAMINHO_RESERVAS).map((chamada) => (chamada.parametros as { idLocadora?: number }).idLocadora);
    expect(idsDosPedidos.every((id) => id === undefined)).toBe(true);
  });
});
