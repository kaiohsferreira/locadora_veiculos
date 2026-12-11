import { forwardRef, useId, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { Icone } from '@/components/ui';
import {
  CLASSES_ERRO,
  classesControle,
  classesDica,
  classesEnvoltorioCampo,
  classesRotulo,
  idsDescricao,
} from '@/components/ui/estilosCampo';

/** Caixa do texto colado (protótipo: "BR", "R$", "KM"): mesma altura do controle, fundo cinza-medio e borda da cor do campo. */
const CLASSES_AFIXO =
  'flex shrink-0 items-center border-[1.5px] bg-cinza-medio px-3 text-corpo-denso font-semibold text-texto-apoio-escuro';

export interface CampoAfixadoProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Texto do rótulo (sempre visível). */
  rotulo: string;
  /** Texto colado à esquerda do campo (ex.: "BR", "R$"). Decorativo: o rótulo já diz o que é o campo. */
  prefixo?: string;
  /** Texto colado à direita do campo (ex.: "KM"). Decorativo. */
  sufixo?: string;
  /** Mensagem de erro abaixo do campo, em texto com ícone. */
  erro?: string;
  /** Texto de ajuda abaixo do campo, quando não há erro. */
  dica?: string;
  /** Máscara aplicada a cada digitação (ex.: `normalizarPlacaDigitada`, `mascararMoedaDigitada`). */
  mascara?: (valor: string) => string;
  /** Marca o campo como obrigatório para leitores de tela (o asterisco visual fica de fora). */
  obrigatorio?: boolean;
}

/**
 * Campo de texto com prefixo ou sufixo colado, do mesmo jeito que o `Campo` padrão nas mensagens, no foco e no erro. Para
 * que serve: placa (BR), valor em reais (R$) e odômetro (KM). O texto colado não recebe cliques e fica fora da leitura.
 */
export const CampoAfixado = forwardRef<HTMLInputElement, CampoAfixadoProps>(function CampoAfixado(
  { rotulo, prefixo, sufixo, erro, dica, mascara, obrigatorio = false, id, className = '', onChange, ...props },
  ref,
) {
  const idGerado = useId();
  const idCampo = id ?? `campo-afixado-${idGerado}`;
  const idErro = `${idCampo}-erro`;
  const idDica = `${idCampo}-dica`;

  function aoAlterar(evento: ChangeEvent<HTMLInputElement>) {
    if (mascara) evento.target.value = mascara(evento.target.value);
    onChange?.(evento);
  }

  const corBorda = erro ? 'border-erro' : 'border-borda-campo';
  return (
    <div className={classesEnvoltorioCampo('padrao')}>
      <label htmlFor={idCampo} className={classesRotulo('padrao')}>
        {rotulo}
      </label>
      <div className="flex items-stretch">
        {prefixo !== undefined && (
          <span aria-hidden="true" className={`${CLASSES_AFIXO} rounded-l-controle border-r-0 ${corBorda}`}>
            {prefixo}
          </span>
        )}
        <input
          {...props}
          ref={ref}
          id={idCampo}
          onChange={aoAlterar}
          aria-invalid={erro ? true : undefined}
          aria-required={obrigatorio || undefined}
          aria-describedby={idsDescricao(dica && !erro && idDica, erro && idErro)}
          className={`${classesControle(Boolean(erro))} min-w-0 flex-1 ${prefixo !== undefined ? 'rounded-l-none border-l-0' : ''} ${sufixo !== undefined ? 'rounded-r-none border-r-0' : ''} ${className}`}
        />
        {sufixo !== undefined && (
          <span aria-hidden="true" className={`${CLASSES_AFIXO} rounded-r-controle border-l-0 ${corBorda}`}>
            {sufixo}
          </span>
        )}
      </div>
      {dica && !erro && (
        <p id={idDica} className={classesDica('padrao')}>
          {dica}
        </p>
      )}
      {erro && (
        <p id={idErro} role="alert" className={CLASSES_ERRO}>
          <Icone nome="error" tamanho={14} />
          {erro}
        </p>
      )}
    </div>
  );
});
