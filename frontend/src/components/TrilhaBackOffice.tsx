import { Icone } from '@/components/ui';

/**
 * Tom do último item da trilha, como nos desenhos: "acao" é o laranja de ação (desenho 17, `orange-acao`) e "oficina" é o
 * vermelho-acastanhado do desenho 07 (`frota-oficina`).
 */
export type TomTrilha = 'acao' | 'oficina';

const CLASSE_TOM: Readonly<Record<TomTrilha, string>> = {
  acao: 'text-orange-acao',
  oficina: 'text-frota-oficina',
};

export interface TrilhaBackOfficeProps {
  /** Itens da trilha, do mais geral ao atual (o último fica no tom escolhido e marcado como página atual). */
  itens: readonly string[];
  /** Cor do último item, como no desenho da tela. */
  tom: TomTrilha;
  /** Nome acessível da trilha. Padrão: "Trilha de navegação". */
  rotulo?: string;
}

/** Trilha em caixa alta dos desenhos do back office (17 e 07): itens separados por seta, o último no tom da tela. */
export function TrilhaBackOffice({ itens, tom, rotulo = 'Trilha de navegação' }: TrilhaBackOfficeProps) {
  return (
    <nav aria-label={rotulo}>
      <ol className="flex flex-wrap items-center gap-1 text-legenda uppercase tracking-wide text-texto-suave">
        {itens.map((item, indice) => {
          const ultimo = indice === itens.length - 1;
          return (
            <li key={`${indice}-${item}`} className="flex items-center gap-1">
              {ultimo ? (
                <span aria-current="page" className={`font-semibold ${CLASSE_TOM[tom]}`}>
                  {item}
                </span>
              ) : (
                <>
                  <span>{item}</span>
                  <Icone nome="chevron_right" tamanho={14} />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
