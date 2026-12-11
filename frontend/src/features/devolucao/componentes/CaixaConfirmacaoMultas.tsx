import { useEffect, useRef } from 'react';
import { Botao } from '@/components/ui';
import { MENSAGENS_MULTAS_LOCACAO as M } from '@/lib/mensagensMultasLocacao';

export interface CaixaConfirmacaoMultasProps {
  /** Confirmar só com a consulta disponível (regra em regrasMultasLocacao). */
  podeConfirmar: boolean;
  /** Cancelar só antes de confirmar (regra em regrasMultasLocacao). */
  podeCancelar: boolean;
  /** Consulta em curso: a caixa segue aberta, marcada como ocupada, com o botão de confirmar em carregamento. */
  consultando: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}

/**
 * Caixa de confirmação antes de consultar as multas, dentro do cartão de multas (não é modal). A consulta lança as cobranças
 * na locação, por isso pede confirmação. Segue o padrão da caixa de encerramento: foco no título ao abrir.
 */
export function CaixaConfirmacaoMultas({ podeConfirmar, podeCancelar, consultando, aoConfirmar, aoCancelar }: CaixaConfirmacaoMultasProps) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  // Ao abrir a caixa, e de novo quando a consulta começa, o foco vai para o título. O botão de confirmar fica desabilitado
  // durante a consulta (carregando), e um botão desabilitado derruba o foco; o título segue focável dentro da caixa.
  useEffect(() => {
    tituloRef.current?.focus();
  }, [consultando]);
  return (
    <section aria-labelledby="caixa-consulta-multas" aria-busy={consultando} className="flex flex-col gap-4 rounded-bloco border border-preto bg-cinza-claro p-4">
      <h3 ref={tituloRef} tabIndex={-1} id="caixa-consulta-multas" className="text-subtitulo text-preto outline-none">{M.confirmarTitulo}</h3>
      <p className="text-corpo-denso text-preto">{M.confirmarTexto}</p>
      {consultando && <output className="block text-corpo-denso font-semibold text-preto">{M.consultando}</output>}
      <div className="flex flex-wrap gap-3">
        <Botao variante="primario" carregando={consultando} disabled={!podeConfirmar} onClick={aoConfirmar}>{M.confirmarAcao}</Botao>
        <Botao variante="contorno" disabled={!podeCancelar} onClick={aoCancelar}>{M.cancelar}</Botao>
      </div>
    </section>
  );
}
