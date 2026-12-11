import { formatarNumero, VALOR_AUSENTE } from '@/lib/formatters';
import { formatarPercentual } from '@/lib/formatadoresPainel';
import { MENSAGEM_FROTA_FILTRO_SITUACAO } from '@/lib/mensagens';
import {
  PILULAS_FROTA,
  type SituacaoPilulaFrota,
} from '@/features/frota/listagem/parametrosListagemFrota';

/** Situações da frota em operação: a base dos percentuais (o total da barra de distribuição). */
const SITUACOES_EM_OPERACAO: readonly SituacaoPilulaFrota[] = ['LOCADO', 'DISPONIVEL', 'RESERVADO', 'MANUTENCAO'];

/** Percentual de uma situação sobre a frota em operação, com uma casa decimal ("68,5%"). Nulo para "Todos" e sem dado. */
function percentualDaPilula(contagens: Record<SituacaoPilulaFrota, number>, valor: SituacaoPilulaFrota): string | null {
  if (valor === '') return null;
  const base = SITUACOES_EM_OPERACAO.reduce((soma, situacao) => soma + contagens[situacao], 0);
  return formatarPercentual(base > 0 ? (contagens[valor] / base) * 100 : 0, 1);
}

export interface PilulasStatusFrotaProps {
  /** Pílula escolhida ("" = todos). */
  valorSelecionado: SituacaoPilulaFrota;
  /** Contagem por pílula (chave vazia = todos). Nula enquanto o resumo carrega ou falha: mostra o valor ausente. */
  contagens: Record<SituacaoPilulaFrota, number> | null;
  aoEscolher: (valor: SituacaoPilulaFrota) => void;
}

/**
 * Pílulas de situação com a contagem (`.fl` do protótipo): borda cinza, a escolhida em preto. A escolhida filtra a tabela;
 * o botão marcado usa `aria-pressed`.
 */
export function PilulasStatusFrota({ valorSelecionado, contagens, aoEscolher }: PilulasStatusFrotaProps) {
  return (
    <fieldset className="flex min-w-0 max-w-full flex-wrap items-center gap-2 self-start">
      <legend className="sr-only">{MENSAGEM_FROTA_FILTRO_SITUACAO}</legend>
      {PILULAS_FROTA.map((pilula) => {
        const selecionada = pilula.valor === valorSelecionado;
        const contagem = contagens === null ? VALOR_AUSENTE : formatarNumero(contagens[pilula.valor]);
        const percentual = contagens === null ? null : percentualDaPilula(contagens, pilula.valor);
        return (
          <button
            key={pilula.valor === '' ? 'todos' : pilula.valor}
            type="button"
            aria-pressed={selecionada}
            onClick={() => aoEscolher(pilula.valor)}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-controle border-1.5 px-4 text-corpo-denso transition-colors focus-visible:outline-acento ${
              selecionada
                ? 'border-preto bg-preto font-semibold text-branco'
                : 'border-linha-cinza bg-branco font-medium text-preto hover:border-preto'
            }`}
          >
            <span>{pilula.rotulo}</span>
            <span
              className={`rounded-pilula px-2 py-0.5 text-corpo-denso font-medium ${selecionada ? 'bg-branco text-preto' : 'bg-cinza-medio text-texto-secundario'}`}
            >
              {contagem}
            </span>
            {percentual !== null && <span className="text-corpo-denso font-medium text-texto-secundario">{percentual}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}
