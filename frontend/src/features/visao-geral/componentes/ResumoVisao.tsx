import { Link } from 'react-router-dom';
import { Esqueleto, Icone } from '@/components/ui';
import type { BlocoResumo, TrechoFrase } from '@/features/visao-geral/frases';
import { MENSAGEM_VISAO_ROTULO_RESUMO_PERIODO } from '@/lib/mensagensPainel';

export interface ResumoVisaoProps {
  /** Blocos prontos (ver `montarBlocosResumo`). Ausente enquanto a consulta carrega. */
  blocos: readonly BlocoResumo[] | undefined;
  /** Nota em linha própria, abaixo dos blocos (ver `montarNotaValores`). Nula ou ausente: sem nota. */
  nota?: string | null;
}

/**
 * Resumo do período em frases (desenho da tela 39): Hoje, Cobranças e Receita. Cada bloco tem o título à esquerda (em
 * coluna só a partir de sm) e a frase em 22 px, com os números em negrito. O link "Abrir ..." fica embaixo da frase.
 */
export function ResumoVisao({ blocos, nota = null }: ResumoVisaoProps) {
  return (
    <section aria-label={MENSAGEM_VISAO_ROTULO_RESUMO_PERIODO}aria-busy={blocos === undefined ? true : undefined} className="flex min-w-0 flex-1 basis-[440px] flex-col border-b border-linha">
      {blocos === undefined
        ? [0, 1, 2].map((indice) => (
            <div key={indice} className="flex flex-col gap-3 border-t border-linha py-6">
              <Esqueleto className="h-4 w-20" />
              <Esqueleto className="h-6 w-full" />
            </div>
          ))
        : blocos.map((bloco) => (
            <div
              key={bloco.chave}
              className="grid grid-cols-1 gap-x-5 gap-y-1 border-t border-linha py-6 sm:grid-cols-[minmax(0,104px)_minmax(0,1fr)]"
            >
              <h2 className="pt-1 text-corpo-denso font-semibold text-texto-secundario">{bloco.titulo}</h2>
              <p className="text-frase-visao text-texto-apoio-escuro [text-wrap:pretty]">
                {bloco.trechos.map((trecho, indice) => (
                  <TrechoFraseVisao key={indice} trecho={trecho} />
                ))}
              </p>
              {bloco.link !== null && (
                <Link
                  to={bloco.link.caminho}
                  className="mt-1 inline-flex min-h-11 items-center gap-1 justify-self-start text-apoio-leitura font-semibold text-preto underline-offset-[3px] hover:underline sm:col-start-2"
                >
                  {bloco.link.rotulo}
                  <Icone nome="chevron_right" tamanho={18} />
                </Link>
              )}
            </div>
          ))}
      {nota !== null && blocos !== undefined && (
        <p className="border-t border-linha pt-4 text-corpo-denso text-texto-secundario">{nota}</p>
      )}
    </section>
  );
}

function TrechoFraseVisao({ trecho }: { trecho: TrechoFrase }) {
  if (trecho.negrito !== true) return <>{trecho.texto}</>;
  return (
    <strong className={`whitespace-nowrap font-bold ${trecho.perigo === true ? 'text-erro' : 'text-preto'}`}>{trecho.texto}</strong>
  );
}
