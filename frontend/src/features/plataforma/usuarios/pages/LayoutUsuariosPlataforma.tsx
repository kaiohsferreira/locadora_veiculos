import { useRef, type RefObject } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import {
  MENSAGEM_CLIENTES_DESCRICAO,
  MENSAGEM_CLIENTES_TITULO,
  MENSAGEM_FUNCIONARIOS_DESCRICAO,
  MENSAGEM_FUNCIONARIOS_TITULO,
  MENSAGEM_PLATAFORMA_MENU,
  MENSAGEM_PLATAFORMA_USUARIOS,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { AbasUsuarios } from '../componentes/AbasUsuarios';

/** O que o layout entrega às páginas pelo contexto do `Outlet`: a referência do único `h1` da tela (destino do foco). */
export interface ContextoUsuariosPlataforma {
  refTitulo: RefObject<HTMLHeadingElement>;
}

/**
 * Layout das telas de usuários da plataforma. Desenha, nesta ordem: trilha, título (`h1`), descrição, abas e a página atual
 * (`Outlet`). O título e a descrição são os da aba em que a pessoa está. Como é rota pai sem caminho, trocar de aba troca só
 * a página: o link da aba não é remontado e o foco fica nele. Há um `h1` só, e as páginas recebem a referência dele.
 */
export default function LayoutUsuariosPlataforma() {
  // Mesmo critério do NavLink (barra final e caixa não mudam a aba): a aba de clientes é a que casa com o caminho.
  const clientes = useMatch(CAMINHOS.plataformaUsuariosClientes) !== null;
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const contexto: ContextoUsuariosPlataforma = { refTitulo };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-legenda font-semibold uppercase tracking-wide text-texto-suave">
          <span className="text-texto">{MENSAGEM_PLATAFORMA_MENU}</span>
          <span aria-hidden="true">•</span>
          <span>{MENSAGEM_PLATAFORMA_USUARIOS}</span>
        </div>
        <h1 ref={refTitulo} tabIndex={-1} className="text-titulo text-navy focus:outline-none">
          {clientes ? MENSAGEM_CLIENTES_TITULO : MENSAGEM_FUNCIONARIOS_TITULO}
        </h1>
        <p className="mt-1 text-corpo text-texto-suave">
          {clientes ? MENSAGEM_CLIENTES_DESCRICAO : MENSAGEM_FUNCIONARIOS_DESCRICAO}
        </p>
      </header>
      <AbasUsuarios />
      <Outlet context={contexto} />
    </div>
  );
}
