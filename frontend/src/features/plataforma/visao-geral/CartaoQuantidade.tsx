import { useId } from 'react';
import { Link } from 'react-router-dom';
import { LinkAcao } from '@/components/ui/LinkAcao';
import { formatarNumero } from '@/lib/formatters';
import { ESTADO_ORIGEM_VISAO } from '@/features/plataforma/visao-geral/visaoGeralParametros';

/** Linha de um item: rótulo e quantidade. Com `para`, o rótulo é um link (`<a>` de verdade). */
export interface LinhaQuantidade {
  rotulo: string;
  quantidade: number;
  para?: string;
}

/** Destino do item: o endereço da lista e o texto do link ("Ver reservas"). */
export interface DestinoCartao {
  para: string;
  verbo: string;
}

/** Tema da seção: `claro` (seção Agora, sobre branco) ou `escuro` (cartão preto "No período"). */
export type TemaVisao = 'claro' | 'escuro';

const CLASSES_TEMA: Record<
  TemaVisao,
  { texto: string; valor: string; link: string; hover: string; foco: string }
> = {
  claro: {
    texto: 'text-texto-secundario',
    valor: 'font-semibold text-preto',
    link: 'text-preto',
    hover: 'hover:text-texto-secundario',
    foco: 'focus-visible:outline-acento',
  },
  escuro: {
    texto: 'text-sobre-preto-secundario',
    valor: 'font-semibold text-sobre-preto',
    link: 'text-sobre-preto',
    hover: 'hover:text-sobre-preto-secundario',
    foco: 'focus-visible:outline-acento-foco-sobre-preto',
  },
};

/**
 * Link de uma linha. O nome acessível junta o título do item e o rótulo da linha ("Reservas feitas Cancelada"), para que
 * dois links com o mesmo texto se distingam pelo item.
 */
function LinhaLink({ rotulo, para, idTitulo, tema }: { rotulo: string; para: string; idTitulo?: string; tema: TemaVisao }) {
  const idLink = useId();
  const classes = CLASSES_TEMA[tema];
  return (
    <Link
      id={idLink}
      to={para}
      aria-labelledby={idTitulo !== undefined ? `${idTitulo} ${idLink}` : undefined}
      className={`inline-flex min-h-11 items-center underline underline-offset-link transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 ${classes.link} ${classes.hover} ${classes.foco}`}
    >
      {rotulo}
    </Link>
  );
}

/**
 * Linhas de um item: a que tem `para` é link; as outras são texto. Lista vazia não aparece. `idTitulo` é o id do título do
 * item, que entra no nome acessível de cada link.
 */
export function ListaLinhas({
  linhas,
  idTitulo,
  tema = 'claro',
}: {
  linhas: readonly LinhaQuantidade[];
  idTitulo?: string;
  tema?: TemaVisao;
}) {
  if (linhas.length === 0) return null;
  const classes = CLASSES_TEMA[tema];
  return (
    <ul className={`flex flex-col text-corpo-denso ${classes.texto}`}>
      {linhas.map((linha) => (
        <li key={linha.rotulo} className="flex items-center justify-between gap-3">
          {linha.para !== undefined ? (
            <LinhaLink rotulo={linha.rotulo} para={linha.para} idTitulo={idTitulo} tema={tema} />
          ) : (
            <span>{linha.rotulo}</span>
          )}
          <span className={classes.valor}>{formatarNumero(linha.quantidade)}</span>
        </li>
      ))}
    </ul>
  );
}

export interface ItemVisaoProps {
  titulo: string;
  quantidade: number;
  /** Texto de apoio abaixo do título (ex.: "2 locadoras desativadas"). */
  subtitulo?: string;
  linhas?: readonly LinhaQuantidade[];
  /** Com destino, o link "Ver ..." leva à lista com as datas e a situação do item. */
  destino?: DestinoCartao;
}

/**
 * Item da seção "Agora" (protótipo `.sr`): título e apoio à esquerda, número grande e o link "Ver ..." à direita. O título tem
 * id, e o link usa o título como parte do nome acessível.
 */
export function ItemVisao({ titulo, quantidade, subtitulo, linhas = [], destino }: ItemVisaoProps) {
  const idTitulo = useId();
  const idLink = useId();
  return (
    <section
      aria-labelledby={idTitulo}
      className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-linha py-4 first:border-preto"
    >
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
        <h3 id={idTitulo} className="text-subtitulo text-preto">
          {titulo}
        </h3>
        {subtitulo !== undefined && <p className="text-corpo-denso text-texto-secundario">{subtitulo}</p>}
        <ListaLinhas linhas={linhas} idTitulo={idTitulo} tema="claro" />
      </div>
      <p className="min-w-[88px] text-right text-numero-linha largura-125 text-preto">{formatarNumero(quantidade)}</p>
      {destino !== undefined && (
        <LinkAcao
          id={idLink}
          to={destino.para}
          state={ESTADO_ORIGEM_VISAO}
          aria-labelledby={`${idTitulo} ${idLink}`}
          className="min-w-[150px] justify-end"
        >
          {destino.verbo}
        </LinkAcao>
      )}
    </section>
  );
}

export interface CartaoPeriodoProps {
  titulo: string;
  quantidade: number;
  destino: DestinoCartao;
  linhas?: readonly LinhaQuantidade[];
}

/** Um número do cartão preto "No período" (protótipo `.dg2`): título, número grande, link e linhas de situação. */
export function CartaoPeriodo({ titulo, quantidade, destino, linhas = [] }: CartaoPeriodoProps) {
  const idTitulo = useId();
  const idLink = useId();
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-1 border-t border-preto-borda py-4">
      <h3 id={idTitulo} className="text-apoio-leitura text-sobre-preto-secundario">
        {titulo}
      </h3>
      <p className="text-numero-grande largura-125 text-sobre-preto">{formatarNumero(quantidade)}</p>
      <LinkAcao
        id={idLink}
        to={destino.para}
        state={ESTADO_ORIGEM_VISAO}
        tema="sobrePreto"
        aria-labelledby={`${idTitulo} ${idLink}`}
        className="self-start"
      >
        {destino.verbo}
      </LinkAcao>
      <ListaLinhas linhas={linhas} idTitulo={idTitulo} tema="escuro" />
    </section>
  );
}
