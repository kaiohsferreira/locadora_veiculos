import { useRef, type KeyboardEvent } from 'react';
import { Icone } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_LOCACOES_ABA_ANDAMENTO,
  MENSAGEM_LOCACOES_ABA_HISTORICO,
  MENSAGEM_LOCACOES_NAVEGACAO,
} from '@/lib/mensagensLocacoesCliente';
import type { SituacaoLocacao } from '@/types/locacoesCliente';

/** Contador de uma aba: número, ainda carregando, ou indisponível (a aba sai sem número). */
export type ContagemAbaLocacao = number | 'carregando' | 'indisponivel';

export const ID_ABA_LOCACOES_ANDAMENTO = 'aba-locacoes-andamento';
export const ID_ABA_LOCACOES_HISTORICO = 'aba-locacoes-historico';
export const ID_PAINEL_LOCACOES = 'painel-locacoes';

export interface AbasLocacoesProps {
  situacao: SituacaoLocacao;
  aoMudar: (situacao: SituacaoLocacao) => void;
  contagens: Readonly<Record<SituacaoLocacao, ContagemAbaLocacao>>;
  /** Texto de "Atualizado"; null esconde a faixa. */
  atualizacao: string | null;
  /** Consulta em andamento: o ícone gira. */
  atualizando: boolean;
}

interface AbaLocacoes {
  situacao: SituacaoLocacao;
  rotulo: string;
  id: string;
}

const ABAS: readonly AbaLocacoes[] = [
  { situacao: 'EM_ANDAMENTO', rotulo: MENSAGEM_LOCACOES_ABA_ANDAMENTO, id: ID_ABA_LOCACOES_ANDAMENTO },
  { situacao: 'HISTORICO', rotulo: MENSAGEM_LOCACOES_ABA_HISTORICO, id: ID_ABA_LOCACOES_HISTORICO },
];

/** Aba com sublinhado de 3 px na ativa (`.tb` do protótipo), alvo de 48 px de altura. */
const CLASSES_ABA = 'inline-flex min-h-12 items-center gap-2 border-b-[3px] border-transparent font-semibold transition-colors';

const CLASSES_CONTADOR =
  'inline-flex min-w-6 items-center justify-center rounded-pilula px-2 py-0.5 text-corpo-denso leading-none tabular-nums';

/**
 * Abas Em andamento e Histórico, com contadores e "Atualizado hoje às ..." (Locacoes.html). Setas, Home e End trocam de
 * aba pelo teclado (padrão de tablist): só a aba ativa entra na ordem de Tab. Não há aba Próximas: as reservas futuras
 * ficam em Minhas reservas.
 */
export function AbasLocacoes({ situacao, aoMudar, contagens, atualizacao, atualizando }: AbasLocacoesProps) {
  const refsAbas = useRef<Array<HTMLButtonElement | null>>([]);

  function aoTeclar(evento: KeyboardEvent<HTMLButtonElement>, indice: number) {
    let proximo: number | null = null;
    if (evento.key === 'ArrowRight') proximo = (indice + 1) % ABAS.length;
    else if (evento.key === 'ArrowLeft') proximo = (indice - 1 + ABAS.length) % ABAS.length;
    else if (evento.key === 'Home') proximo = 0;
    else if (evento.key === 'End') proximo = ABAS.length - 1;
    if (proximo === null) return;
    evento.preventDefault();
    aoMudar(ABAS[proximo].situacao);
    refsAbas.current[proximo]?.focus();
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-linha">
      <div role="tablist" aria-label={MENSAGEM_LOCACOES_NAVEGACAO} className="-mb-px flex flex-wrap gap-x-7">
        {ABAS.map((aba, indice) => {
          const ativa = aba.situacao === situacao;
          const contagem = contagens[aba.situacao];
          return (
            <button
              key={aba.situacao}
              ref={(elemento) => {
                refsAbas.current[indice] = elemento;
              }}
              id={aba.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              aria-controls={ID_PAINEL_LOCACOES}
              tabIndex={ativa ? 0 : -1}
              onClick={() => aoMudar(aba.situacao)}
              onKeyDown={(evento) => aoTeclar(evento, indice)}
              className={`${CLASSES_ABA} ${ativa ? 'border-preto text-preto' : 'text-texto-secundario hover:text-preto'}`}
            >
              <span>{aba.rotulo}</span>
              {contagem !== 'indisponivel' && (
                <span className={`${CLASSES_CONTADOR} ${ativa ? 'bg-preto text-sobre-preto' : 'bg-cinza-medio text-texto-secundario'}`}>
                  {contagem === 'carregando' ? (
                    <span className="inline-block h-3 w-4 rounded bg-linha motion-safe:animate-pulse" aria-hidden="true" />
                  ) : (
                    formatarNumero(contagem)
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {atualizacao && (
        <div className="flex items-center gap-1.5 py-2 text-corpo-denso text-texto-secundario">
          <Icone nome="sync" tamanho={16} className={atualizando ? 'motion-safe:animate-spin' : ''} />
          <span>{atualizacao}</span>
        </div>
      )}
    </div>
  );
}
