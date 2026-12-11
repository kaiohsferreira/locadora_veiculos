import type { CSSProperties } from 'react';
import { mensagemFinanceiroFaixaRecebimento } from '@/lib/mensagens';
import { percentuaisRecebimento } from '@/features/financeiro/painel/regrasPainelFinanceiro';

export interface BarraRecebimentoFinanceiroProps {
  /** Total recebido no período, em reais. */
  recebido: number;
  /** Total a vencer no período (ainda não vencido), em reais. */
  aReceber: number;
  /** Total vencido e não pago, em reais. */
  emAtraso: number;
}

/** Parte da faixa: a largura é proporcional ao valor (flex), e a cor diz a situação (com o percentual escrito na frase). */
interface ParteFaixa {
  chave: string;
  valor: number;
  classe: string;
}

/**
 * Faixa de três partes do resumo (protótipo BoFinanceiro): recebido em verde, a receber em cinza e em atraso em vermelho.
 * A frase de leitura (aria-label da figura) leva os percentuais, então a cor não é o único sinal. Sem valor a dividir, não aparece.
 * Os valores são os que o painel já recebe do servidor; a faixa só divide esses números.
 */
export function BarraRecebimentoFinanceiro({ recebido, aReceber, emAtraso }: BarraRecebimentoFinanceiroProps) {
  const percentuais = percentuaisRecebimento({ recebido, aReceber, emAtraso });
  if (percentuais === null) return null;

  const partes: readonly ParteFaixa[] = [
    { chave: 'recebido', valor: recebido, classe: 'bg-situacao-disponivel-bolinha' },
    { chave: 'a-receber', valor: aReceber, classe: 'bg-linha-cinza' },
    { chave: 'em-atraso', valor: emAtraso, classe: 'bg-situacao-atraso-bolinha' },
  ];

  return (
    <figure
      aria-label={mensagemFinanceiroFaixaRecebimento(percentuais.recebido, percentuais.aReceber, percentuais.emAtraso)}
      className="m-0 flex h-3.5 w-full gap-[3px] overflow-hidden rounded-pilula"
    >
      {partes
        .filter((parte) => parte.valor > 0)
        .map((parte) => {
          const largura: CSSProperties = { flexGrow: parte.valor, flexBasis: 0 };
          return <span key={parte.chave} aria-hidden="true" style={largura} className={`min-w-0 ${parte.classe}`} />;
        })}
    </figure>
  );
}
