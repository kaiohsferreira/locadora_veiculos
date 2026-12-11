import { Suspense } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { AvisoModoDesenvolvimento } from '@/components/AvisoModoDesenvolvimento';
import { Logotipo } from '@/components/Logotipo';
import garagem from '@/assets/redesign/garagem.jpg';
import {
  ACESSO_FAIXA_VOLTAR,
  ACESSO_MARCA_ROTULO_LINK,
  ACESSO_PULAR_CONTEUDO,
  MENSAGEM_CARREGANDO,
  mensagemRodapeAcesso,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

/** Ano exibido no rodapé (calculado uma vez, ao carregar a aplicação). */
const ANO_ATUAL = new Date().getFullYear();

/**
 * Layout das telas sobre a garagem (/entrar, /recuperar-senha, /redefinir-senha e /entrar/vincular-google): foto da
 * garagem em tela cheia, com degradê escuro em cima e embaixo, marca e "Voltar ao início" no topo e o rodapé de
 * copyright. Sem menu do site. Redesenhado em 11/12/2026 (protótipo Acesso.html); as páginas põem o título e a barra.
 */
export function LayoutAcesso() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-preto [&_:focus-visible]:outline-acento-foco-sobre-preto">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-bloco bg-branco px-4 py-2 text-corpo-denso font-semibold text-preto focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {ACESSO_PULAR_CONTEUDO}
      </a>

      {/* Foto decorativa: sem texto alternativo (o título da página já diz o assunto). */}
      <img
        src={garagem}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full origin-[40%_62%] object-cover object-left motion-safe:animate-assentar"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-preto/80 to-preto/0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-preto/[0.88] to-preto/0"
      />

      <AvisoModoDesenvolvimento />

      <header className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-[clamp(20px,5vw,68px)] pt-5">
        <Link
          to={CAMINHOS.inicio}
          aria-label={ACESSO_MARCA_ROTULO_LINK}
          className="flex min-h-11 items-center rounded-miudo"
        >
          <Logotipo tema="escuro" />
        </Link>
        <Link
          to={CAMINHOS.inicio}
          className="flex min-h-11 items-center text-apoio-leitura font-semibold text-branco underline underline-offset-[3px] transition-colors hover:text-sobre-preto-secundario motion-reduce:transition-none"
        >
          {ACESSO_FAIXA_VOLTAR}
        </Link>
      </header>

      <main
        id="conteudo"
        tabIndex={-1}
        className="relative flex flex-1 flex-col px-[clamp(20px,5vw,68px)] pb-[18px] pt-7 focus:outline-none"
      >
        <Suspense
          fallback={
            <output className="flex items-center gap-2.5 pt-10 text-corpo-denso text-sobre-preto-secundario">
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
              />
              <span>{MENSAGEM_CARREGANDO}</span>
            </output>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <footer className="relative px-[clamp(20px,5vw,68px)] pb-6">
        <p className="text-rodape-garagem text-sobre-preto-apagado">{mensagemRodapeAcesso(ANO_ATUAL)}</p>
      </footer>
    </div>
  );
}
