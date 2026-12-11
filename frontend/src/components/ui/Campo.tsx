import { forwardRef, useId, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { Icone } from './Icone';
import {
  CLASSES_APOIO_ROTULO,
  CLASSES_ERRO,
  CLASSES_ERRO_SOBRE_PRETO,
  classesControle,
  classesControleSobrePreto,
  classesDica,
  classesEnvoltorioCampo,
  classesRotulo,
  idsDescricao,
  type AlturaCampo,
  type VarianteCampo,
} from './estilosCampo';

export interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Texto do rótulo (sempre obrigatório, por acessibilidade). */
  rotulo: string;
  /** Mensagem de erro exibida abaixo do campo (ex.: `errors.cpf?.message`). */
  erro?: string;
  /** Texto de ajuda exibido abaixo do campo quando não há erro. */
  dica?: string;
  /** Marca o campo como obrigatório para leitores de tela e mostra o asterisco no rótulo (veja `ocultarAsterisco`). */
  obrigatorio?: boolean;
  /** Mantém o rótulo só para leitores de tela (ex.: barra de filtros densa). */
  ocultarRotulo?: boolean;
  /** Máscara aplicada a cada digitação (ex.: `formatarCpf`, `formatarPlaca` de `@/lib/formatters`). */
  mascara?: (valor: string) => string;
  /** Nome do ícone Material Symbols mostrado dentro do campo, à esquerda. Opcional. */
  iconeInicial?: string;
  /**
   * `padrao` (visual de sempre) ou `sobrePreto` (sobre fundo preto, como a barra da garagem na tela de acesso).
   * Padrão: `padrao`.
   */
  variante?: VarianteCampo;
  /** Esconde só o asterisco visual; `aria-required` segue para leitores de tela. */
  ocultarAsterisco?: boolean;
  /** Texto de apoio na linha do rótulo, à direita (ex.: "Conforme documento oficial"). Opcional. */
  apoioRotulo?: string;
  /** Classes do texto de apoio do rótulo (ex.: a pílula "4 diárias" da busca). Sem ela, vale o estilo padrão do apoio. Opcional. */
  apoioRotuloClasse?: string;
  /** O apoio do rótulo fica inteiro (sem quebrar por dentro); se não couber ao lado do rótulo, desce para a linha de baixo. Opcional. */
  apoioRotuloDesce?: boolean;
  /** Ícone Material Symbols dentro do texto de apoio do rótulo, antes do texto (ex.: o "event_available" do selo). Só aparece junto com `apoioRotulo`. Opcional. */
  apoioRotuloIcone?: string;
  /** Mostra o ícone de "conferido" à direita, dentro do campo (valor válido). Opcional. */
  valido?: boolean;
  /** Altura do controle da variante padrão: `padrao` (48 px) ou `filtro` (44 px, para barras de filtro). Padrão: padrao. */
  altura?: AlturaCampo;
}

/** Classes do input conforme a variante (a padrão só ganha `pl-10` quando há ícone inicial). */
function classesDoControle(variante: VarianteCampo, temErro: boolean, comIcone: boolean, altura: AlturaCampo): string {
  if (variante === 'sobrePreto') return classesControleSobrePreto(temErro, false);
  return `${classesControle(temErro, altura)}${comIcone ? ' pl-10' : ''}`;
}

/**
 * Campo de texto com rótulo, obrigatório (*) e mensagem de erro. Para que serve: qualquer entrada de texto de formulário.
 * Classe do protótipo: `.f` dentro de `.fg` (altura 48 px, borda de 1,5 px, rótulo sempre visível acima, ajuda abaixo).
 * Variante padrão = redesign; a variante `sobrePreto` é a do fundo escuro da tela de acesso.
 * Exemplo: `<Campo rotulo="E-mail" obrigatorio {...register('email')} erro={errors.email?.message} />`.
 * Compatível com React Hook Form: `<Campo rotulo="CPF" {...register('cpf')} erro={errors.cpf?.message} />`.
 */
export const Campo = forwardRef<HTMLInputElement, CampoProps>(function Campo(
  {
    rotulo,
    erro,
    dica,
    obrigatorio = false,
    ocultarRotulo = false,
    mascara,
    iconeInicial,
    variante = 'padrao',
    ocultarAsterisco = false,
    apoioRotulo,
    apoioRotuloClasse,
    apoioRotuloDesce = false,
    apoioRotuloIcone,
    valido,
    altura = 'padrao',
    id,
    className = '',
    onChange,
    ...props
  },
  ref,
) {
  const idGerado = useId();
  const idCampo = id ?? `campo-${idGerado}`;
  const idErro = `${idCampo}-erro`;
  const idDica = `${idCampo}-dica`;
  const idApoio = `${idCampo}-apoio`;

  function aoAlterar(evento: ChangeEvent<HTMLInputElement>) {
    if (mascara) {
      evento.target.value = mascara(evento.target.value);
    }
    onChange?.(evento);
  }

  const classesInput = classesDoControle(variante, Boolean(erro), iconeInicial !== undefined, altura);
  const comEnvoltorio = iconeInicial !== undefined || valido === true;

  const input = (
    <input
      {...props}
      ref={ref}
      id={idCampo}
      onChange={aoAlterar}
      aria-invalid={erro ? true : undefined}
      aria-required={obrigatorio || undefined}
      aria-describedby={idsDescricao(apoioRotulo && idApoio, dica && !erro && idDica, erro && idErro)}
      className={`${classesInput} ${className}`}
    />
  );

  // Com `apoioRotuloDesce`, o apoio fica inteiro e, se não couber ao lado do rótulo, desce para a linha de baixo.
  const apoioDesce = apoioRotuloDesce && apoioRotulo !== undefined;
  const classeLinhaRotulo = apoioDesce
    ? 'flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5'
    : 'flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2';
  const classeApoioDesce = apoioDesce ? ' shrink-0 whitespace-nowrap' : '';

  const elementoRotulo = (
    <label htmlFor={idCampo} className={ocultarRotulo ? 'sr-only' : classesRotulo(variante)}>
      {rotulo}
      {obrigatorio && !ocultarAsterisco && (
        <span className="ml-0.5 text-erro" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );

  return (
    <div className={classesEnvoltorioCampo(variante)}>
      {apoioRotulo === undefined ? (
        elementoRotulo
      ) : (
        <div className={classeLinhaRotulo}>
          {elementoRotulo}
          <span id={idApoio} className={(apoioRotuloClasse ?? CLASSES_APOIO_ROTULO) + classeApoioDesce}>
            {apoioRotuloIcone !== undefined && <Icone nome={apoioRotuloIcone} tamanho={12} />}
            {apoioRotulo}
          </span>
        </div>
      )}
      {!comEnvoltorio ? (
        input
      ) : (
        <div className="relative flex items-center">
          {iconeInicial !== undefined && (
            <Icone
              nome={iconeInicial}
              tamanho={20}
              className="pointer-events-none absolute text-texto-secundario left-3.5"
            />
          )}
          {input}
          {valido === true && !erro && (
            // Campo de data nativo tem o próprio ícone de calendário na borda direita: o "conferido" fica ao lado dele.
            <Icone
              nome="check_circle"
              tamanho={20}
              preenchido
              className={`pointer-events-none absolute text-situacao-disponivel-texto ${props.type === 'date' ? 'right-10' : 'right-3'}`}
            />
          )}
        </div>
      )}
      {dica && !erro && (
        <p id={idDica} className={classesDica(variante)}>
          {dica}
        </p>
      )}
      {erro && (
        <p id={idErro} role="alert" className={variante === 'sobrePreto' ? CLASSES_ERRO_SOBRE_PRETO : CLASSES_ERRO}>
          <Icone nome="error" tamanho={14} />
          {erro}
        </p>
      )}
    </div>
  );
});
