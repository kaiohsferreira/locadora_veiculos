import { MENSAGEM_EQUIPE_RESPONSABILIDADES_CARGO, MENSAGEM_EQUIPE_SECAO_CARGOS } from '@/lib/mensagens';
import { CARGO_FUNCIONARIO, ROTULO_CARGO_FUNCIONARIO } from '@/types/enums';

/**
 * Seção "O que cada cargo pode fazer" (`.rl` do protótipo): título em 16 px e uma lista de linhas separadas por fio fino,
 * sem cartões. Os seis cargos reais, com o texto fixo de `mensagensEquipe.ts`.
 */
export function ListaCargos() {
  return (
    <section aria-labelledby="titulo-cargos" className="flex min-w-0 flex-col gap-1">
      <h2 id="titulo-cargos" className="text-subtitulo text-preto">
        {MENSAGEM_EQUIPE_SECAO_CARGOS}
      </h2>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-x-10 border-b border-linha">
        {CARGO_FUNCIONARIO.map((cargo) => (
          <div key={cargo} className="min-w-0 border-t border-linha py-3">
            <dt className="text-corpo font-semibold text-preto">{ROTULO_CARGO_FUNCIONARIO[cargo]}</dt>
            <dd className="m-0">
              <ul className="flex flex-col gap-1 text-corpo-denso text-texto-apoio-escuro">
                {MENSAGEM_EQUIPE_RESPONSABILIDADES_CARGO[cargo].map((texto) => (
                  <li key={texto} className="break-words">
                    {texto}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
