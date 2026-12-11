// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_PLATAFORMA_TITULO_LOCADORAS } from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { LocadoraPlataforma } from '@/types/plataformaLocadoras';
import LocadorasPlataformaPagina from './LocadorasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const CAMINHO_VISAO_GERAL = '/api/plataforma/visao-geral';

const ATLAS: LocadoraPlataforma = {
  idEmpresa: 1,
  nomeFantasia: 'Atlas Locadora',
  razaoSocial: 'Atlas Veículos Ltda',
  cnpj: '12.345.678/0001-90',
  cidade: 'Campinas',
  uf: 'SP',
  ativo: true,
  dataCadastro: '01/11/2026 14:32',
  totalVeiculos: 12,
  totalFuncionariosAtivos: 4,
};

const LISTA: Pagina<LocadoraPlataforma> = { itens: [ATLAS], total: 1, pagina: 1, tamanhoPagina: 20 };

/** Bloco "Agora" da visão geral: só os campos que a tela de locadoras lê (o restante não entra no teste). */
function visaoAgora(locadorasAtivas: number, locadorasDesativadas: number): { agora: Record<string, number> } {
  return { agora: { locadorasAtivas, locadorasDesativadas } };
}

/** Texto do cabeçalho ao lado do total: "locadoras, 12 ativas" ou "locadora, 1 ativa" (não casa com o filtro "Desativadas"). */
const TEXTO_CABECALHO = /^locadoras?, \d+ ativas?$/;

/** Contagem do cabeçalho: o número em destaque é o irmão anterior do texto "locadora(s), N ativa(s)". */
async function contagemDoCabecalho(textoContagem: string): Promise<string | null> {
  const texto = await screen.findByText(textoContagem);
  return texto.previousElementSibling?.textContent ?? null;
}

describe('cabeçalho de locadoras: total da plataforma e ativas', () => {
  it('mostra o total (ativas mais desativadas) e as ativas, com o texto no plural', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respondeCom(visaoAgora(12, 2)));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_LOCADORAS })).toBeTruthy();
    expect(await contagemDoCabecalho('locadoras, 12 ativas')).toBe('14');
  });

  it('singular com uma locadora e uma ativa: "1 locadora, 1 ativa"', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respondeCom(visaoAgora(1, 0)));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await contagemDoCabecalho('locadora, 1 ativa')).toBe('1');
  });

  it('zero locadoras: "0" e "locadoras, 0 ativas" (sem singular)', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }));
    definirRota('GET', CAMINHO_VISAO_GERAL, respondeCom(visaoAgora(0, 0)));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await contagemDoCabecalho('locadoras, 0 ativas')).toBe('0');
  });

  it('o total é o da plataforma: a consulta da visão geral não leva busca nem situação', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respondeCom(visaoAgora(12, 2)));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    await contagemDoCabecalho('locadoras, 12 ativas');
    const chamadas = chamadasDe('GET', CAMINHO_VISAO_GERAL);
    expect(chamadas.length).toBeGreaterThan(0);
    for (const chamada of chamadas) {
      const parametros = (chamada.parametros ?? {}) as Record<string, unknown>;
      expect(parametros).not.toHaveProperty('busca');
      expect(parametros).not.toHaveProperty('situacao');
    }
  });

  it('enquanto a contagem carrega, o bloco não aparece; a lista já está na tela', async () => {
    const adiada = respostaAdiada();
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, adiada.resposta);
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' })).toBeTruthy();
    expect(screen.queryByText(TEXTO_CABECALHO)).toBeNull();

    adiada.liberar(visaoAgora(12, 2));
    expect(await contagemDoCabecalho('locadoras, 12 ativas')).toBe('14');
  });

  // Resposta 200 sem os números (servidor sem o campo, ou bloco ausente): o bloco não aparece e nada de NaN, undefined
  // ou "0 locadoras" entra na tela. A lista segue normal.
  it.each([
    ['sem o campo locadorasAtivas', { agora: { locadorasDesativadas: 2 } }],
    ['sem o campo locadorasDesativadas', { agora: { locadorasAtivas: 12 } }],
    ['com os campos em texto', { agora: { locadorasAtivas: '12', locadorasDesativadas: '2' } }],
    ['sem o bloco agora', {}],
  ])('200 %s: o bloco não aparece e a tela não mostra NaN, undefined nem 0 locadoras', async (_, corpo) => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, respondeCom(corpo));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' })).toBeTruthy();
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_VISAO_GERAL).length).toBeGreaterThan(0));
    expect(screen.queryByText(/^locadoras?, /)).toBeNull();
    expect(screen.queryByText(/ativas?$/)).toBeNull();
    expect(screen.queryByText(/NaN|undefined|null/)).toBeNull();
    expect(screen.queryByText('0 locadoras')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_LOCADORAS })).toBeTruthy();
  });

  it('erro 500 na contagem: o bloco não aparece, a lista segue e nada de NaN ou undefined na tela', async () => {
    definirRota('GET', CAMINHO_LISTA, respondeCom(LISTA));
    definirRota('GET', CAMINHO_VISAO_GERAL, falhaCom(500, 'Erro interno do servidor.'));
    renderizarComoFuncionario(<LocadorasPlataformaPagina />);

    expect(await screen.findByRole('button', { name: 'Detalhes da locadora Atlas Locadora' })).toBeTruthy();
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_VISAO_GERAL).length).toBeGreaterThan(0));
    expect(screen.queryByText(TEXTO_CABECALHO)).toBeNull();
    expect(screen.queryByText(/undefined|NaN/)).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: MENSAGEM_PLATAFORMA_TITULO_LOCADORAS })).toBeTruthy();
  });
});
