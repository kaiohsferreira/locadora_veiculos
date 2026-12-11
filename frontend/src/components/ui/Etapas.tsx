import { Icone } from './Icone';

/** Situação de uma etapa em relação à atual: concluída (antes), atual e pendente (depois). */
export type SituacaoEtapa = 'concluida' | 'atual' | 'pendente';

export interface EtapaFluxo {
  /** Identificador da etapa (chave do React). */
  chave: string;
  /** Nome da etapa, como aparece na tela (ex.: "Conferência"). */
  rotulo: string;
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
  className?: string;
}

/** Classes do círculo de cada situação, por tema. A concluída tem ícone de confere, além da cor. */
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

/**
 * Etapas de um fluxo (`.st` em linha e `.sp` em coluna). Para que serve: mostrar em que passo o funcionário ou o cliente
 * está (retirada, cadastro). A etapa atual fica preta; as concluídas, verdes com ícone de confere; as pendentes, contornadas.
 * Exemplo: `<Etapas rotuloLista="Etapas da retirada" atual={0} etapas={[{ chave: 'c', rotulo: 'Conferência' }, { chave: 'v', rotulo: 'Vistoria' }]} />`.
 */
export function Etapas({
  etapas,
  atual,
  rotuloLista,
  descricoes,
  orientacao = 'linha',
  tema = 'claro',
  className = '',
}: EtapasProps) {
  const coluna = orientacao === 'coluna';
  const circulos = tema === 'sobrePreto' ? CIRCULO_SOBRE_PRETO : CIRCULO_CLARO;
  const textos = tema === 'sobrePreto' ? TEXTO_SOBRE_PRETO : TEXTO_CLARO;

  return (
    <ol
      aria-label={rotuloLista}
      className={`${coluna ? 'flex flex-col gap-5' : 'flex flex-wrap items-center gap-x-7 gap-y-2'} text-apoio-leitura ${tema === 'sobrePreto' ? '[&_:focus-visible]:outline-acento-foco-sobre-preto' : ''} ${className}`}
    >
      {etapas.map((etapa, indice) => {
        const situacao: SituacaoEtapa = indice < atual ? 'concluida' : indice === atual ? 'atual' : 'pendente';
        const descricao = descricoes[situacao];
        return (
          <li
            key={etapa.chave}
            aria-current={situacao === 'atual' ? 'step' : undefined}
            className={`flex items-center gap-2.5 ${textos[situacao]}`}
          >
            <span
              className={`flex shrink-0 items-center justify-center rounded-full border-[1.5px] font-semibold ${coluna ? 'h-8 w-8' : 'h-7 w-7 text-corpo-denso'} ${circulos[situacao]}`}
            >
              {situacao === 'concluida' ? <Icone nome="check" tamanho={16} /> : indice + 1}
              {descricao && <span className="sr-only">{descricao}</span>}
            </span>
            <span>{etapa.rotulo}</span>
          </li>
        );
      })}
    </ol>
  );
}
