import { useLocation } from 'react-router-dom';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { cargoPermitido, usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { CARGOS_OPERAR_MANUTENCAO } from '@/features/manutencao/permissoes';
import { CARGOS_VER_PAINEL_FINANCEIRO } from '@/features/financeiro/permissoes';
import { CARGOS_VER_VENDAS } from '@/features/vendas/permissoes';
import { CARGOS_VER_SEGUROS } from '@/features/seguros/permissoes';
import { CARGOS_PLATAFORMA } from '@/features/plataforma/permissoes';
import {
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_MENU_VISAO,
  MENSAGEM_PLATAFORMA_CATEGORIAS,
  MENSAGEM_PLATAFORMA_LOCADORAS,
  MENSAGEM_PLATAFORMA_USUARIOS,
} from '@/lib/mensagens';
import {
  MENSAGEM_LINK_ADMINISTRACAO_PLATAFORMA,
  MENSAGEM_LINK_BACK_OFFICE_LOCADORA,
  MENSAGEM_MENU_ADMINISTRACAO,
  MENSAGEM_MENU_CLIENTES,
  MENSAGEM_MENU_COBRANCAS_EXTRAS,
  MENSAGEM_MENU_DA_PLATAFORMA,
  MENSAGEM_MENU_EQUIPE,
  MENSAGEM_MENU_FINANCEIRO,
  MENSAGEM_MENU_FROTA,
  MENSAGEM_MENU_LOCACOES,
  MENSAGEM_MENU_MANUTENCAO,
  MENSAGEM_MENU_MODULOS_SISTEMA,
  MENSAGEM_MENU_RESERVAS,
  MENSAGEM_MENU_SEGUROS,
  MENSAGEM_MENU_VENDAS,
  MENSAGEM_MENU_VISAO_GERAL,
} from '@/lib/mensagensBackOffice';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';

/** Um item do menu: rótulo, rota e quem vê. Compartilhado pela linha do cabeçalho e pela gaveta. */
export interface ModuloMenu {
  rotulo: string;
  para: string;
  /** Cargos que veem o item. Sem a lista, todos os funcionários veem. */
  cargos?: readonly CargoFuncionario[];
  /** Só a empresa operadora vê o item (além dos cargos, quando houver). */
  somenteOperadora?: boolean;
}

/** Módulos do sistema: visão geral no topo, depois os módulos de operação, na ordem do desenho. */
const MODULOS_SISTEMA: readonly ModuloMenu[] = [
  { rotulo: MENSAGEM_MENU_VISAO_GERAL, para: CAMINHOS.visaoGeral },
  { rotulo: MENSAGEM_MENU_FROTA, para: CAMINHOS.frota },
  { rotulo: MENSAGEM_MENU_CLIENTES, para: CAMINHOS.clientes, cargos: ['ATENDENTE', 'ADMINISTRADOR'] },
  { rotulo: MENSAGEM_MENU_RESERVAS, para: CAMINHOS.reservas },
  { rotulo: MENSAGEM_MENU_LOCACOES, para: CAMINHOS.locacoes },
  { rotulo: MENSAGEM_MENU_VENDAS, para: CAMINHOS.vendas, cargos: CARGOS_VER_VENDAS },
  { rotulo: MENSAGEM_MENU_FINANCEIRO, para: CAMINHOS.financeiro, cargos: CARGOS_VER_PAINEL_FINANCEIRO },
  { rotulo: MENSAGEM_MENU_MANUTENCAO, para: CAMINHOS.manutencao, cargos: CARGOS_OPERAR_MANUTENCAO },
  { rotulo: MENSAGEM_MENU_SEGUROS, para: CAMINHOS.seguros, cargos: CARGOS_VER_SEGUROS },
];

/**
 * Administração. "Dados da locadora" não entra aqui: fica para depois (RF-73, decisão do dono do produto).
 */
const MODULOS_ADMINISTRACAO: readonly ModuloMenu[] = [
  { rotulo: MENSAGEM_MENU_EQUIPE, para: CAMINHOS.equipe, cargos: ['ADMINISTRADOR'] },
  { rotulo: MENSAGEM_MENU_COBRANCAS_EXTRAS, para: CAMINHOS.configuracoesCobrancasExtras, cargos: ['ADMINISTRADOR'] },
];

/** Área do administrador geral: só ADMINISTRADOR da empresa operadora. O grupo some quando não há item visível. */
const MODULOS_PLATAFORMA: readonly ModuloMenu[] = [
  { rotulo: MENSAGEM_COMPRAS_MENU_VISAO, para: CAMINHOS.plataformaVisaoGeral, cargos: CARGOS_PLATAFORMA, somenteOperadora: true },
  { rotulo: MENSAGEM_PLATAFORMA_CATEGORIAS, para: CAMINHOS.plataformaCategorias, cargos: CARGOS_PLATAFORMA, somenteOperadora: true },
  { rotulo: MENSAGEM_PLATAFORMA_LOCADORAS, para: CAMINHOS.plataformaLocadoras, cargos: CARGOS_PLATAFORMA, somenteOperadora: true },
  { rotulo: MENSAGEM_PLATAFORMA_USUARIOS, para: CAMINHOS.plataformaUsuarios, cargos: CARGOS_PLATAFORMA, somenteOperadora: true },
  { rotulo: MENSAGEM_COMPRAS_MENU_ALUGUEIS, para: CAMINHOS.plataformaAlugueis, cargos: CARGOS_PLATAFORMA, somenteOperadora: true },
  { rotulo: MENSAGEM_COMPRAS_MENU_VENDAS, para: CAMINHOS.plataformaVendas, cargos: CARGOS_PLATAFORMA, somenteOperadora: true },
];

/**
 * Quem vê o item. Com VITE_IGNORAR_AUTENTICACAO=true (só no npm run dev) o menu mostra tudo, como as rotas liberam tudo.
 * Fora desse modo, o servidor continua sendo a autoridade (o menu só esconde).
 */
function moduloVisivel(
  modulo: ModuloMenu,
  cargo: CargoFuncionario | null,
  autenticacaoIgnorada: boolean,
  ehEquipeSuporte: boolean,
): boolean {
  if (autenticacaoIgnorada) return true;
  if (modulo.somenteOperadora === true && !ehEquipeSuporte) return false;
  return modulo.cargos === undefined || cargoPermitido(cargo, modulo.cargos);
}

interface GruposMenu {
  sistema: readonly ModuloMenu[];
  administracao: readonly ModuloMenu[];
  plataforma: readonly ModuloMenu[];
}

/** Módulos de cada grupo que a pessoa pode ver. Única decisão de visibilidade: cabeçalho e gaveta usam a mesma. */
function useGruposMenu(): GruposMenu {
  const { autenticacaoIgnorada } = useAutenticacao();
  const { cargo, ehEquipeSuporte } = usePermissoes();
  const filtrar = (modulos: readonly ModuloMenu[]) =>
    modulos.filter((modulo) => moduloVisivel(modulo, cargo, autenticacaoIgnorada, ehEquipeSuporte));
  return {
    sistema: filtrar(MODULOS_SISTEMA),
    administracao: filtrar(MODULOS_ADMINISTRACAO),
    plataforma: filtrar(MODULOS_PLATAFORMA),
  };
}

/** Rota da área da plataforma: `/back-office/plataforma` e o que vem depois dela. */
export function estaNaPlataforma(caminho: string): boolean {
  return caminho === CAMINHOS.plataforma || caminho.startsWith(`${CAMINHOS.plataforma}/`);
}

/** Um grupo da linha de módulos (ou da gaveta): `aria-label` da nav e os itens visíveis. */
export interface GrupoNavegacao {
  rotulo: string;
  modulos: readonly ModuloMenu[];
}

/** Link de ida para o outro mundo. Só aparece para quem vê os dois mundos. */
export interface LinkOutroMundo {
  rotulo: string;
  para: string;
}

export interface MundoMenu {
  /** Verdadeiro nas rotas da plataforma: o cabeçalho e a linha de módulos são os da plataforma. */
  naPlataforma: boolean;
  /** Grupos do mundo atual, na ordem da linha. Na locadora: sistema e administração. Na plataforma: só a plataforma. */
  grupos: readonly GrupoNavegacao[];
  /** Link para o outro mundo, ou nulo quando a pessoa só vê um dos dois. */
  linkOutroMundo: LinkOutroMundo | null;
}

/**
 * Qual mundo mostrar e o que cada um oferece. Nas rotas da plataforma a linha leva só os módulos da plataforma e o link
 * volta para o back office da locadora; nas rotas da locadora, o link vai para a administração da plataforma. O link só
 * existe para quem vê os dois mundos (nenhuma permissão muda por causa dele).
 */
export function useMundoMenu(): MundoMenu {
  const { sistema, administracao, plataforma } = useGruposMenu();
  const { pathname } = useLocation();
  // Sem nenhum item da plataforma visível, a rota da plataforma não tem menu próprio: quem não vê a plataforma
  // continua com o menu da locadora (a guarda da rota já barra a tela).
  const naPlataforma = estaNaPlataforma(pathname) && plataforma.length > 0;
  const doisMundos = sistema.length > 0 && plataforma.length > 0;

  if (naPlataforma) {
    return {
      naPlataforma,
      grupos: plataforma.length > 0 ? [{ rotulo: MENSAGEM_MENU_DA_PLATAFORMA, modulos: plataforma }] : [],
      linkOutroMundo: doisMundos ? { rotulo: MENSAGEM_LINK_BACK_OFFICE_LOCADORA, para: CAMINHOS.visaoGeral } : null,
    };
  }

  const grupos: GrupoNavegacao[] = [
    { rotulo: MENSAGEM_MENU_MODULOS_SISTEMA, modulos: sistema },
    { rotulo: MENSAGEM_MENU_ADMINISTRACAO, modulos: administracao },
  ].filter((grupo) => grupo.modulos.length > 0);
  return {
    naPlataforma,
    grupos,
    linkOutroMundo: doisMundos ? { rotulo: MENSAGEM_LINK_ADMINISTRACAO_PLATAFORMA, para: plataforma[0].para } : null,
  };
}
