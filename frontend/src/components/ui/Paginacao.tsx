import type { ReactNode } from 'react';
import { formatarNumero } from '@/lib/formatters';
import { MENSAGEM_LISTA_VAZIA } from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import { Icone } from './Icone';

/**
 * `padrao`: a paginação de todas as listas. `textual` (acrescentada em 11/12/2026): o rodapé do protótipo do back office,
 * com o resumo "Exibindo 1 a 5 de 5 títulos" e os botões "Anterior" e "Próxima" de 44 px, sem números de página. Só muda o
 * visual; a lógica é a mesma.
 */
export type VariantePaginacao = 'padrao' | 'textual';

export interface PaginacaoProps extends Pick<Pagina<unknown>, 'pagina' | 'tamanhoPagina' | 'total'> {
  /** Chamado com o número da nova página (começa em 1). */
  aoMudarPagina: (pagina: number) => void;
  /** Bloqueia a navegação (ex.: enquanto a próxima página carrega). */
  desabilitada?: boolean;
  /** Nome dos itens no resumo ("Exibindo 1–10 de 57 veículos"). Padrão: "registros". */
  rotuloItens?: string;
  /**
   * Conteúdo extra ao lado do resumo, separado por um ponto (ex.: seletor de linhas por página). Sem ele, o
   * componente sai como antes.
   */
  complemento?: ReactNode;
  /**
   * Conteúdo no meio do rodapé, entre o resumo e os botões (ex.: um selo de estoque). Sem ele, a saída é a de sempre.
   */
  centro?: ReactNode;
  /** Visual do rodapé. Padrão: `padrao` (as outras listas não mudam). */
  variante?: VariantePaginacao;
}

type ItemPaginacao = number | 'reticencias';

/** Primeira, última e a vizinhança da página atual, com reticências nos saltos. */
function calcularItens(paginaAtual: number, totalPaginas: number): ItemPaginacao[] {
  const paginas = new Set<number>([1, totalPaginas, paginaAtual - 1, paginaAtual, paginaAtual + 1]);
  const ordenadas = [...paginas].filter((p) => p >= 1 && p <= totalPaginas).sort((a, b) => a - b);

  const itens: ItemPaginacao[] = [];
  ordenadas.forEach((pagina, indice) => {
    const anterior = ordenadas[indice - 1];
    if (anterior !== undefined && pagina - anterior > 1) itens.push('reticencias');
    itens.push(pagina);
  });
  return itens;
}

/** Botão de página do redesign: quadrado de 44 px (alvo de clique), canto de 6 px. */
const CLASSES_BOTAO_PADRAO =
  'inline-flex h-11 w-11 items-center justify-center rounded-controle text-apoio-leitura font-medium transition-colors motion-reduce:transition-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

/** Botão "Anterior" e "Próxima" da variante textual: contornado de 44 px (alvo de clique), como o `.bs` do protótipo (sem número de página). */
const CLASSES_BOTAO_TEXTUAL =
  'inline-flex h-11 items-center justify-center rounded-controle border-[1.5px] border-preto bg-branco px-4 text-corpo-denso font-semibold text-preto ' +
  'transition-colors motion-reduce:transition-none enabled:hover:bg-preto enabled:hover:text-branco ' +
  'disabled:cursor-not-allowed disabled:border-linha disabled:bg-cinza-faixa disabled:text-texto-secundario';

/** Classes de um botão de página da variante padrão, conforme seja a página atual. */
function classesBotao(ativo: boolean): string {
  return ativo
    ? `${CLASSES_BOTAO_PADRAO} bg-preto font-semibold text-branco`
    : `${CLASSES_BOTAO_PADRAO} text-preto enabled:hover:bg-cinza-medio`;
}

/**
 * Paginação do backend no formato `Pagina<T>`. Para que serve: trocar de página em uma lista. Classe do protótipo: os botões
 * de página e o resumo "Exibindo 1–10 de 57".
 *
 * Uso: `<Paginacao pagina={dados.pagina} tamanhoPagina={dados.tamanhoPagina} total={dados.total} aoMudarPagina={setPagina} />`.
 */
export function Paginacao({
  pagina,
  tamanhoPagina,
  total,
  aoMudarPagina,
  desabilitada = false,
  rotuloItens = 'registros',
  complemento,
  centro,
  variante = 'padrao',
}: PaginacaoProps) {
  const textual = variante === 'textual';
  const totalPaginas = Math.max(1, Math.ceil(total / Math.max(1, tamanhoPagina)));
  const paginaAtual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = total === 0 ? 0 : (paginaAtual - 1) * tamanhoPagina + 1;
  const fim = Math.min(paginaAtual * tamanhoPagina, total);
  const separadorIntervalo = textual ? ' a ' : '–';
  const classesDestaque = 'font-semibold text-preto';

  function irPara(destino: number) {
    if (!desabilitada && destino !== paginaAtual && destino >= 1 && destino <= totalPaginas) {
      aoMudarPagina(destino);
    }
  }

  const resumo = (
    <p className={textual ? 'text-corpo-denso text-texto-secundario' : 'text-apoio-leitura text-texto-secundario'}>
      {total === 0 ? (
        MENSAGEM_LISTA_VAZIA
      ) : (
        <>
          Exibindo{' '}
          <span className={classesDestaque}>
            {formatarNumero(inicio)}
            {separadorIntervalo}
            {formatarNumero(fim)}
          </span>{' '}
          de <span className={classesDestaque}>{formatarNumero(total)}</span> {rotuloItens}
        </>
      )}
    </p>
  );

  if (textual) {
    // Rodapé textual: resumo e complemento à esquerda, centro no meio e os dois botões de texto à direita (alvo de 40 px).
    return (
      <nav aria-label="Paginação" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {resumo}
          {complemento}
        </div>
        {centro}
        <ul className="flex items-center gap-2">
          <li>
            <button
              type="button"
              className={CLASSES_BOTAO_TEXTUAL}
              onClick={() => irPara(paginaAtual - 1)}
              disabled={desabilitada || paginaAtual <= 1}
              aria-label="Página anterior"
            >
              Anterior
            </button>
          </li>
          <li>
            <button
              type="button"
              className={CLASSES_BOTAO_TEXTUAL}
              onClick={() => irPara(paginaAtual + 1)}
              disabled={desabilitada || paginaAtual >= totalPaginas}
              aria-label="Próxima página"
            >
              Próxima
            </button>
          </li>
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="Paginação" className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      {complemento ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {resumo}
          {complemento}
        </div>
      ) : (
        resumo
      )}

      {centro}

      <ul className="flex items-center gap-1">
        <li>
          <button
            type="button"
            className={classesBotao(false)}
            onClick={() => irPara(paginaAtual - 1)}
            disabled={desabilitada || paginaAtual <= 1}
            aria-label="Página anterior"
          >
            <Icone nome="chevron_left" />
          </button>
        </li>

        {calcularItens(paginaAtual, totalPaginas).map((item, indice) =>
          item === 'reticencias' ? (
            <li key={`reticencias-${indice}`} className="px-1 text-texto-secundario" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                className={classesBotao(item === paginaAtual)}
                onClick={() => irPara(item)}
                disabled={desabilitada}
                aria-label={`Página ${formatarNumero(item)}`}
                aria-current={item === paginaAtual ? 'page' : undefined}
              >
                {formatarNumero(item)}
              </button>
            </li>
          ),
        )}

        <li>
          <button
            type="button"
            className={classesBotao(false)}
            onClick={() => irPara(paginaAtual + 1)}
            disabled={desabilitada || paginaAtual >= totalPaginas}
            aria-label="Próxima página"
          >
            <Icone nome="chevron_right" />
          </button>
        </li>
      </ul>
    </nav>
  );
}
