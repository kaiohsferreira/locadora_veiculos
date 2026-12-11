import { MENSAGEM_PAINEL_PERIODO_GRUPO } from '@/lib/mensagens';
import type { PeriodoVisaoGeral } from '@/types/painel';
import { OPCOES_PERIODO } from '@/features/visao-geral/periodo';

export interface SeletorPeriodoProps {
  periodo: PeriodoVisaoGeral;
  aoMudar: (periodo: PeriodoVisaoGeral) => void;
}

/**
 * Seletor segmentado de período (desenho da tela 39, `.sgm`). É um grupo (fieldset com legenda) de botões com estado: o
 * botão escolhido leva `aria-pressed="true"` e fica em preto. Cada botão tem 44 px de altura mínima.
 */
export function SeletorPeriodo({ periodo, aoMudar }: SeletorPeriodoProps) {
  return (
    <fieldset className="inline-flex">
      <legend className="sr-only">{MENSAGEM_PAINEL_PERIODO_GRUPO}</legend>
      <div className="inline-flex flex-wrap gap-1 rounded-bloco border border-linha-cinza bg-branco p-[3px]">
        {OPCOES_PERIODO.map((opcao) => {
          const escolhido = opcao.valor === periodo;
          return (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={escolhido}
              onClick={() => aoMudar(opcao.valor)}
              className={`min-h-11 rounded-controle px-3.5 text-corpo-denso transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento ${
                escolhido ? 'bg-preto font-semibold text-branco' : 'font-medium text-texto-secundario hover:text-preto'
              }`}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
