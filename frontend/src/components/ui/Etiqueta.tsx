import { ROTULO_STATUS, type StatusEtiqueta } from '@/types/enums';
import {
  CLASSES_BOLINHA_SITUACAO,
  CLASSES_FUNDO_SITUACAO,
  CLASSES_TEXTO_SITUACAO,
  type SituacaoVisual,
} from './situacoes';

/**
 * Tom da etiqueta. sucesso = disponível, aprovado, pago; pendente = manutenção, pendente, atenção; perigo = atraso,
 * recusado, bloqueado; neutro = locado, inativo, vendido; reservada = reservado.
 */
export type TomEtiqueta = 'sucesso' | 'pendente' | 'perigo' | 'neutro' | 'reservada';

interface EtiquetaBaseProps {
  className?: string;
}

interface EtiquetaDeStatusProps extends EtiquetaBaseProps {
  /** Valor de status de um domínio sem sinistro (ex.: "DISPONIVEL", "EM_ANDAMENTO"): define texto e tom. */
  status: StatusEtiqueta;
  /** Substitui o rótulo padrão do status. */
  rotulo?: string;
  /** Substitui o tom padrão do status. */
  tom?: TomEtiqueta;
}

interface EtiquetaLivreProps extends EtiquetaBaseProps {
  status?: undefined;
  /** Texto da etiqueta (ex.: "Vence em 30 dias"). */
  rotulo: string;
  tom: TomEtiqueta;
}

export type EtiquetaProps = EtiquetaDeStatusProps | EtiquetaLivreProps;

/** Situação visual de cada tom (as cinco do DESIGN.md). */
const SITUACAO_POR_TOM: Readonly<Record<TomEtiqueta, SituacaoVisual>> = {
  sucesso: 'disponivel',
  pendente: 'pendente',
  perigo: 'atraso',
  neutro: 'neutra',
  reservada: 'reservada',
};

/**
 * Tom de cada status, pelo desenho: Disponível, ativo, aprovado, pago = verde; Reservado = azul; Locado, neutro, inativo =
 * preto; Manutenção, pendente, atenção = laranja; Atraso, recusado, bloqueado = vermelho.
 * Os demais status (ex.: ATIVA, EM_ANDAMENTO) mantêm o tom de antes do redesign, a confirmar. Os status de sinistro não
 * estão aqui: o selo deles recebe `rotulo` e `tom` de `features/seguros/regras/tomSinistro.ts`. Sem entrada, vale o tom neutro.
 */
const TOM_POR_STATUS: Readonly<Record<StatusEtiqueta, TomEtiqueta>> = {
  // Cadastro do cliente
  PENDENTE: 'pendente',
  APROVADO: 'sucesso',
  RECUSADO: 'perigo',
  // Veículo
  DISPONIVEL: 'sucesso',
  RESERVADO: 'reservada',
  LOCADO: 'neutro',
  MANUTENCAO: 'pendente',
  VENDIDO: 'neutro',
  BAIXADO: 'neutro',
  // Reserva
  ATIVA: 'pendente',
  CONFIRMADA: 'sucesso',
  CANCELADA: 'neutro',
  CONCLUIDA: 'sucesso',
  // Locação
  EM_ANDAMENTO: 'pendente',
  FINALIZADA: 'sucesso',
  ATRASADA: 'perigo',
  // Documentação da venda
  EM_TRANSFERENCIA: 'pendente',
  // Pagamento
  PAGO: 'sucesso',
  ATRASADO: 'perigo',
  CANCELADO: 'neutro',
};

/**
 * Selo de situação (`.ch` do protótipo): pílula com bolinha e TEXTO, nas cinco situações. Para que serve: mostrar o estado
 * de um registro (veículo, reserva, pagamento...). O texto é obrigatório; a cor só reforça.
 * Uso: `<Etiqueta status={veiculo.status} />` ou `<Etiqueta rotulo="Vence em 30 dias" tom="pendente" />`.
 */
export function Etiqueta(props: EtiquetaProps) {
  // Valor fora do tipo vindo da API (status novo do servidor) cai no tom neutro, em vez de sair sem cor.
  const tom: TomEtiqueta = props.tom ?? (props.status ? (TOM_POR_STATUS[props.status] ?? 'neutro') : 'neutro');
  const situacao = SITUACAO_POR_TOM[tom];
  const rotulo = props.rotulo ?? (props.status ? ROTULO_STATUS[props.status] : '');

  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-pilula px-3 py-1 text-corpo-denso font-semibold ${CLASSES_FUNDO_SITUACAO[situacao]} ${CLASSES_TEXTO_SITUACAO[situacao]} ${props.className ?? ''}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${CLASSES_BOLINHA_SITUACAO[situacao]}`} aria-hidden="true" />
      {rotulo}
    </span>
  );
}
