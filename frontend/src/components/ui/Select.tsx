import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { Icone } from './Icone';
import {
  CLASSES_ERRO,
  classesControle,
  classesDica,
  classesEnvoltorioCampo,
  classesRotulo,
  idsDescricao,
  type AlturaCampo,
} from './estilosCampo';

export interface OpcaoSelect {
  valor: string;
  rotulo: string;
  desabilitada?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Texto do rótulo (sempre obrigatório, por acessibilidade). */
  rotulo: string;
  /** Opções da lista. Para enums do domínio, use `criarOpcoes()` de `@/types/enums`. */
  opcoes: readonly OpcaoSelect[];
  /** Mensagem de erro exibida abaixo do campo. */
  erro?: string;
  /** Texto de ajuda exibido abaixo do campo quando não há erro. */
  dica?: string;
  /** Mostra o asterisco no rótulo e marca o campo como obrigatório para leitores de tela. */
  obrigatorio?: boolean;
  /** Esconde só o asterisco visual; `aria-required` segue para leitores de tela. */
  ocultarAsterisco?: boolean;
  /** Mantém o rótulo só para leitores de tela. */
  ocultarRotulo?: boolean;
  /** Texto da primeira opção, de valor vazio. `false` remove essa opção. Padrão: "Selecione". */
  opcaoVazia?: string | false;
  /** Nome do ícone Material Symbols mostrado dentro da lista, à esquerda. Opcional. */
  iconeInicial?: string;
  /** Altura do controle da variante padrão: `padrao` (48 px) ou `filtro` (44 px, para barras de filtro). Padrão: padrao. */
  altura?: AlturaCampo;
}

/**
 * Lista de seleção nativa, estilizada, com rótulo, obrigatório (*) e erro. Para que serve: escolher uma opção de lista fechada.
 * Classe do protótipo: `.f` com `<select>` (mesmo controle do Campo, com a seta à direita).
 * Exemplo: `<Select rotulo="Categoria" opcoes={opcoes} {...register('categoria')} />`.
 * Compatível com React Hook Form: `<Select rotulo="Status" opcoes={...} {...register('status')} />`.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    rotulo,
    opcoes,
    erro,
    dica,
    obrigatorio = false,
    ocultarAsterisco = false,
    ocultarRotulo = false,
    opcaoVazia = 'Selecione',
    iconeInicial,
    altura = 'padrao',
    id,
    className = '',
    ...props
  },
  ref,
) {
  const idGerado = useId();
  const idCampo = id ?? `select-${idGerado}`;
  const idErro = `${idCampo}-erro`;
  const idDica = `${idCampo}-dica`;
  const comIconeInicial = iconeInicial !== undefined;

  return (
    <div className={classesEnvoltorioCampo('padrao')}>
      <label htmlFor={idCampo} className={ocultarRotulo ? 'sr-only' : classesRotulo('padrao')}>
        {rotulo}
        {obrigatorio && !ocultarAsterisco && (
          <span className="ml-0.5 text-erro" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative">
        <select
          {...props}
          ref={ref}
          id={idCampo}
          aria-invalid={erro ? true : undefined}
          aria-required={obrigatorio || undefined}
          aria-describedby={idsDescricao(dica && !erro && idDica, erro && idErro)}
          className={`${classesControle(Boolean(erro), altura)} appearance-none pr-10${comIconeInicial ? ' pl-10' : ''} ${className}`}
        >
          {opcaoVazia !== false && <option value="">{opcaoVazia}</option>}
          {opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor} disabled={opcao.desabilitada}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
        {comIconeInicial && (
          <Icone
            nome={iconeInicial}
            tamanho={20}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-texto-secundario"
          />
        )}
        <Icone nome="expand_more" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-texto-secundario" />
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
