import { describe, expect, it, vi } from 'vitest';
import { isValidElement } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import type { CargoFuncionario } from '@/types/enums';
import { CAMINHOS } from './caminhos';
import { rotas } from './rotas';
import { EntradaRetiradaPagina, PainelReservasPagina } from './paginas';

// A árvore de rotas é lida como ela é montada no app. O roteador do navegador não existe no ambiente de teste (sem DOM),
// então é trocado por um dublê; a API também não é chamada (a camada HTTP usa `window` ao ser importada).
vi.mock('react-router-dom', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-router-dom')>();
  return { ...original, createBrowserRouter: vi.fn(() => ({})) };
});
vi.mock('@/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

/** Cargos do RotaPorCargo mais próximo que envolve a rota (o elemento com a prop cargosPermitidos). */
function cargosDoAncestralMaisProximo(cadeia: readonly RouteObject[]): readonly CargoFuncionario[] | undefined {
  for (const rota of [...cadeia].reverse()) {
    if (isValidElement(rota.element)) {
      const propriedades = rota.element.props as { cargosPermitidos?: readonly CargoFuncionario[] };
      if (propriedades.cargosPermitidos !== undefined) return propriedades.cargosPermitidos;
    }
  }
  return undefined;
}

/** Percorre a árvore até achar o caminho e devolve os cargos da proteção que o envolve. */
function cargosDaRota(caminho: string, arvore: readonly RouteObject[], ancestrais: readonly RouteObject[] = []): readonly CargoFuncionario[] | undefined {
  for (const rota of arvore) {
    const cadeia = [...ancestrais, rota];
    if (rota.path === caminho) return cargosDoAncestralMaisProximo(cadeia);
    if (rota.children !== undefined) {
      const achado = cargosDaRota(caminho, rota.children, cadeia);
      if (achado !== undefined) return achado;
    }
  }
  return undefined;
}

describe('rota da tela 09 (painel financeiro) em rotas.tsx', () => {
  it('só FINANCEIRO e ADMINISTRADOR abrem o painel: nenhum outro cargo, nem ATENDENTE', () => {
    const cargos = cargosDaRota(CAMINHOS.financeiro, rotas);

    expect(cargos).toBeDefined();
    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'FINANCEIRO']);
  });
});

/** Elemento da rota com o caminho exato (procura também nos filhos). */
function elementoDaRota(caminho: string, arvore: readonly RouteObject[]): RouteObject['element'] {
  for (const rota of arvore) {
    if (rota.path === caminho) return rota.element;
    if (rota.children !== undefined) {
      const achado = elementoDaRota(caminho, rota.children);
      if (achado !== undefined) return achado;
    }
  }
  return undefined;
}

describe('retirada: página de entrada e menu Locações (locacao v3, pagina_de_entrada_da_retirada)', () => {
  it('CAMINHOS.retiradas abre a página de entrada da retirada', () => {
    expect(CAMINHOS.retiradas).toBe('/back-office/locacoes/retirada');
    const elemento = elementoDaRota(CAMINHOS.retiradas, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(EntradaRetiradaPagina);
  });

  it('CAMINHOS.locacoes (item Locações do menu) redireciona para a página de entrada', () => {
    const elemento = elementoDaRota(CAMINHOS.locacoes, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(Navigate);
    expect(isValidElement(elemento) ? (elemento.props as { to?: string }).to : null).toBe(CAMINHOS.retiradas);
  });

  it('CAMINHOS.reservas continua no painel de reservas (não tocado nesta entrega)', () => {
    const elemento = elementoDaRota(CAMINHOS.reservas, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(PainelReservasPagina);
  });
});

describe('rotas das telas 10 e 14 (manutenção) em rotas.tsx', () => {
  it('a tela 10 (custos e resultado, esqueleto) é só de GESTOR_FROTA e ADMINISTRADOR', () => {
    const cargos = cargosDaRota(CAMINHOS.custoResultadoFrota, rotas);

    expect(cargos).toBeDefined();
    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
  });

  it('a tela 14 (manutenção da frota) também é só de GESTOR_FROTA e ADMINISTRADOR', () => {
    const cargos = cargosDaRota(CAMINHOS.manutencao, rotas);

    expect(cargos).toBeDefined();
    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
  });
});

describe('rota da tela 17 (gestão de vendas) em rotas.tsx', () => {
  it('só VENDEDOR, ADMINISTRADOR e FINANCEIRO abrem a tela (operar fica nos botões)', () => {
    const cargos = cargosDaRota(CAMINHOS.vendas, rotas);

    expect(cargos).toBeDefined();
    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'FINANCEIRO', 'VENDEDOR']);
  });
});

describe('rotas de seguros (tela 13 e tela 07, Z7) em rotas.tsx', () => {
  it('a lista de seguros e o detalhe do sinistro abrem só para ADMINISTRATIVO, GESTOR_FROTA e ADMINISTRADOR', () => {
    for (const caminho of [CAMINHOS.seguros, CAMINHOS.detalheSinistro]) {
      const cargos = cargosDaRota(caminho, rotas);

      expect(cargos, caminho).toBeDefined();
      expect([...(cargos ?? [])].sort(), caminho).toEqual(['ADMINISTRADOR', 'ADMINISTRATIVO', 'GESTOR_FROTA']);
    }
  });
});

describe('rotas de novo veículo e de edição (Z8) em rotas.tsx', () => {
  it('criar e editar veículo abrem só para GESTOR_FROTA e ADMINISTRADOR (a frota para leitura segue aberta)', () => {
    for (const caminho of [CAMINHOS.frotaNovoVeiculo, CAMINHOS.frotaEditarVeiculo]) {
      const cargos = cargosDaRota(caminho, rotas);

      expect(cargos, caminho).toBeDefined();
      expect([...(cargos ?? [])].sort(), caminho).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
    }
    expect(cargosDaRota(CAMINHOS.frotaVeiculos, rotas)).toBeUndefined();
  });
});
