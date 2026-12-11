import { useEffect, useState } from 'react';
import { Botao, useAviso } from '@/components/ui';
import {
  MENSAGEM_RESERVAS_COPIADO,
  MENSAGEM_RESERVAS_COPIAR,
  MENSAGEM_RESERVAS_COPIA_FALHOU,
} from '@/lib/mensagens';

export interface BotaoCopiarCodigoProps {
  codigo: string;
  /** Classes extras do botão. Sem a prop, vale `ml-auto` (alinhamento no fim da faixa). */
  className?: string;
}

/**
 * Botão "Copiar código" (`.bs` do protótipo), no fim da faixa do código. Copia o código para a área de transferência e o
 * rótulo vira "Copiado!" por 2 segundos.
 */
export function BotaoCopiarCodigo({ codigo, className = 'ml-auto' }: BotaoCopiarCodigoProps) {
  const aviso = useAviso();
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return undefined;
    const temporizador = window.setTimeout(() => setCopiado(false), 2000);
    return () => window.clearTimeout(temporizador);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
    } catch {
      aviso.erro(MENSAGEM_RESERVAS_COPIA_FALHOU);
    }
  }

  return (
    <Botao variante="secundario" tamanho="medio" icone="content_copy" onClick={() => void copiar()} className={className}>
      <span aria-live="polite">{copiado ? MENSAGEM_RESERVAS_COPIADO : MENSAGEM_RESERVAS_COPIAR}</span>
    </Botao>
  );
}
