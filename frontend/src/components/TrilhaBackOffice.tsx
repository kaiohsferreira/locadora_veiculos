import { Icone } from '@/components/ui';

export interface TrilhaBackOfficeProps {
  /** Itens da trilha, do mais geral ao atual (o último fica em laranja e marcado como página atual). */
  itens: readonly string[];
  /** Nome acessível da trilha. Padrão: "Trilha de navegação". */
  rotulo?: string;
}

/** Trilha em caixa alta dos desenhos do back office (17 e 07): itens separados por seta, o último em laranja. */
export function TrilhaBackOffice({ itens, rotulo = 'Trilha de navegação' }: TrilhaBackOfficeProps) {
  return (
    <nav aria-label={rotulo}>
      <ol className="flex flex-wrap items-center gap-1 text-legenda uppercase tracking-wide text-texto-suave">
        {itens.map((item, indice) => {
          const ultimo = indice === itens.length - 1;
          return (
            <li key={`${indice}-${item}`} className="flex items-center gap-1">
              {ultimo ? (
                <span aria-current="page" className="font-semibold text-orange-escuro">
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
