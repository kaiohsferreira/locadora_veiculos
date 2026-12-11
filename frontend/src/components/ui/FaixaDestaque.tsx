import type { ReactNode } from 'react';

export interface FaixaDestaqueProps {
  /** Título da página, em `h1` (uma por página). */
  titulo: string;
  /** Texto de apoio abaixo do título. Opcional. */
  descricao?: ReactNode;
  /** Situação do registro, normalmente uma `Etiqueta` (ex.: "Reservado"). Opcional. */
  situacao?: ReactNode;
  /** Informação principal à direita (ex.: total previsto, placa). Opcional. */
  informacao?: ReactNode;
  /** Ações à direita, como `Botao` (variantes sobre preto). Opcional. */
  acoes?: ReactNode;
  /** Trilha de navegação acima da linha do título (ex.: "Aluguel de carros / SUV / veículo"). Opcional. */
  trilha?: ReactNode;
  /** `padrao` (recuo das faixas do back office), `pagina` (mesmo recuo do conteúdo da página do portal) ou `pagina-ampla` (faixa de página inteira com respiro maior, tela de confirmação de locadora). Padrão: padrao. */
  preenchimento?: 'padrao' | 'pagina' | 'pagina-ampla';
  /** Situação ao lado do título, na mesma linha (protótipo BoSinistro). Sem ela, a situação fica acima do título (padrão). */
  situacaoAoLado?: boolean;
  /** Classes do título, no lugar das padrão (tamanho de título de página). Opcional. */
  classeTitulo?: string;
  /** Classes da descrição, no lugar das padrão. Opcional. */
  classeDescricao?: string;
  className?: string;
}

const PREENCHIMENTO: Readonly<Record<'padrao' | 'pagina' | 'pagina-ampla', string>> = {
  padrao: 'px-[clamp(16px,3.5vw,48px)] py-7',
  pagina: 'px-[clamp(20px,5vw,72px)] pb-6 pt-5',
  'pagina-ampla': 'px-[clamp(20px,5vw,72px)] py-12',
};
const CLASSE_TITULO_PADRAO = 'text-titulo-pagina largura-125 text-branco';
const CLASSE_DESCRICAO_PADRAO = 'text-corpo-denso text-sobre-preto-secundario';

/**
 * Faixa preta de abertura de página (`.dkb` do protótipo). Para que serve: abrir o detalhe do veículo, a proposta, o sinistro
 * e a confirmação com título, situação e a informação principal. Tem o `h1` da página. Exemplo:
 * `<FaixaDestaque titulo="Jeep Renegade Longitude" situacao={<Etiqueta status="RESERVADO" />} informacao="AV-00042" />`.
 */
export function FaixaDestaque({
  titulo,
  descricao,
  situacao,
  informacao,
  acoes,
  trilha,
  preenchimento = 'padrao',
  situacaoAoLado = false,
  classeTitulo = CLASSE_TITULO_PADRAO,
  classeDescricao = CLASSE_DESCRICAO_PADRAO,
  className = '',
}: FaixaDestaqueProps) {
  const cabecalho = situacaoAoLado ? (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <h1 className={classeTitulo}>{titulo}</h1>
      {situacao && <div>{situacao}</div>}
    </div>
  ) : (
    <>
      {situacao && <div>{situacao}</div>}
      <h1 className={classeTitulo}>{titulo}</h1>
    </>
  );
  const linha = (
    <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="flex min-w-0 flex-col gap-3">
        {cabecalho}
        {descricao && <p className={classeDescricao}>{descricao}</p>}
      </div>
      {informacao && <div className="text-sobre-preto">{informacao}</div>}
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );

  return (
    <section
      className={`bg-preto text-branco [&_:focus-visible]:outline-acento-foco-sobre-preto ${PREENCHIMENTO[preenchimento]} ${className}`}
    >
      {trilha ? (
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
          {trilha}
          {linha}
        </div>
      ) : linha}
    </section>
  );
}
