/**
 * Tom do último item da trilha. `padrao` (o padrão do redesign, sem `tom`): texto preto, como o protótipo (`.cr` e a trilha
 * da página). `sobrePreto` é a trilha dentro da faixa preta (protótipo BoSinistro).
 */
export type TomTrilha = 'padrao' | 'sobrePreto';

const CLASSE_TOM: Readonly<Record<TomTrilha, string>> = {
  padrao: 'text-preto',
  sobrePreto: 'text-branco',
};

/** Trilha de uma página do back office (`padrao`) ou sobre a faixa preta (`sobrePreto`). */
const CLASSE_LISTA_PADRAO = 'flex flex-wrap items-center gap-x-2.5 gap-y-1 text-corpo-denso text-texto-secundario';
/** Sobre a faixa preta (protótipo BoSinistro, `.cr` com `.dkb`): texto `sobre-preto-apagado`. */
const CLASSE_LISTA_SOBRE_PRETO = 'flex flex-wrap items-center gap-x-2.5 gap-y-1 text-corpo-denso text-sobre-preto-apagado';

const CLASSE_LISTA_POR_TOM: Readonly<Record<TomTrilha, string>> = {
  padrao: CLASSE_LISTA_PADRAO,
  sobrePreto: CLASSE_LISTA_SOBRE_PRETO,
};

export interface TrilhaBackOfficeProps {
  /** Itens da trilha, do mais geral ao atual (o último fica marcado como página atual). */
  itens: readonly string[];
  /** Tom do último item. Sem ele, o padrão do redesign (preto). `sobrePreto` é a trilha dentro da faixa preta. */
  tom?: TomTrilha;
  /** Nome acessível da trilha. Padrão: "Trilha de navegação". */
  rotulo?: string;
}

/**
 * Trilha de navegação acima do título de uma página do back office: itens separados por "/" (protótipo, todas as trilhas),
 * o último marcado como `aria-current="page"`. Para que serve: mostrar de onde veio a pessoa (ex.: "Frota / Veículo"). Exemplo:
 * `<TrilhaBackOffice itens={['Frota', 'Jeep Renegade']} />`.
 */
export function TrilhaBackOffice({ itens, tom = 'padrao', rotulo = 'Trilha de navegação' }: TrilhaBackOfficeProps) {
  return (
    <nav aria-label={rotulo}>
      <ol className={CLASSE_LISTA_POR_TOM[tom]}>
        {itens.map((item, indice) => {
          const ultimo = indice === itens.length - 1;
          return (
            <li key={`${indice}-${item}`} className="inline-flex min-h-11 items-center gap-x-2.5">
              {ultimo ? (
                <span aria-current="page" className={`font-semibold ${CLASSE_TOM[tom]}`}>
                  {item}
                </span>
              ) : (
                <>
                  <span>{item}</span>
                  <span aria-hidden="true">/</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
