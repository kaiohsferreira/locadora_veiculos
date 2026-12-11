import { Suspense, useCallback, useId, useRef, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { AvisoModoDesenvolvimento } from '@/components/AvisoModoDesenvolvimento';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { Logotipo } from '@/components/Logotipo';
import { Icone } from '@/components/ui/Icone';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import {
  MENSAGEM_ABRIR_MENU,
  MENSAGEM_CABECALHO_ADMINISTRACAO_PLATAFORMA,
  MENSAGEM_LINK_LOGO_PLATAFORMA,
  MENSAGEM_LINK_LOGO_VISAO_GERAL,
  MENSAGEM_NOME_PLATAFORMA,
  MENSAGEM_NOME_SISTEMA_PADRAO,
  MENSAGEM_PULAR_CONTEUDO,
  MENSAGEM_ROTULO_BACK_OFFICE,
  MENSAGEM_VER_SITE,
} from '@/lib/mensagensBackOffice';
import { CAMINHOS } from '@/routes/caminhos';
import { BotaoSairBackOffice, IdentidadeUsuarioBackOffice, NavegacaoModulosBackOffice } from './ConteudoMenuBackOffice';
import { useMundoMenu } from './menuMundo';
import { GavetaMenuBackOffice } from './GavetaMenuBackOffice';

/** Links de ida e volta no cabeçalho (mesmo estilo do "Ver site"). */
const CLASSE_LINK_CABECALHO =
  'inline-flex min-h-11 items-center text-corpo-denso text-sobre-preto-secundario underline underline-offset-[3px] hover:text-sobre-preto max-sm:hidden';

/**
 * Layout do back office (redesign O1): cabeçalho preto de duas linhas, sem menu lateral. Linha 1: abrir menu (só abaixo de lg),
 * logotipo, nome do mundo (locadora ou "Administração Plataforma AutoVia"), Ver site, link para o outro mundo (quem vê os
 * dois), pessoa com o cargo e Sair. Linha 2 (a partir de lg): os módulos do mundo atual, com o ativo sublinhado. Abaixo de
 * lg a linha 2 some e o botão "Abrir menu" abre a gaveta com os mesmos módulos. O `main` não tem padding.
 */
export function LayoutBackOffice() {
  const { usuario } = useAutenticacao();
  const { naPlataforma, linkOutroMundo } = useMundoMenu();
  const nomeLocadora = usuario?.empresaNomeFantasia || MENSAGEM_NOME_SISTEMA_PADRAO;
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const refBotaoMenu = useRef<HTMLButtonElement>(null);
  const refConteudo = useRef<HTMLElement>(null);
  const idGaveta = useId();
  const abrirGaveta = useCallback(() => setGavetaAberta(true), []);
  const fecharGaveta = useCallback(() => setGavetaAberta(false), []);

  const logo = naPlataforma
    ? { para: CAMINHOS.plataformaVisaoGeral, rotulo: MENSAGEM_LINK_LOGO_PLATAFORMA }
    : { para: CAMINHOS.visaoGeral, rotulo: MENSAGEM_LINK_LOGO_VISAO_GERAL };

  return (
    <div className="min-h-screen bg-branco">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-controle bg-acento px-4 py-2 text-branco focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {MENSAGEM_PULAR_CONTEUDO}
      </a>

      {gavetaAberta && (
        <GavetaMenuBackOffice
          id={idGaveta}
          aoFechar={fecharGaveta}
          refGatilho={refBotaoMenu}
          refConteudo={refConteudo}
        />
      )}

      <div className="flex min-h-screen flex-col">
        <AvisoModoDesenvolvimento />
        <header className="sticky top-0 z-20 bg-preto text-sobre-preto">
          <div className="flex min-h-[60px] items-center justify-between gap-4 px-margem-pagina py-2 sm:gap-8">
            <div className="flex min-w-0 items-center gap-3 sm:gap-5">
              <button
                ref={refBotaoMenu}
                type="button"
                onClick={abrirGaveta}
                aria-label={MENSAGEM_ABRIR_MENU}
                aria-expanded={gavetaAberta}
                aria-controls={gavetaAberta ? idGaveta : undefined}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-controle text-sobre-preto-secundario transition-colors hover:bg-preto-superficie hover:text-sobre-preto lg:hidden"
              >
                <Icone nome="menu" />
              </button>
              <Link to={logo.para} aria-label={logo.rotulo} className="inline-flex min-h-11 shrink-0 items-center">
                <Logotipo tema="escuro" tamanho="backoffice" />
              </Link>
              <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-preto-borda md:block" />
              {naPlataforma ? (
                <p className="hidden min-w-0 max-w-[18rem] truncate text-corpo-denso text-sobre-preto-apagado md:block" title={`${MENSAGEM_CABECALHO_ADMINISTRACAO_PLATAFORMA} ${MENSAGEM_NOME_PLATAFORMA}`}>
                  {MENSAGEM_CABECALHO_ADMINISTRACAO_PLATAFORMA}{' '}
                  <span className="font-semibold text-sobre-preto">{MENSAGEM_NOME_PLATAFORMA}</span>
                </p>
              ) : (
                <p className="hidden min-w-0 max-w-[18rem] truncate text-corpo-denso text-sobre-preto-apagado md:block" title={`${MENSAGEM_ROTULO_BACK_OFFICE} ${nomeLocadora}`}>
                  {MENSAGEM_ROTULO_BACK_OFFICE}{' '}
                  <span className="font-semibold text-sobre-preto">{nomeLocadora}</span>
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-4 lg:gap-6">
              <Link to={CAMINHOS.inicio} className={CLASSE_LINK_CABECALHO}>
                {MENSAGEM_VER_SITE}
              </Link>
              {linkOutroMundo !== null && (
                <Link to={linkOutroMundo.para} className={CLASSE_LINK_CABECALHO}>
                  {linkOutroMundo.rotulo}
                </Link>
              )}
              <IdentidadeUsuarioBackOffice className="hidden lg:flex" />
              <BotaoSairBackOffice />
            </div>
          </div>
          {!gavetaAberta && <NavegacaoModulosBackOffice />}
        </header>

        <main ref={refConteudo} id="conteudo" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
          <Suspense fallback={<CarregandoPagina />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
