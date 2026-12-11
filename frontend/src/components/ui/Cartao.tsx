import type { ReactNode } from 'react';

export interface CartaoProps {
  /** Título da seção do cartão. */
  titulo?: string;
  /** Texto de apoio abaixo do título. */
  descricao?: string;
  /** Ações no canto do cabeçalho (botões, links). */
  acoes?: ReactNode;
  children: ReactNode;
  /** Remove o espaçamento interno do corpo (ex.: cartão que contém uma Tabela). */
  semEspacamento?: boolean;
  className?: string;
}

/**
 * Cartão (`.cd` do protótipo): borda de 1 px `linha`, canto de 12 px e sem sombra. Para que serve: agrupar um formulário ou
 * um painel lateral. Título em 20 px peso 700, com linha de separação embaixo do cabeçalho.
 * Exemplo: `<Cartao titulo="Dados do veículo" descricao="Confira antes de salvar">...</Cartao>`.
 */
export function Cartao({ titulo, descricao, acoes, children, semEspacamento = false, className = '' }: CartaoProps) {
  const temCabecalho = Boolean(titulo || descricao || acoes);

  return (
    <section className={`rounded-painel border border-linha bg-branco ${className}`}>
      {temCabecalho && (
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-linha px-6 py-4">
          <div>
            {titulo && <h2 className="text-titulo-secao text-preto">{titulo}</h2>}
            {descricao && <p className="mt-1 text-corpo-denso text-texto-secundario">{descricao}</p>}
          </div>
          {acoes && <div className="flex items-center gap-2">{acoes}</div>}
        </header>
      )}
      <div className={semEspacamento ? '' : 'p-6'}>{children}</div>
    </section>
  );
}
