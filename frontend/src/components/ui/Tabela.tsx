import type { ReactNode } from 'react';
import { EstadoVazio } from './EstadoVazio';
import { Esqueleto } from './Esqueleto';

export type AlinhamentoColuna = 'esquerda' | 'centro' | 'direita';

export interface ColunaTabela<T> {
  /** Identificador único da coluna. */
  chave: string;
  /** Texto do cabeçalho. */
  titulo: string;
  /** Conteúdo da célula para cada item (use os formatadores de `@/lib/formatters`). */
  renderizar: (item: T) => ReactNode;
  /** Padrão: esquerda. Use direita para valores numéricos e monetários. */
  alinhamento?: AlinhamentoColuna;
  /** Classes extras do cabeçalho e das células da coluna (ex.: largura "w-32"). */
  classe?: string;
  /** Mantém o título só para leitores de tela (ex.: coluna de ações). */
  ocultarTitulo?: boolean;
}

export interface TabelaProps<T> {
  colunas: readonly ColunaTabela<T>[];
  /** Itens da página atual (ex.: `pagina.itens`). A paginação é sempre do backend. */
  dados: readonly T[];
  /** Chave única de cada linha (ex.: `(veiculo) => veiculo.id`). */
  obterChave: (item: T) => string | number;
  /** Descrição da tabela para leitores de tela (ex.: "Veículos da frota"). */
  legenda: string;
  /** Mostra linhas de esqueleto no lugar dos dados. */
  carregando?: boolean;
  /** Quantidade de linhas de esqueleto. Padrão: 5. */
  linhasEsqueleto?: number;
  /** Conteúdo quando não há dados. Padrão: `<EstadoVazio />`. */
  vazio?: ReactNode;
  /**
   * Linha em foco de edição (ex.: a categoria aberta no painel ao lado). Quando é true, a linha recebe `aria-current` e o
   * fundo cinza do protótipo. Sem a prop, a tabela sai como antes. Acrescentado em 11/12/2026.
   */
  marcarLinha?: (item: T) => boolean;
}

const CLASSES_ALINHAMENTO: Readonly<Record<AlinhamentoColuna, string>> = {
  esquerda: 'text-left',
  centro: 'text-center',
  direita: 'text-right',
};

/**
 * Tabela densa para listagens. Para que serve: listar registros do back office, com estados de carregando e vazio.
 * Classe do protótipo: `.t` (sem bordas verticais; cabeçalho de 14 px cinza com linha preta embaixo; linhas separadas por
 * `linha-clara`; linha de 40 px). Títulos das colunas não vão em caixa alta.
 * Exemplo: `<Tabela legenda="Veículos da frota" colunas={colunas} dados={pagina.itens} obterChave={(v) => v.id} />`.
 */
export function Tabela<T>({
  colunas,
  dados,
  obterChave,
  legenda,
  carregando = false,
  linhasEsqueleto = 5,
  vazio,
  marcarLinha,
}: TabelaProps<T>) {
  const semDados = !carregando && dados.length === 0;

  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full border-collapse text-apoio-leitura" aria-busy={carregando || undefined}>
        <caption className="sr-only">{legenda}</caption>
        <thead>
          <tr>
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`whitespace-nowrap border-b border-preto px-3 pb-3 text-corpo-denso font-semibold text-texto-secundario ${CLASSES_ALINHAMENTO[coluna.alinhamento ?? 'esquerda']} ${coluna.classe ?? ''}`}
              >
                <span className={coluna.ocultarTitulo ? 'sr-only' : undefined}>{coluna.titulo}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {carregando &&
            Array.from({ length: linhasEsqueleto }, (_, indiceLinha) => (
              <tr key={`esqueleto-${indiceLinha}`} className="[&>td]:border-b-linha-clara [&:last-child>td]:border-b-0">
                {colunas.map((coluna) => (
                  <td key={coluna.chave} className={`border-b p-3 ${coluna.classe ?? ''}`}>
                    <Esqueleto className="h-4 w-full" />
                  </td>
                ))}
              </tr>
            ))}

          {semDados && (
            <tr>
              <td colSpan={colunas.length}>{vazio ?? <EstadoVazio />}</td>
            </tr>
          )}

          {!carregando &&
            dados.map((item) => {
              const marcada = marcarLinha?.(item) === true;
              return (
              <tr
                key={obterChave(item)}
                aria-current={marcada || undefined}
                className={`transition-colors hover:bg-cinza-claro motion-reduce:transition-none [&:last-child>td]:border-b-0 ${marcada ? 'bg-cinza-medio' : ''}`}
              >
                {colunas.map((coluna) => (
                  <td
                    key={coluna.chave}
                    className={`border-b border-linha-clara p-3 align-middle text-preto ${CLASSES_ALINHAMENTO[coluna.alinhamento ?? 'esquerda']} ${coluna.classe ?? ''}`}
                  >
                    {coluna.renderizar(item)}
                  </td>
                ))}
              </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}
