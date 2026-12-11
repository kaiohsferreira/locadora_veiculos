import { Icone } from './Icone';

/** Situação de uma etapa em relação à atual: concluída (antes), atual e pendente (depois). */
export type SituacaoEtapa = 'concluida' | 'atual' | 'pendente';

export interface EtapaFluxo {
  /** Identificador da etapa (chave do React). */
  chave: string;
  /** Nome da etapa, como aparece na tela (ex.: "Conferência"). */
  rotulo: string;
  /** Texto de apoio embaixo do nome, só na orientação `coluna` (ex.: "Em preenchimento"). Opcional. */
  apoio?: string;
}

export interface EtapasProps {
  etapas: readonly EtapaFluxo[];
  /** Índice (a partir de 0) da etapa atual. As anteriores ficam concluídas; as seguintes, pendentes. */
  atual: number;
  /** Nome da lista para leitores de tela (ex.: "Etapas da retirada"). */
  rotuloLista: string;
  /**
   * Texto para leitores de tela de cada situação, obrigatório: a situação (concluída, atual, pendente) é anunciada em texto,
   * porque a cor e o ícone sozinhos não bastam. Ex.: `{ concluida: 'concluída', atual: 'etapa atual', pendente: 'pendente' }`.
   */
  descricoes: Record<SituacaoEtapa, string>;
  /** `linha` (`.st`, em faixa no topo da página) ou `coluna` (`.sp`, lateral de cadastro). Padrão: linha. */
  orientacao?: 'linha' | 'coluna';
  /** `claro` (padrão) ou `sobrePreto` (`.dkr`/`.hs`, sobre faixa preta). */
  tema?: 'claro' | 'sobrePreto';
  /**
   * O que aparece no círculo de uma etapa concluída: `confere` (ícone de check, padrão) ou `numero` (o número da etapa,
   * como no desenho do cadastro). A cor verde vale nos dois casos. Opcional: o fluxo de reserva segue com o padrão.
   */
  marcadorConcluida?: 'confere' | 'numero';
  className?: string;
}

/** Classes do círculo de cada situação, por tema. A concluída tem a cor verde; o marcador dentro dela (confere ou número) vem de `marcadorConcluida`. */
const CIRCULO_CLARO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: 'border-situacao-disponivel-bolinha bg-situacao-disponivel-fundo text-situacao-disponivel-texto',
  atual: 'border-preto bg-preto text-branco',
  pendente: 'border-etapa-borda text-texto-secundario',
};

const CIRCULO_SOBRE_PRETO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: 'border-situacao-disponivel-bolinha bg-situacao-disponivel-bolinha text-branco',
  atual: 'border-branco bg-branco text-preto',
  pendente: 'border-preto-borda text-sobre-preto-apagado',
};

const TEXTO_CLARO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: 'text-texto-apoio-escuro',
  atual: 'font-semibold text-preto',
  pendente: 'text-texto-secundario',
};

const TEXTO_SOBRE_PRETO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: 'text-sobre-preto',
  atual: 'font-semibold text-branco',
  pendente: 'text-sobre-preto-apagado',
};

/** Coluna (`.sp` do protótipo): nome da etapa com peso e cor próprios; a atual é a mais forte. */
const NOME_COLUNA_CLARO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: 'font-semibold text-texto-apoio-escuro',
  atual: 'font-bold text-preto',
  pendente: 'font-semibold text-texto-apoio-escuro',
};

const NOME_COLUNA_SOBRE_PRETO: Readonly<Record<SituacaoEtapa, string>> = {
  concluida: 'font-semibold text-sobre-preto',
  atual: 'font-bold text-branco',
  pendente: 'font-semibold text-sobre-preto-secundario',
};

/**
 * Etapas de um fluxo (`.st` em linha e `.sp` em coluna). Para que serve: mostrar em que passo o funcionário ou o cliente
 * está (retirada, cadastro). A etapa atual fica preta; as concluídas, verdes, com ícone de confere (padrão) ou com o número
 * (`marcadorConcluida="numero"`); as pendentes, contornadas.
 * Exemplo: `<Etapas rotuloLista="Etapas da retirada" atual={0} etapas={[{ chave: 'c', rotulo: 'Conferência' }, { chave: 'v', rotulo: 'Vistoria' }]} />`.
 */
export function Etapas({
  etapas,
  atual,
  rotuloLista,
  descricoes,
  orientacao = 'linha',
  tema = 'claro',
  marcadorConcluida = 'confere',
  className = '',
}: EtapasProps) {
  const coluna = orientacao === 'coluna';
  const sobrePreto = tema === 'sobrePreto';
  const circulos = sobrePreto ? CIRCULO_SOBRE_PRETO : CIRCULO_CLARO;
  const textos = sobrePreto ? TEXTO_SOBRE_PRETO : TEXTO_CLARO;
  const nomes = sobrePreto ? NOME_COLUNA_SOBRE_PRETO : NOME_COLUNA_CLARO;
  const classeApoio = sobrePreto ? 'text-sobre-preto-apagado' : 'text-texto-secundario';

  return (
    <ol
      aria-label={rotuloLista}
      className={`${coluna ? 'flex flex-col gap-[22px] text-corpo' : 'flex flex-wrap items-center gap-x-7 gap-y-2 text-apoio-leitura'} ${sobrePreto ? '[&_:focus-visible]:outline-acento-foco-sobre-preto' : ''} ${className}`}
    >
      {etapas.map((etapa, indice) => {
        const situacao: SituacaoEtapa = indice < atual ? 'concluida' : indice === atual ? 'atual' : 'pendente';
        const descricao = descricoes[situacao];
        return (
          <li
            key={etapa.chave}
            aria-current={situacao === 'atual' ? 'step' : undefined}
            className={coluna ? 'flex items-start gap-3.5' : `flex items-center gap-2.5 ${textos[situacao]}`}
          >
            <span
              className={`flex shrink-0 items-center justify-center rounded-full border-[1.5px] font-semibold ${coluna ? 'h-8 w-8' : 'h-7 w-7 text-corpo-denso'} ${circulos[situacao]}`}
            >
              {situacao === 'concluida' && marcadorConcluida === 'confere' ? (
                <Icone nome="check" tamanho={16} />
              ) : (
                indice + 1
              )}
              {descricao && <span className="sr-only">{descricao}</span>}
            </span>
            {coluna ? (
              <span className="flex min-w-0 flex-col">
                <span className={nomes[situacao]}>{etapa.rotulo}</span>
                {etapa.apoio && <span className={`text-corpo-denso font-normal ${classeApoio}`}>{etapa.apoio}</span>}
              </span>
            ) : (
              <span>{etapa.rotulo}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
