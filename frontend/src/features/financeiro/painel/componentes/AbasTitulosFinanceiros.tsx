import { Abas, type AbaItem } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_FINANCEIRO_ABA_EM_ATRASO,
  MENSAGEM_FINANCEIRO_ABA_PAGOS,
  MENSAGEM_FINANCEIRO_ABA_TODOS,
  MENSAGEM_FINANCEIRO_ABA_VENCE_HOJE,
  MENSAGEM_FINANCEIRO_FILTRO_TITULOS,
  mensagemFinanceiroAbaComContador,
} from '@/lib/mensagens';
import type { AbaTitulosFinanceiros } from '@/types/painelFinanceiro';

/** Contadores das abas, vindos da mesma resposta da tabela. Ausentes enquanto a tabela carrega. */
export interface ContadoresAbasFinanceiras {
  quantidadeTodos: number;
  quantidadeEmAtraso: number;
  quantidadeVenceHoje: number;
}

export interface AbasTitulosFinanceirosProps {
  abaAtual: AbaTitulosFinanceiros;
  contadores: ContadoresAbasFinanceiras | undefined;
  aoMudarAba: (aba: AbaTitulosFinanceiros) => void;
}

interface AbaConfig {
  aba: AbaTitulosFinanceiros;
  rotulo: string;
  /** Mostra o contador entre parênteses (o protótipo e o contrato só o dão às três primeiras abas). */
  contador?: (contadores: ContadoresAbasFinanceiras) => number;
}

const ABAS: readonly AbaConfig[] = [
  { aba: 'TODOS', rotulo: MENSAGEM_FINANCEIRO_ABA_TODOS, contador: (c) => c.quantidadeTodos },
  { aba: 'EM_ATRASO', rotulo: MENSAGEM_FINANCEIRO_ABA_EM_ATRASO, contador: (c) => c.quantidadeEmAtraso },
  { aba: 'VENCE_HOJE', rotulo: MENSAGEM_FINANCEIRO_ABA_VENCE_HOJE, contador: (c) => c.quantidadeVenceHoje },
  { aba: 'PAGOS_RECENTES', rotulo: MENSAGEM_FINANCEIRO_ABA_PAGOS },
];

/**
 * Abas da tabela de títulos (protótipo BoFinanceiro): "Todos os títulos (5)", "Em atraso (2)", "A vencer hoje (1)" e
 * "Pagos recentemente". Usa as abas da casca (`Abas`), com o sublinhado preto na aba ativa. Os contadores vêm da mesma
 * resposta da tabela; enquanto ela carrega, só o rótulo.
 */
export function AbasTitulosFinanceiras({ abaAtual, contadores, aoMudarAba }: AbasTitulosFinanceirosProps) {
  const abas: readonly AbaItem[] = ABAS.map((config) => {
    const quantidade =
      config.contador !== undefined && contadores !== undefined ? formatarNumero(config.contador(contadores)) : undefined;
    return { valor: config.aba, rotulo: mensagemFinanceiroAbaComContador(config.rotulo, quantidade) };
  });

  function mudarAba(valor: string) {
    const destino = ABAS.find((config) => config.aba === valor);
    if (destino !== undefined) aoMudarAba(destino.aba);
  }

  return <Abas abas={abas} valor={abaAtual} aoMudar={mudarAba} rotuloGrupo={MENSAGEM_FINANCEIRO_FILTRO_TITULOS} />;
}
