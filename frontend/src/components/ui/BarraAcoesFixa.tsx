import type { ReactNode } from 'react';

export interface BarraAcoesFixaProps {
  /** Botões à direita (ex.: "Avançar"). */
  children: ReactNode;
  /** Botões à esquerda, como o "Voltar" do protótipo (`.ab`). Opcional; sem ele, a barra fica como antes. */
  esquerda?: ReactNode;
  /**
   * Nome acessível da barra. Quando informado, a própria barra vira uma região (`section` com `aria-label`), sem um
   * elemento a mais por fora: a barra continua filha direta do contêiner da página, para o `sticky` colar na base.
   */
  rotulo?: string;
  className?: string;
}

/**
 * Barra fixa de ações no rodapé (`.ab` do protótipo): linha fina em cima, fundo branco, colada na base da janela, com os
 * botões alinhados à direita (e, se houver, os da esquerda). Para que serve: manter voltar e avançar sempre à vista num fluxo
 * em etapas. A barra fica no fim da página quando o conteúdo é curto. Exemplo:
 * `<BarraAcoesFixa esquerda={<Botao variante="secundario">Voltar</Botao>}><Botao>Avançar</Botao></BarraAcoesFixa>`.
 */
export function BarraAcoesFixa({ children, esquerda, rotulo, className = '' }: BarraAcoesFixaProps) {
  const classes = `sticky bottom-0 z-10 mt-auto flex flex-wrap items-center gap-3 border-t border-linha bg-branco px-margem-pagina py-3.5 ${className}`;
  const conteudo = (
    <>
      {esquerda !== undefined && <div className="flex flex-wrap items-center gap-2">{esquerda}</div>}
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </>
  );
  if (rotulo !== undefined) {
    return (
      <section aria-label={rotulo} className={classes}>
        {conteudo}
      </section>
    );
  }
  return <div className={classes}>{conteudo}</div>;
}
