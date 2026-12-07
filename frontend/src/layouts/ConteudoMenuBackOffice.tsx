import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logotipo } from '@/components/Logotipo';
import { Icone } from '@/components/ui/Icone';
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
  MENSAGEM_PLATAFORMA_MENU,
  MENSAGEM_PLATAFORMA_USUARIOS,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { ROTULO_CARGO_FUNCIONARIO, type CargoFuncionario } from '@/types/enums';

interface ModuloMenu {
  rotulo: string;
  para: string;
  /** Ícone Material Symbols. */
  icone: string;
  /** Cargos que veem o item. Sem a lista, todos os funcionários veem. */
  cargos?: readonly CargoFuncionario[];
  /** Só a empresa operadora vê o item (além dos cargos, quando houver). */
  somenteOperadora?: boolean;
}

/** Módulos do sistema: visão geral no topo, depois os módulos de operação. */
const MODULOS_SISTEMA: readonly ModuloMenu[] = [
  { rotulo: 'Visão geral', para: CAMINHOS.visaoGeral, icone: 'grid_view' },
  { rotulo: 'Frota', para: CAMINHOS.frota, icone: 'directions_car' },
  { rotulo: 'Clientes', para: CAMINHOS.clientes, icone: 'group', cargos: ['ATENDENTE', 'ADMINISTRADOR'] },
  { rotulo: 'Reservas', para: CAMINHOS.reservas, icone: 'calendar_month' },
  { rotulo: 'Locações', para: CAMINHOS.locacoes, icone: 'key' },
  { rotulo: 'Vendas', para: CAMINHOS.vendas, icone: 'sell', cargos: CARGOS_VER_VENDAS },
  { rotulo: 'Financeiro', para: CAMINHOS.financeiro, icone: 'payments', cargos: CARGOS_VER_PAINEL_FINANCEIRO },
  { rotulo: 'Manutenção', para: CAMINHOS.manutencao, icone: 'build', cargos: CARGOS_OPERAR_MANUTENCAO },
  { rotulo: 'Seguros', para: CAMINHOS.seguros, icone: 'shield', cargos: CARGOS_VER_SEGUROS },
];

/**
 * Administração. "Dados da locadora" não entra aqui: fica para depois (RF-73, decisão do dono do produto).
 */
const MODULOS_ADMINISTRACAO: readonly ModuloMenu[] = [
  { rotulo: 'Equipe', para: CAMINHOS.equipe, icone: 'badge', cargos: ['ADMINISTRADOR'] },
  { rotulo: 'Cobranças extras', para: CAMINHOS.configuracoesCobrancasExtras, icone: 'payments', cargos: ['ADMINISTRADOR'] },
];

/** Área do administrador geral: só ADMINISTRADOR da empresa operadora. O grupo some quando não há item visível. */
const MODULOS_PLATAFORMA: readonly ModuloMenu[] = [
  {
    rotulo: MENSAGEM_COMPRAS_MENU_VISAO,
    para: CAMINHOS.plataformaVisaoGeral,
    icone: 'monitoring',
    cargos: CARGOS_PLATAFORMA,
    somenteOperadora: true,
  },
  {
    rotulo: MENSAGEM_PLATAFORMA_CATEGORIAS,
    para: CAMINHOS.plataformaCategorias,
    icone: 'category',
    cargos: CARGOS_PLATAFORMA,
    somenteOperadora: true,
  },
  {
    rotulo: MENSAGEM_PLATAFORMA_LOCADORAS,
    para: CAMINHOS.plataformaLocadoras,
    icone: 'storefront',
    cargos: CARGOS_PLATAFORMA,
    somenteOperadora: true,
  },
  {
    rotulo: MENSAGEM_PLATAFORMA_USUARIOS,
    para: CAMINHOS.plataformaUsuarios,
    icone: 'manage_accounts',
    cargos: CARGOS_PLATAFORMA,
    somenteOperadora: true,
  },
  {
    rotulo: MENSAGEM_COMPRAS_MENU_ALUGUEIS,
    para: CAMINHOS.plataformaAlugueis,
    icone: 'receipt_long',
    cargos: CARGOS_PLATAFORMA,
    somenteOperadora: true,
  },
  {
    rotulo: MENSAGEM_COMPRAS_MENU_VENDAS,
    para: CAMINHOS.plataformaVendas,
    icone: 'storefront',
    cargos: CARGOS_PLATAFORMA,
    somenteOperadora: true,
  },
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

function classesItemMenu({ isActive }: { isActive: boolean }): string {
  const base =
    'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-corpo-denso font-medium transition-colors';
  return isActive ? `${base} bg-steel-claro text-navy` : `${base} text-branco/80 hover:bg-navy-claro hover:text-branco`;
}

/**
 * Texto do rodapé: "cargo · locadora" quando houver. Sem cargo, "Funcionário" com a locadora quando houver
 * ("Funcionário · <nome fantasia>"), ou só "Funcionário" como antes.
 */
function legendaUsuario(cargo: CargoFuncionario | null, nomeFantasia: string | undefined): string {
  const rotulo = cargo === null ? 'Funcionário' : ROTULO_CARGO_FUNCIONARIO[cargo];
  return nomeFantasia ? `${rotulo} · ${nomeFantasia}` : rotulo;
}

export interface ConteudoMenuBackOfficeProps {
  /** Chamado ao escolher um link, o logotipo ou o Sair (a gaveta usa para fechar). Na barra fixa, não existe. */
  aoNavegar?: () => void;
  /** Botão de fechar, na linha do logotipo (só a gaveta tem). */
  botaoFechar?: ReactNode;
}

/**
 * Conteúdo do menu do back office, usado pela barra lateral (a partir de lg) e pela gaveta (abaixo de lg).
 * Quem renderiza define o recipiente (`<aside>` ou `<dialog>`, ambos em coluna); aqui fica só o miolo.
 */
export function ConteudoMenuBackOffice({ aoNavegar, botaoFechar }: ConteudoMenuBackOfficeProps) {
  const { usuario, autenticado, autenticacaoIgnorada, sair } = useAutenticacao();
  const { cargo, ehEquipeSuporte } = usePermissoes();
  const nomeExibido = usuario?.nome ?? (autenticacaoIgnorada ? 'Usuário de desenvolvimento' : 'Funcionário');
  const nomeLocadora = usuario?.empresaNomeFantasia;
  const sistemaVisivel = MODULOS_SISTEMA.filter((modulo) => moduloVisivel(modulo, cargo, autenticacaoIgnorada, ehEquipeSuporte));
  const administracaoVisivel = MODULOS_ADMINISTRACAO.filter((modulo) =>
    moduloVisivel(modulo, cargo, autenticacaoIgnorada, ehEquipeSuporte),
  );
  const plataformaVisivel = MODULOS_PLATAFORMA.filter((modulo) =>
    moduloVisivel(modulo, cargo, autenticacaoIgnorada, ehEquipeSuporte),
  );

  function itensMenu(modulos: readonly ModuloMenu[]) {
    return modulos.map((modulo) => (
      <li key={modulo.para}>
        <NavLink to={modulo.para} className={classesItemMenu} onClick={aoNavegar}>
          {({ isActive }) => (
            <>
              {isActive && <span className="absolute inset-y-1 left-0 w-1 rounded-r bg-orange" aria-hidden="true" />}
              <Icone nome={modulo.icone} preenchido={isActive} />
              {modulo.rotulo}
            </>
          )}
        </NavLink>
      </li>
    ));
  }

  function sairPeloMenu() {
    aoNavegar?.();
    sair();
  }

  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-branco/10 px-5">
        <Link to={CAMINHOS.visaoGeral} aria-label="AutoVia back office, ir para a visão geral" onClick={aoNavegar}>
          <Logotipo tema="escuro" subtitulo="Back office" />
        </Link>
        {botaoFechar}
      </div>

      <div className="rolagem-navegacao-backoffice min-h-0 flex-1 overflow-y-auto px-3 py-6">
        <nav aria-label="Módulos do sistema">
          <p className="px-3 pb-2 text-legenda font-semibold uppercase tracking-wider text-branco/60">
            Módulos do sistema
          </p>
          <ul className="flex flex-col gap-1">{itensMenu(sistemaVisivel)}</ul>
        </nav>

        {administracaoVisivel.length > 0 && (
          <nav aria-label="Administração" className="mt-6">
            <p className="px-3 pb-2 text-legenda font-semibold uppercase tracking-wider text-branco/60">
              Administração
            </p>
            <ul className="flex flex-col gap-1">{itensMenu(administracaoVisivel)}</ul>
          </nav>
        )}

        {plataformaVisivel.length > 0 && (
          <nav aria-label={MENSAGEM_PLATAFORMA_MENU} className="mt-6">
            <p className="px-3 pb-2 text-legenda font-semibold uppercase tracking-wider text-branco/60">
              {MENSAGEM_PLATAFORMA_MENU}
            </p>
            <ul className="flex flex-col gap-1">{itensMenu(plataformaVisivel)}</ul>
          </nav>
        )}
      </div>

      <div className="shrink-0 border-t border-branco/10 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-navy-claro text-branco">
            <Icone nome="badge" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-corpo-denso font-semibold text-branco">{nomeExibido}</p>
            <p className="truncate text-legenda text-branco/60">{legendaUsuario(cargo, nomeLocadora)}</p>
          </div>
          {autenticado && (
            <button
              type="button"
              onClick={sairPeloMenu}
              aria-label="Sair"
              title="Sair"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-branco/80 transition-colors hover:bg-navy-claro hover:text-branco"
            >
              <Icone nome="logout" />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
