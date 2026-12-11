import { Esqueleto } from '@/components/ui';
import { formatarNumero, VALOR_AUSENTE } from '@/lib/formatters';
import { MENSAGEM_VERIFICACAO_CARTAO_UNIDADE } from '@/lib/mensagens';

export interface ResumoPendentesVerificacaoProps {
  /** Total de cadastros pendentes, ou nulo enquanto carrega ou quando a consulta falha. */
  total: number | null;
  carregando: boolean;
}

/**
 * Contador de pendentes da tela 18 (protótipo BoClientes.html): "9 solicitações pendentes", com o número em negrito, ao lado
 * do título. Substitui o antigo cartão. Os outros indicadores do desenho (tempo médio, aprovados hoje e OCR) não existem nesta
 * entrega.
 */
export function ResumoPendentesVerificacao({ total, carregando }: ResumoPendentesVerificacaoProps) {
  if (carregando) return <Esqueleto className="h-6 w-48" />;
  return (
    <p className="text-corpo-denso text-texto-secundario">
      <span className="text-titulo-secao font-bold text-preto">{total === null ? VALOR_AUSENTE : formatarNumero(total)}</span>{' '}
      {MENSAGEM_VERIFICACAO_CARTAO_UNIDADE}
    </p>
  );
}
