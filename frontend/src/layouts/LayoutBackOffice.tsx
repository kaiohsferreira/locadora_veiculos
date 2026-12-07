import { Suspense, useCallback, useId, useRef, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { AvisoModoDesenvolvimento } from '@/components/AvisoModoDesenvolvimento';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { Icone } from '@/components/ui/Icone';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { MENSAGEM_ABRIR_MENU } from '@/lib/mensagensBackOffice';
import { CAMINHOS } from '@/routes/caminhos';
import { ConteudoMenuBackOffice } from './ConteudoMenuBackOffice';
import { GavetaMenuBackOffice } from './GavetaMenuBackOffice';

/**
 * Layout do back office. A partir de lg (1024 px): menu lateral fixo em navy, com o conteúdo recuado 256 px.
 * Abaixo de lg: sem lateral; o botão "Abrir menu" do cabeçalho abre o mesmo menu numa gaveta pela esquerda.
 */
export function LayoutBackOffice() {
  const { usuario } = useAutenticacao();
  const nomeLocadora = usuario?.empresaNomeFantasia;
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const refBotaoMenu = useRef<HTMLButtonElement>(null);
  const refConteudo = useRef<HTMLElement>(null);
  const idGaveta = useId();
  const abrirGaveta = useCallback(() => setGavetaAberta(true), []);
  const fecharGaveta = useCallback(() => setGavetaAberta(false), []);

  return (
    <div className="min-h-screen bg-offwhite">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-orange px-4 py-2 text-branco focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>

      {!gavetaAberta && (
        <aside className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-64 flex-col bg-navy text-branco">
          <ConteudoMenuBackOffice />
        </aside>
      )}

      {gavetaAberta && (
        <GavetaMenuBackOffice
          id={idGaveta}
          aoFechar={fecharGaveta}
          refGatilho={refBotaoMenu}
          refConteudo={refConteudo}
        />
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <AvisoModoDesenvolvimento />
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-borda bg-branco px-4 md:px-6 lg:px-8">
          <div className="flex items-center gap-2 max-lg:min-w-0 max-lg:flex-1">
            <button
              ref={refBotaoMenu}
              type="button"
              onClick={abrirGaveta}
              aria-label={MENSAGEM_ABRIR_MENU}
              aria-expanded={gavetaAberta}
              aria-controls={gavetaAberta ? idGaveta : undefined}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-texto-suave transition-colors hover:bg-offwhite hover:text-navy lg:hidden"
            >
              <Icone nome="menu" />
            </button>
            <p className="text-corpo-denso text-texto-suave max-lg:min-w-0 max-lg:truncate">
              <span className="font-semibold text-navy">{nomeLocadora || 'AutoVia'}</span>
              <span aria-hidden="true"> / </span>
              Back office
            </p>
          </div>
          <Link
            to={CAMINHOS.inicio}
            className="inline-flex items-center gap-1 text-corpo-denso font-medium text-navy hover:underline max-lg:shrink-0"
          >
            <Icone nome="open_in_new" tamanho={18} />
            Ver site
          </Link>
        </header>

        <main ref={refConteudo} id="conteudo" tabIndex={-1} className="flex-1 px-4 py-6 md:px-6 lg:px-8 focus:outline-none">
          <Suspense fallback={<CarregandoPagina />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
