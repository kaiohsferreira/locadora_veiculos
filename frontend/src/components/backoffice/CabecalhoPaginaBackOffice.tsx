import type { ReactNode, RefObject } from 'react';
import { TrilhaBackOffice } from '@/components/TrilhaBackOffice';

export interface CabecalhoPaginaBackOfficeProps {
  /** Título da página, em `h1` (uma por página). */
  titulo: string;
  /**
   * Referência do `h1`, para a tela devolver o foco ao título (ex.: ao trocar de página). Opcional, acrescentado em
   * 11/12/2026; sem ela, o `h1` sai como antes.
   */
  refTitulo?: RefObject<HTMLHeadingElement>;
  /** Trilha de navegação acima do título (ex.: ["Frota", "Jeep Renegade"]). Opcional. */
  trilha?: readonly string[];
  /** Nome acessível da trilha. Padrão: "Trilha de navegação". */
  rotuloTrilha?: string;
  /** Texto de apoio abaixo do título, em texto secundário. Opcional. */
  descricao?: ReactNode;
  /** Ações à direita do título (botões, seletor de período). Opcional; em celular descem para baixo do título. */
  acoes?: ReactNode;
  /** Selo pequeno ao lado do título, na mesma linha (ex.: trimestre "Q4 Operacional"). Opcional; sem ele, nada muda. */
  selo?: ReactNode;
}

/**
 * Cabeçalho de página do back office (`.hd` do protótipo): trilha opcional, título em `h1` na largura 125% e descrição,
 * com as ações à direita. Abaixo de 640 px as ações quebram para uma coluna. Exemplo:
 * `<CabecalhoPaginaBackOffice titulo="Gestão de frota" descricao="Controle geral de veículos." acoes={<Botao>Cadastrar</Botao>} />`.
 */
export function CabecalhoPaginaBackOffice({
  titulo,
  refTitulo,
  trilha,
  rotuloTrilha,
  descricao,
  acoes,
  selo,
}: CabecalhoPaginaBackOfficeProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-x-8">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {trilha && trilha.length > 0 && <TrilhaBackOffice itens={trilha} rotulo={rotuloTrilha} />}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1
            ref={refTitulo}
            tabIndex={refTitulo ? -1 : undefined}
            className={`text-titulo-pagina largura-125 text-preto${refTitulo ? ' focus:outline-none' : ''}`}
          >
            {titulo}
          </h1>
          {selo}
        </div>
        {descricao && <p className="text-corpo text-texto-secundario">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-3">{acoes}</div>}
    </div>
  );
}
