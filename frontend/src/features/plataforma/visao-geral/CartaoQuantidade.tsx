import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatarNumero } from '@/lib/formatters';
import { ESTADO_ORIGEM_VISAO } from '@/features/plataforma/visao-geral/visaoGeralParametros';

/** Linha de um cartão: rótulo e quantidade. Com `para`, a linha inteira é um link (`<a>` de verdade). */
export interface LinhaQuantidade {
  rotulo: string;
  quantidade: number;
  para?: string;
}

/** Destino do cartão inteiro: o endereço da lista e o texto do link ("Ver reservas"). */
export interface DestinoCartao {
  para: string;
  verbo: string;
}

/**
 * Casca comum dos cartões da visão (mesmo visual dos cartões do back office). O título tem id, e os links do cartão usam o
 * título como parte do nome acessível: assim, dois links com o mesmo texto ("Cancelada") se distinguem pelo cartão.
 */
export function CartaoVisao({
  titulo,
  idTitulo,
  children,
}: {
  titulo: string;
  idTitulo: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-cartao bg-branco p-4 shadow-cartao">
      <h3 id={idTitulo} className="text-corpo-denso font-semibold text-texto">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

export interface CartaoQuantidadeProps {
  titulo: string;
  quantidade: number;
  /** Rótulo sobre o número, quando o número é o total ("Total"). */
  legendaNumero?: string;
  /** Com destino, o bloco do número é um link; sem destino, o número é só texto. */
  destino?: DestinoCartao;
  linhas?: readonly LinhaQuantidade[];
}

/** Cartão com um número. Zero aparece como 0 (o formatador devolve o texto do número, nunca vazio). */
export function CartaoQuantidade({ titulo, quantidade, legendaNumero, destino, linhas = [] }: CartaoQuantidadeProps) {
  const idTitulo = useId();
  const idLink = useId();
  const miolo = (
    <>
      {legendaNumero !== undefined && <span className="text-legenda text-texto-suave">{legendaNumero}</span>}
      <span className="text-titulo text-navy">{formatarNumero(quantidade)}</span>
      {destino !== undefined && <span className="text-corpo-denso font-semibold text-navy underline">{destino.verbo}</span>}
    </>
  );
  return (
    <CartaoVisao titulo={titulo} idTitulo={idTitulo}>
      {destino !== undefined ? (
        <Link
          id={idLink}
          to={destino.para}
          state={ESTADO_ORIGEM_VISAO}
          aria-labelledby={`${idTitulo} ${idLink}`}
          className="flex flex-col gap-1 rounded focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {miolo}
        </Link>
      ) : (
        <div className="flex flex-col gap-1">{miolo}</div>
      )}
      <ListaLinhas linhas={linhas} idTitulo={idTitulo} />
    </CartaoVisao>
  );
}

/**
 * Linhas de um cartão: a que tem `para` é link; as outras são texto. Lista vazia não aparece. `idTitulo` é o id do título do
 * cartão, que entra no nome acessível de cada link.
 */
export function ListaLinhas({ linhas, idTitulo }: { linhas: readonly LinhaQuantidade[]; idTitulo?: string }) {
  if (linhas.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1 border-t border-borda pt-3">
      {linhas.map((linha) => (
        <li key={linha.rotulo} className="flex items-center justify-between gap-3 text-corpo-denso">
          {linha.para !== undefined ? (
            <LinhaLink rotulo={linha.rotulo} para={linha.para} idTitulo={idTitulo} />
          ) : (
            <span className="text-texto-suave">{linha.rotulo}</span>
          )}
          <span className="font-semibold text-texto">{formatarNumero(linha.quantidade)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Link de uma linha. O nome acessível junta o título do cartão e o rótulo da linha ("Reservas feitas Cancelada"). */
function LinhaLink({ rotulo, para, idTitulo }: { rotulo: string; para: string; idTitulo?: string }) {
  const idLink = useId();
  return (
    <Link
      id={idLink}
      to={para}
      aria-labelledby={idTitulo !== undefined ? `${idTitulo} ${idLink}` : undefined}
      className="text-navy underline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {rotulo}
    </Link>
  );
}
