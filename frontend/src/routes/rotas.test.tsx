import { describe, expect, it, vi } from 'vitest';
import { isValidElement } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import type { CargoFuncionario } from '@/types/enums';
import { CARGOS_CONTRATO_LOCACAO } from '@/features/locacoes/contrato/permissoesContrato';
import { CAMINHOS } from './caminhos';
import { rotas } from './rotas';
import {
  AcessoPortalPagina,
  CadastroVeiculoPagina,
  EntradaRetiradaPagina,
  PainelReservasPagina,
  RecuperarSenhaPagina,
  RedefinirSenhaPagina,
  VincularGooglePagina,
} from './paginas';
import { LayoutAcesso } from '@/layouts/LayoutAcesso';
import { LayoutPublico } from '@/layouts/LayoutPublico';
import { RotaPlataforma } from './RotaPlataforma';
import { RotaSomenteLocadora } from './RotaSomenteLocadora';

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
  it('a tela 10 (custos e resultado) é só de GESTOR_FROTA e ADMINISTRADOR', () => {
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

describe('rota do contrato (tela 08) em rotas.tsx: mesma fonte de cargos da tela 15', () => {
  it('o contrato abre para os cargos de CARGOS_CONTRATO_LOCACAO (ATENDENTE e ADMINISTRADOR), nem mais nem menos', () => {
    const cargos = cargosDaRota(CAMINHOS.contratoLocacao, rotas);

    expect(cargos).toBeDefined();
    expect([...(cargos ?? [])].sort()).toEqual([...CARGOS_CONTRATO_LOCACAO].sort());
    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'ATENDENTE']);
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

describe('rotas de novo veículo e de edição em rotas.tsx (lote 4: edição em modo leitura)', () => {
  it('só o novo veículo é restrito a GESTOR_FROTA e ADMINISTRADOR (Z8)', () => {
    const cargos = cargosDaRota(CAMINHOS.frotaNovoVeiculo, rotas);

    expect(cargos).toBeDefined();
    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
  });

  it('a edição não tem lista de cargos: qualquer funcionário abre o veículo (quem não edita vê o modo leitura)', () => {
    expect(cargosDaRota(CAMINHOS.frotaEditarVeiculo, rotas)).toBeUndefined();
    expect(cargosDaRota(CAMINHOS.frotaVeiculos, rotas)).toBeUndefined();
  });

  it('a rota de edição existe e abre CadastroVeiculoPagina (sem isto, apagar a rota também deixaria o teste acima verde)', () => {
    const elemento = elementoDaRota(CAMINHOS.frotaEditarVeiculo, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(CadastroVeiculoPagina);
  });
});

describe('novo veículo em rotas.tsx: a equipe da plataforma só consulta, então não abre o cadastro novo', () => {
  /** Cadeia de rotas até o caminho dado (os ancestrais e a própria rota, que é o último item). */
  function cadeiaDe(caminho: string, arvore: readonly RouteObject[], ancestrais: readonly RouteObject[] = []): readonly RouteObject[] | undefined {
    for (const rota of arvore) {
      const cadeia = [...ancestrais, rota];
      if (rota.path === caminho) return cadeia;
      if (rota.children !== undefined) {
        const achada = cadeiaDe(caminho, rota.children, cadeia);
        if (achada !== undefined) return achada;
      }
    }
    return undefined;
  }

  function dentroDaGuardaSomenteLocadora(cadeia: readonly RouteObject[] | undefined): boolean {
    return (cadeia ?? []).some((rota) => isValidElement(rota.element) && rota.element.type === RotaSomenteLocadora);
  }

  it('o cadastro novo fica dentro da RotaSomenteLocadora', () => {
    expect(dentroDaGuardaSomenteLocadora(cadeiaDe(CAMINHOS.frotaNovoVeiculo, rotas))).toBe(true);
  });

  it('a edição do veículo não fica dentro dela (o modo leitura é da fatia da Frota)', () => {
    expect(dentroDaGuardaSomenteLocadora(cadeiaDe(CAMINHOS.frotaEditarVeiculo, rotas))).toBe(false);
  });

  it('o cadastro novo continua restrito a GESTOR_FROTA e ADMINISTRADOR, dentro da nova guarda', () => {
    const cargos = cargosDaRota(CAMINHOS.frotaNovoVeiculo, rotas);

    expect([...(cargos ?? [])].sort()).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
  });
});

describe('raízes da área da plataforma em rotas.tsx: a raiz abre a primeira aba de cada área', () => {
  it('a raiz da plataforma redireciona para Categorias (a primeira tela da área)', () => {
    const elemento = elementoDaRota(CAMINHOS.plataforma, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(Navigate);
    expect(isValidElement(elemento) ? (elemento.props as { to?: string }).to : null).toBe(CAMINHOS.plataformaCategorias);
  });

  it('a raiz de vendas redireciona para Seminovos (a primeira aba de vendas)', () => {
    const elemento = elementoDaRota(CAMINHOS.plataformaVendas, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(Navigate);
    expect(isValidElement(elemento) ? (elemento.props as { to?: string }).to : null).toBe(CAMINHOS.plataformaVendasSeminovos);
  });
});

/** Todas as rotas com caminho, com a cadeia de ancestrais (a própria rota é o último item da cadeia). */
function rotasComAncestrais(
  arvore: readonly RouteObject[],
  ancestrais: readonly RouteObject[] = [],
): Array<{ caminho: string; cadeia: readonly RouteObject[] }> {
  const achadas: Array<{ caminho: string; cadeia: readonly RouteObject[] }> = [];
  for (const rota of arvore) {
    const cadeia = [...ancestrais, rota];
    if (typeof rota.path === 'string') achadas.push({ caminho: rota.path, cadeia });
    if (rota.children !== undefined) achadas.push(...rotasComAncestrais(rota.children, cadeia));
  }
  return achadas;
}

/** A cadeia passa pela guarda RotaPlataforma (o elemento da rota é a própria guarda). */
function estaDentroDaGuardaDaPlataforma(cadeia: readonly RouteObject[]): boolean {
  return cadeia.some((rota) => isValidElement(rota.element) && rota.element.type === RotaPlataforma);
}

describe('rotas da plataforma em rotas.tsx: toda rota da área fica dentro da guarda RotaPlataforma', () => {
  it('nenhum caminho que começa por CAMINHOS.plataforma fica fora da guarda, e toda chave plataforma* de CAMINHOS está na árvore dentro da guarda', () => {
    const daArea = rotasComAncestrais(rotas).filter(({ caminho }) => caminho.startsWith(CAMINHOS.plataforma));
    const foraDaGuarda = daArea.filter(({ cadeia }) => !estaDentroDaGuardaDaPlataforma(cadeia)).map(({ caminho }) => caminho);
    const caminhosDaArea = daArea.map(({ caminho }) => caminho);

    expect(foraDaGuarda).toEqual([]);

    // A lista vem de CAMINHOS: chave nova esquecida na árvore (ou fora da guarda) faz este teste falhar.
    const caminhosPorChave = CAMINHOS as Record<string, string>;
    const chavesDaArea = Object.keys(CAMINHOS).filter((chave) => chave.startsWith('plataforma'));
    expect(chavesDaArea.length).toBeGreaterThan(0);
    for (const chave of chavesDaArea) {
      const caminho = caminhosPorChave[chave];
      expect(caminhosDaArea, chave).toContain(caminho);
      expect(foraDaGuarda, chave).not.toContain(caminho);
    }
  });
});

describe('telas sobre a garagem em rotas.tsx: página certa e dentro do LayoutAcesso, fora do LayoutPublico', () => {
  const telas = [
    { caminho: CAMINHOS.entrar, pagina: AcessoPortalPagina },
    { caminho: CAMINHOS.vincularGoogle, pagina: VincularGooglePagina },
    { caminho: CAMINHOS.recuperarSenha, pagina: RecuperarSenhaPagina },
    { caminho: CAMINHOS.redefinirSenha, pagina: RedefinirSenhaPagina },
  ];

  it.each(telas)('$caminho abre a página certa', ({ caminho, pagina }) => {
    const elemento = elementoDaRota(caminho, rotas);
    expect(isValidElement(elemento) ? elemento.type : null).toBe(pagina);
  });

  it.each(telas)('$caminho fica dentro do LayoutAcesso e não dentro do LayoutPublico', ({ caminho }) => {
    const cadeia = rotasComAncestrais(rotas).find((rota) => rota.caminho === caminho)?.cadeia ?? [];

    expect(cadeia.some((rota) => isValidElement(rota.element) && rota.element.type === LayoutAcesso)).toBe(true);
    expect(cadeia.some((rota) => isValidElement(rota.element) && rota.element.type === LayoutPublico)).toBe(false);
  });
});
