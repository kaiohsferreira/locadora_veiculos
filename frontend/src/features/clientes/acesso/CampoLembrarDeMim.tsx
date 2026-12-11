import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { ACESSO_LEMBRAR_DICA, ACESSO_LEMBRAR_ROTULO } from '@/lib/mensagens';

export type CampoLembrarDeMimProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * Caixa "Lembrar de mim por 30 dias" (RF-50), sobre a garagem: caixa de 18 px em branco, rótulo em negrito e a dica
 * na mesma linha (protótipo Acesso.html). Checkbox nativo dentro de um label clicável, com a dica ligada por
 * aria-describedby. Compatível com `register('lembrar')`. Redesenhado em 11/12/2026.
 */
export const CampoLembrarDeMim = forwardRef<HTMLInputElement, CampoLembrarDeMimProps>(function CampoLembrarDeMim(
  props,
  ref,
) {
  const idGerado = useId();
  const idDica = `${idGerado}-dica`;

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1">
      <label className="flex min-h-11 cursor-pointer select-none items-center gap-2.5 text-corpo font-semibold text-branco">
        <input
          {...props}
          ref={ref}
          type="checkbox"
          aria-describedby={idDica}
          className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-branco focus-visible:outline-acento-foco-sobre-preto disabled:cursor-not-allowed"
        />
        <span>{ACESSO_LEMBRAR_ROTULO}</span>
      </label>
      <span id={idDica} className="text-corpo-denso text-sobre-preto-secundario">
        {ACESSO_LEMBRAR_DICA}
      </span>
    </div>
  );
});
