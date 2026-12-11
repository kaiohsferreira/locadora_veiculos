import { useRef, type RefObject } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import {
  MENSAGEM_CLIENTES_DESCRICAO,
  MENSAGEM_CLIENTES_TITULO,
  MENSAGEM_FUNCIONARIOS_DESCRICAO,
  MENSAGEM_FUNCIONARIOS_TITULO,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { AbasUsuarios } from '../componentes/AbasUsuarios';

/** O que o layout entrega às páginas pelo contexto do `Outlet`: a referência do único `h1` da tela (destino do foco). */
export interface ContextoUsuariosPlataforma {
  refTitulo: RefObject<HTMLHeadingElement>;
}

/**
 * Layout das telas de usuários da plataforma (protótipo `PlFuncionarios.html` e `PlClientes.html`). Desenha, nesta ordem: o
 * contêiner do back office, o cabeçalho (título em `h1` e descrição da aba atual), as abas e a página (`Outlet`). Trocar de
 * aba troca só a página: o link da aba não é remontado e o foco fica nele. Há um `h1` só, e as páginas recebem a referência.
 */
export default function LayoutUsuariosPlataforma() {
  // Mesmo critério do NavLink (barra final e caixa não mudam a aba): a aba de clientes é a que casa com o caminho.
  const clientes = useMatch(CAMINHOS.plataformaUsuariosClientes) !== null;
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const contexto: ContextoUsuariosPlataforma = { refTitulo };

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={clientes ? MENSAGEM_CLIENTES_TITULO : MENSAGEM_FUNCIONARIOS_TITULO}
        refTitulo={refTitulo}
        descricao={clientes ? MENSAGEM_CLIENTES_DESCRICAO : MENSAGEM_FUNCIONARIOS_DESCRICAO}
      />
      <AbasUsuarios />
      <Outlet context={contexto} />
    </ConteudoBackOffice>
  );
}
