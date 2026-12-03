// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaProposta, PaginaCompras } from '@/types/plataformaCompras';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const ROTA_PROPOSTAS = '/back-office/plataforma/vendas/propostas';

const LINHA: LinhaProposta = {
  idPropostaCompra: 5,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'ENVIADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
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
        {MENSAGEM_COMPRAS_MENU_VENDAS}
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

/** Monta a tela de propostas dentro de StrictMode, com o endereço dado. Registra cada leitura do endereço e da chave. */
function renderizarPropostasEstrito(rota: string) {
  definirRota('GET', CAMINHO_PROPOSTAS, (chamada) => {
    const pagina = (chamada.parametros as { pagina?: number } | undefined)?.pagina ?? 1;
    const resposta: PaginaCompras<LinhaProposta> = {
      itens: [LINHA],
      total: 1,
      pagina,
      tamanhoPagina: 20,
      limiteAtingido: false,
      de: null,
      ate: null,
    };
    return resposta;
  });
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
  const registros: Registro[] = [];
  renderizarComoFuncionario(
    <StrictMode>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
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

describe('Propostas em modo estrito: a correção do endereço termina no endereço certo e não gera mudanças depois', () => {
  it('?pagina=9 sai do endereço e a contagem de mudanças de location.key não cresce em 50 ms', async () => {
    const tela = renderizarPropostasEstrito(`${ROTA_PROPOSTAS}?pagina=9`);

    await waitFor(() => expect(tela.buscaAtual()).toBe(''));
    await esperarMs(50);
    const antes = tela.mudancasDeChave();
    await esperarMs(50);

    expect(tela.buscaAtual()).toBe('');
    expect(tela.mudancasDeChave()).toBe(antes);
    expect(antes).toBeGreaterThanOrEqual(1);
    expect(antes).toBeLessThanOrEqual(2);
  });

  it('?proposta=abc sai do endereço e a contagem de mudanças de location.key não cresce em 50 ms', async () => {
    const tela = renderizarPropostasEstrito(`${ROTA_PROPOSTAS}?proposta=abc`);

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
    const tela = renderizarPropostasEstrito(`${ROTA_PROPOSTAS}?locadora=007`);

    await waitFor(() => expect(tela.buscaAtual()).toBe(''));
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_PROPOSTAS).length).toBeGreaterThan(0));
    await esperarMs(50);
    const antes = tela.mudancasDeChave();
    await esperarMs(50);

    expect(tela.buscaAtual()).toBe('');
    expect(tela.mudancasDeChave()).toBe(antes);
    expect(antes).toBeGreaterThanOrEqual(1);
    expect(antes).toBeLessThanOrEqual(2);
    const idsDosPedidos = chamadasDe('GET', CAMINHO_PROPOSTAS).map((chamada) => (chamada.parametros as { idLocadora?: number }).idLocadora);
    expect(idsDosPedidos.every((id) => id === undefined)).toBe(true);
  });
});
