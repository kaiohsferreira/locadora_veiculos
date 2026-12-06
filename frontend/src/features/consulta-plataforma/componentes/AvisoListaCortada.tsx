import { CLASSES_DICA } from '@/components/ui/estilosCampo';
import { MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA } from '@/lib/mensagens';

export interface AvisoListaCortadaProps {
  /** Verdadeiro quando o servidor mandou `listasCortadas`: a lista chegou aos 200 itens e foi cortada. */
  cortada: boolean;
}

/** Aviso de lista cortada em 200 itens (o `output` já tem o papel de status). Não aparece quando a lista veio inteira. */
export function AvisoListaCortada({ cortada }: AvisoListaCortadaProps) {
  if (!cortada) return null;
  return <output className={`block ${CLASSES_DICA}`}>{MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA}</output>;
}
