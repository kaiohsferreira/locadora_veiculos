import { Suspense, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet, matchPath, useLocation } from 'react-router-dom';
import { AvisoModoDesenvolvimento } from '@/components/AvisoModoDesenvolvimento';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { Logotipo } from '@/components/Logotipo';
import { Botao, BotaoLink } from '@/components/ui/Botao';
import { Icone } from '@/components/ui/Icone';
import { MENSAGENS_BUSCA as busca } from '@/lib/mensagensBusca';
import { MENSAGENS_LAYOUT_PUBLICO as texto } from '@/lib/mensagensLayoutPublico';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';

interface LinkNavegacao {
  rotulo: string;
  para: string;
  /** Ativo só no caminho exato (usado no "Início"). */
  exato?: boolean;
}

const LINKS_NAVEGACAO: readonly LinkNavegacao[] = [
  { rotulo: texto.inicio, para: CAMINHOS.inicio, exato: true },
  { rotulo: texto.seminovos, para: CAMINHOS.seminovos },
  { rotulo: texto.minhasReservas, para: CAMINHOS.minhasReservas },
  { rotulo: texto.minhasLocacoes, para: CAMINHOS.minhasLocacoes },
  { rotulo: texto.pagamentos, para: CAMINHOS.meusPagamentos },
];

/** Atalho da navegação fixa do celular: 64 px de altura, texto de legenda. A cor da borda de cima vem do estado. */
const CLASSES_ATALHO_MOVEL =
  'flex min-h-16 min-w-0 w-full flex-col items-center justify-center gap-1 border-t-[3px] px-1 text-center text-corpo-denso font-semibold';
const ATALHOS_ALUGUEL = [
  { para: CAMINHOS.inicio, rotulo: busca.aluguel, icone: 'car_rental' },
  { para: CAMINHOS.seminovos, rotulo: busca.seminovos, icone: 'sell' },
  { para: CAMINHOS.minhasReservas, rotulo: busca.reservas, icone: 'confirmation_number' },
] as const;

/** Ano exibido no rodapé (calculado uma vez, ao carregar a aplicação). */
const ANO_ATUAL = new Date().getFullYear();

interface EstadoLink {
  isActive: boolean;
}

/** Menu de tela larga: texto cinza-claro sobre preto; o item ativo fica branco com sublinhado de acento (3 px). */
function classesLinkDesktop({ isActive }: EstadoLink): string {
  const base =
    "relative flex h-[72px] items-center text-apoio-leitura font-medium transition-colors motion-reduce:transition-none focus-visible:outline-acento-foco-sobre-preto after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:content-['']";
  return isActive
    ? `${base} text-sobre-preto after:bg-acento`
    : `${base} text-sobre-preto-secundario hover:text-sobre-preto`;
}

/** Item do menu do celular: barra de acento à esquerda quando ativo. */
function classesLinkMobile({ isActive }: EstadoLink): string {
  const base =
    'flex min-h-11 items-center border-l-[3px] px-3 text-apoio-leitura font-medium transition-colors motion-reduce:transition-none focus-visible:outline-acento-foco-sobre-preto';
  return isActive
    ? `${base} border-acento bg-preto-superficie text-sobre-preto`
    : `${base} border-transparent text-sobre-preto-secundario hover:bg-preto-superficie hover:text-sobre-preto`;
}

/**
 * Layout da área pública e do cliente (portal do cliente, DESIGN.md): barra preta de uma linha (logo, Início, Seminovos,
 * Minhas reservas, Minhas locações, Pagamentos e Entrar ou Olá com Sair), conteúdo de até 1440 px e rodapé preto.
 * Abaixo de `lg` (1024 px) o menu vira o botão "Abrir menu"; nas telas de busca, a navegação fixa de atalhos vale abaixo de `lg`.
 */
export function LayoutPublico() {
  const [menuAberto, setMenuAberto] = useState(false);
  const idMenuCelular = useId();
  const botaoMenuCelular = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const noInicio = matchPath(CAMINHOS.inicio, pathname) !== null;
  const naBusca = noInicio || matchPath(CAMINHOS.resultadosBusca, pathname) !== null;
  const { usuario, autenticado, sair } = useAutenticacao();

  function fecharMenu() {
    setMenuAberto(false);
  }

  function alternarMenuPeloAtalho() {
    setMenuAberto((aberto) => !aberto);
    botaoMenuCelular.current?.focus();
  }

  function aoSair() {
    fecharMenu();
    sair();
  }

  return (
    <div className={`flex min-h-screen flex-col bg-branco${naBusca ? ' max-lg:pb-[calc(4rem_+_env(safe-area-inset-bottom,0px))]' : ''}`}>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-controle bg-preto px-4 py-2 text-sobre-preto focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {texto.pularParaConteudo}
      </a>
      <AvisoModoDesenvolvimento />

      <header className="sticky top-0 z-40 bg-preto text-sobre-preto">
        <div className="mx-auto flex h-[72px] w-full max-w-[1440px] min-w-0 items-center gap-x-10 px-[clamp(20px,5vw,72px)]">
          <Link
            to={CAMINHOS.inicio}
            onClick={fecharMenu}
            aria-label={texto.irInicio}
            className="inline-flex min-h-11 shrink-0 items-center rounded-controle focus-visible:outline-acento-foco-sobre-preto"
          >
            <Logotipo tema="escuro" />
          </Link>

          <nav aria-label={texto.navegacaoPrincipal} className="hidden min-w-0 flex-1 lg:block">
            <ul className="flex items-center gap-x-7">
              {LINKS_NAVEGACAO.map((link) => (
                <li key={link.para}>
                  <NavLink to={link.para} end={link.exato} className={classesLinkDesktop}>
                    {link.rotulo}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="hidden min-w-0 items-center gap-3 lg:flex">
            {autenticado && usuario ? (
              <>
                {/* Alvo de 44 px: !min-h-11 vence o min-h-10 (40 px) do tamanho pequeno, sem mudar o desenho. */}
                {usuario.perfil === 'funcionario' && (
                  <BotaoLink to={CAMINHOS.backOffice} variante="sobrePretoContornado" tamanho="pequeno" className="shrink-0 !min-h-11">
                    {texto.backOffice}
                  </BotaoLink>
                )}
                {/* O nome longo corta com reticências; o nome inteiro fica no atributo title. */}
                <span
                  className="flex min-w-0 max-w-[14rem] items-center gap-1 text-corpo-denso text-sobre-preto-secundario"
                  title={usuario.nome}
                >
                  <span className="shrink-0">{texto.ola}</span>
                  <span className="min-w-0 truncate font-semibold text-sobre-preto">{usuario.nome}</span>
                </span>
                <Botao variante="sobrePretoContornado" className="shrink-0" onClick={aoSair}>
                  {texto.sair}
                </Botao>
              </>
            ) : (
              <BotaoLink to={CAMINHOS.entrar} variante="sobrePretoContornado" className="px-5">
                {texto.entrar}
              </BotaoLink>
            )}
          </div>

          <button
            ref={botaoMenuCelular}
            type="button"
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-controle text-sobre-preto hover:bg-preto-superficie focus-visible:outline-acento-foco-sobre-preto lg:hidden"
            aria-expanded={menuAberto}
            aria-controls={idMenuCelular}
            aria-label={menuAberto ? texto.fecharMenu : texto.abrirMenu}
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <Icone nome={menuAberto ? 'close' : 'menu'} tamanho={24} />
          </button>
        </div>

        <nav
          id={idMenuCelular}
          aria-label={texto.navegacaoCelular}
          className={`${menuAberto ? 'block' : 'hidden'} max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-preto-borda bg-preto px-5 pb-5 pt-2 lg:hidden`}
        >
          <ul className="flex flex-col gap-1">
            {LINKS_NAVEGACAO.map((link) => (
              <li key={link.para}>
                <NavLink to={link.para} end={link.exato} className={classesLinkMobile} onClick={fecharMenu}>
                  {link.rotulo}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2 border-t border-preto-borda pt-3">
            {autenticado && usuario ? (
              <>
                <p className="px-3 text-corpo-denso text-sobre-preto-secundario">
                  {texto.ola} <span className="font-semibold text-sobre-preto">{usuario.nome}</span>
                </p>
                {usuario.perfil === 'funcionario' && (
                  <BotaoLink
                    to={CAMINHOS.backOffice}
                    variante="sobrePretoContornado"
                    larguraTotal
                    onClick={fecharMenu}
                  >
                    {texto.backOffice}
                  </BotaoLink>
                )}
                <Botao variante="sobrePretoContornado" larguraTotal onClick={aoSair}>
                  {texto.sair}
                </Botao>
              </>
            ) : (
              <BotaoLink to={CAMINHOS.entrar} variante="sobrePretoContornado" larguraTotal onClick={fecharMenu}>
                {texto.entrar}
              </BotaoLink>
            )}
          </div>
        </nav>
      </header>

      <main id="conteudo" tabIndex={-1} className="flex-1 focus:outline-none">
        <Suspense fallback={<CarregandoPagina />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="bg-preto text-sobre-preto-secundario">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-10 gap-y-4 px-[clamp(20px,5vw,72px)] py-10 text-corpo-denso">
          <span className="text-sobre-preto">
            <Logotipo tema="escuro" tamanho="backoffice" />
          </span>
          <p>{texto.rodape(ANO_ATUAL)}</p>
        </div>
      </footer>

      {naBusca && (
        <nav
          aria-label={busca.navegacaoMovel}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-linha bg-branco pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
        >
          <ul className="grid grid-cols-4">
            {ATALHOS_ALUGUEL.map(({ para, rotulo, icone }) => {
              const aluguel = para === CAMINHOS.inicio;
              return (
                <li key={para} className="min-w-0">
                  <Link
                    to={para}
                    aria-current={aluguel ? (noInicio ? 'page' : 'true') : undefined}
                    className={`${CLASSES_ATALHO_MOVEL} ${aluguel
                      ? 'border-t-acento text-preto'
                      : 'border-t-transparent text-texto-secundario hover:bg-cinza-medio'}`}
                    onClick={fecharMenu}
                  >
                    <Icone nome={icone} tamanho={22} />
                    <span className="min-w-0 break-words">{rotulo}</span>
                  </Link>
                </li>
              );
            })}
            <li className="min-w-0">
              <button
                type="button"
                aria-expanded={menuAberto}
                aria-controls={idMenuCelular}
                className={`${CLASSES_ATALHO_MOVEL} border-t-transparent text-texto-secundario hover:bg-cinza-medio`}
                onClick={alternarMenuPeloAtalho}
              >
                <Icone nome="account_circle" tamanho={22} />
                {busca.conta}
              </button>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
