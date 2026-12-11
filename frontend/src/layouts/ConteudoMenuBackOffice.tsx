import { Fragment, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logotipo } from '@/components/Logotipo';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import {
  MENSAGEM_FUNCIONARIO,
  MENSAGEM_LINK_LOGO_PLATAFORMA,
  MENSAGEM_LINK_LOGO_VISAO_GERAL,
  MENSAGEM_SAIR,
  MENSAGEM_USUARIO_DESENVOLVIMENTO,
  MENSAGEM_VER_SITE,
} from '@/lib/mensagensBackOffice';
import { CAMINHOS } from '@/routes/caminhos';
import { ROTULO_CARGO_FUNCIONARIO } from '@/types/enums';
import { useMundoMenu, type ModuloMenu } from './menuMundo';

/** Estilo do link de módulo na linha do cabeçalho (sobre preto, 48 px, sublinhado de 3 px no ativo). */
function classeModuloBarra(ativo: boolean): string {
  const base = 'relative flex min-h-12 items-center whitespace-nowrap text-apoio-leitura transition-colors motion-reduce:transition-none';
  return ativo
    ? `${base} font-semibold text-sobre-preto`
    : `${base} font-medium text-sobre-preto-secundario hover:text-sobre-preto`;
}

/** Estilo do link de módulo dentro da gaveta (sobre preto, 48 px de altura, fundo sutil no ativo). */
function classeModuloGaveta(ativo: boolean): string {
  const base =
    'relative flex min-h-12 items-center rounded-controle px-3 text-apoio-leitura transition-colors motion-reduce:transition-none';
  return ativo
    ? `${base} bg-preto-superficie font-semibold text-sobre-preto`
    : `${base} font-medium text-sobre-preto-secundario hover:bg-preto-superficie hover:text-sobre-preto`;
}

interface ItensModulosProps {
  modulos: readonly ModuloMenu[];
  variante: 'barra' | 'gaveta';
  aoNavegar?: () => void;
}

/** Itens de um grupo. Na linha do cabeçalho o ativo leva um sublinhado; na gaveta, uma faixa à esquerda. */
function ItensModulos({ modulos, variante, aoNavegar }: ItensModulosProps) {
  return (
    <>
      {modulos.map((modulo) => (
        <li key={modulo.para}>
          <NavLink
            to={modulo.para}
            onClick={aoNavegar}
            className={({ isActive }) => (variante === 'barra' ? classeModuloBarra(isActive) : classeModuloGaveta(isActive))}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={
                      variante === 'barra'
                        ? 'absolute inset-x-0 bottom-0 h-[3px] bg-acento'
                        : 'absolute inset-y-2 left-0 w-[3px] rounded-r bg-acento'
                    }
                  />
                )}
                {modulo.rotulo}
              </>
            )}
          </NavLink>
        </li>
      ))}
    </>
  );
}

/** Separador vertical fino entre os grupos da linha do cabeçalho. Fica escondido de leitores de tela. */
function SeparadorGrupos() {
  return <span aria-hidden="true" className="h-5 w-px shrink-0 bg-preto-borda" />;
}

/**
 * Linha de módulos do cabeçalho (segunda linha, a partir de lg). Mostra só o mundo da rota atual (ver `useMundoMenu`).
 * Quando a gaveta está aberta, quem renderiza esta linha tira ela do DOM (a gaveta mostra os mesmos módulos).
 */
export function NavegacaoModulosBackOffice() {
  const { grupos } = useMundoMenu();
  return (
    <div className="hidden flex-wrap items-center gap-x-6 border-t border-preto-superficie-alta px-margem-pagina lg:flex">
      {grupos.map((grupo, indice) => (
        <Fragment key={grupo.rotulo}>
          {indice > 0 && <SeparadorGrupos />}
          <nav aria-label={grupo.rotulo} className="flex">
            <ul className="flex flex-wrap items-center gap-x-6">
              <ItensModulos modulos={grupo.modulos} variante="barra" />
            </ul>
          </nav>
        </Fragment>
      ))}
    </div>
  );
}

export interface IdentidadeUsuarioBackOfficeProps {
  /** Classes do contêiner (o cabeçalho esconde abaixo de lg com `hidden lg:flex`). */
  className?: string;
}

/**
 * Nome da pessoa (600) e, embaixo, só o cargo, à direita do cabeçalho e no rodapé da gaveta. O nome da locadora não
 * entra aqui: ele já aparece à esquerda do cabeçalho. Nome longo é cortado, com o nome inteiro no `title`.
 */
export function IdentidadeUsuarioBackOffice({ className = '' }: IdentidadeUsuarioBackOfficeProps) {
  const { usuario, autenticacaoIgnorada } = useAutenticacao();
  const { cargo } = usePermissoes();
  const nomeExibido = usuario?.nome ?? (autenticacaoIgnorada ? MENSAGEM_USUARIO_DESENVOLVIMENTO : MENSAGEM_FUNCIONARIO);
  const rotuloCargo = cargo === null ? MENSAGEM_FUNCIONARIO : ROTULO_CARGO_FUNCIONARIO[cargo];
  return (
    <div className={`min-w-0 max-w-[14rem] flex-col text-right leading-tight ${className}`}>
      <p className="truncate text-corpo-denso font-semibold text-sobre-preto" title={nomeExibido}>
        {nomeExibido}
      </p>
      <p className="truncate text-corpo-denso text-sobre-preto-apagado">{rotuloCargo}</p>
    </div>
  );
}

/** Botão Sair (cabeçalho e gaveta). Não aparece sem sessão. `aoSair` roda antes de sair (a gaveta fecha por ele). */
export function BotaoSairBackOffice({ aoSair }: { aoSair?: () => void }) {
  const { autenticado, sair } = useAutenticacao();
  if (!autenticado) return null;
  return (
    <button
      type="button"
      onClick={() => {
        aoSair?.();
        sair();
      }}
      className="inline-flex min-h-11 items-center justify-center rounded-controle border-[1.5px] border-texto-secundario px-4 text-corpo-denso font-semibold text-sobre-preto transition-colors hover:border-branco hover:bg-branco hover:text-preto"
    >
      {MENSAGEM_SAIR}
    </button>
  );
}

export interface ConteudoMenuBackOfficeProps {
  /** Chamado ao escolher um link, o logotipo ou o Sair (a gaveta usa para fechar). */
  aoNavegar?: () => void;
  /** Botão de fechar, na linha do logotipo (só a gaveta tem). */
  botaoFechar?: ReactNode;
}

/**
 * Conteúdo da gaveta do menu (abaixo de lg): logotipo e fechar no topo, os grupos do mundo atual (os mesmos da linha do
 * cabeçalho), e o rodapé com Ver site, o link para o outro mundo (quando houver), a pessoa e Sair. Quem renderiza define o
 * recipiente (`<dialog>`, em coluna).
 */
export function ConteudoMenuBackOffice({ aoNavegar, botaoFechar }: ConteudoMenuBackOfficeProps) {
  const { autenticado } = useAutenticacao();
  const { naPlataforma, grupos, linkOutroMundo } = useMundoMenu();
  const logo = naPlataforma
    ? { para: CAMINHOS.plataformaVisaoGeral, rotulo: MENSAGEM_LINK_LOGO_PLATAFORMA }
    : { para: CAMINHOS.visaoGeral, rotulo: MENSAGEM_LINK_LOGO_VISAO_GERAL };

  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-preto-borda px-5">
        <Link to={logo.para} aria-label={logo.rotulo} onClick={aoNavegar}>
          <Logotipo tema="escuro" tamanho="backoffice" />
        </Link>
        {botaoFechar}
      </div>

      <div className="rolagem-navegacao-backoffice min-h-0 flex-1 overflow-y-auto px-3 py-6">
        {grupos.map((grupo, indice) => (
          <nav key={grupo.rotulo} aria-label={grupo.rotulo} className={indice > 0 ? 'mt-6' : undefined}>
            <ul className="flex flex-col gap-1">
              <ItensModulos modulos={grupo.modulos} variante="gaveta" aoNavegar={aoNavegar} />
            </ul>
          </nav>
        ))}
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-t border-preto-borda p-4">
        <Link
          to={CAMINHOS.inicio}
          onClick={aoNavegar}
          className="inline-flex min-h-11 items-center text-corpo-denso text-sobre-preto-secundario underline underline-offset-[3px] hover:text-sobre-preto"
        >
          {MENSAGEM_VER_SITE}
        </Link>
        {linkOutroMundo !== null && (
          <Link
            to={linkOutroMundo.para}
            onClick={aoNavegar}
            className="inline-flex min-h-11 items-center text-corpo-denso text-sobre-preto-secundario underline underline-offset-[3px] hover:text-sobre-preto"
          >
            {linkOutroMundo.rotulo}
          </Link>
        )}
        <div className="flex items-center justify-between gap-3">
          <IdentidadeUsuarioBackOffice />
          {autenticado && <BotaoSairBackOffice aoSair={aoNavegar} />}
        </div>
      </div>
    </>
  );
}
