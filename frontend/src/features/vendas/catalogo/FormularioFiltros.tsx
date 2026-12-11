import type { FormEvent, ReactNode } from 'react';
import { Botao, Campo } from '@/components/ui';
import { mascararMoedaDigitada } from '@/lib/formatters';
import {
  CATALOGO_BOTAO_APLICAR,
  CATALOGO_BOTAO_LIMPAR,
  CATALOGO_EXEMPLO_KM,
  CATALOGO_EXEMPLO_MARCA,
  CATALOGO_ROTULO_ANO,
  CATALOGO_ROTULO_ATE,
  CATALOGO_ROTULO_DE,
  CATALOGO_ROTULO_FAIXA_PRECO,
  CATALOGO_ROTULO_KM,
  CATALOGO_ROTULO_MARCA,
} from '@/lib/mensagensCatalogo';
import { mascararAno, mascararKm, type CamposFiltro, type ChaveFiltroCatalogo, type ErrosFiltro } from './filtrosCatalogo';

/**
 * Como os campos se dispõem. `linha` (padrão, dos celulares e da janela): quatro grupos em grade, duas colunas a partir de
 * md e quatro a partir de xl. `lateral` (a coluna de filtros do computador, protótipo): uma coluna, com o Aplicar em largura
 * total e o Limpar como link abaixo; em md, duas colunas.
 */
export type DisposicaoFiltros = 'linha' | 'lateral';

export interface FormularioFiltrosProps {
  /** Prefixo dos ids dos campos (a coluna do computador e a janela do celular ficam na mesma página). */
  idBase: string;
  campos: CamposFiltro;
  erros: ErrosFiltro;
  aoMudar: (campo: ChaveFiltroCatalogo, valor: string) => void;
  aoAplicar: () => void;
  aoLimpar: () => void;
  /** Padrão: `linha`. */
  disposicao?: DisposicaoFiltros;
}

/**
 * Alinhamento a partir de `md`, quando a caixa de Marca ou de Km divide a linha com um grupo "De"/"Até". O envoltório
 * desce o campo inteiro (rótulo, caixa e erro) 28px, para o rótulo ficar na linha do rótulo "De"/"Até" e a caixa na
 * mesma altura da caixa do grupo. A conta: a legenda do grupo tem 20px e mais 8px de margem inferior; o `gap-2` do
 * fieldset não entra entre a legenda e o grupo, porque a legenda não é item do flex. `min-w-0` deixa a célula da grade
 * encolher. Se a legenda, a margem da legenda ou a altura do rótulo mudarem, este valor muda junto.
 */
const CLASSE_DESCER_CAMPO_AO_GRUPO = 'min-w-0 md:pt-7';

/** Na coluna lateral, a partir de lg a grade é de uma coluna e nada desce: cada campo fica no seu lugar. */
const CLASSE_DESCER_CAMPO_LATERAL = 'min-w-0 md:pt-7 lg:pt-0';

/** Título de um grupo de dois campos ("De" e "Até"), lado a lado. */
function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-corpo-denso font-semibold text-preto">{titulo}</legend>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </fieldset>
  );
}

/**
 * Campos dos filtros do catálogo: marca, faixa de preço, ano do modelo (de/até) e km máximo. Os filtros só valem ao aplicar
 * (botão ou Enter), para não buscar a cada tecla.
 */
export function FormularioFiltros({
  idBase,
  campos,
  erros,
  aoMudar,
  aoAplicar,
  aoLimpar,
  disposicao = 'linha',
}: FormularioFiltrosProps) {
  const lateral = disposicao === 'lateral';
  const classeDescer = lateral ? CLASSE_DESCER_CAMPO_LATERAL : CLASSE_DESCER_CAMPO_AO_GRUPO;

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    aoAplicar();
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={enviar} noValidate>
      <div
        className={
          lateral
            ? 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-1'
            : 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4'
        }
      >
        <div className={classeDescer}>
          <Campo
            id={`${idBase}-marca`}
            rotulo={CATALOGO_ROTULO_MARCA}
            placeholder={CATALOGO_EXEMPLO_MARCA}
            autoComplete="off"
            value={campos.marca}
            onChange={(evento) => aoMudar('marca', evento.target.value)}
            erro={erros.marca}
          />
        </div>
        <Grupo titulo={CATALOGO_ROTULO_FAIXA_PRECO}>
          <Campo
            id={`${idBase}-preco-minimo`}
            rotulo={CATALOGO_ROTULO_DE}
            inputMode="decimal"
            autoComplete="off"
            mascara={mascararMoedaDigitada}
            value={campos.precoMinimo}
            onChange={(evento) => aoMudar('precoMinimo', evento.target.value)}
            erro={erros.precoMinimo}
          />
          <Campo
            id={`${idBase}-preco-maximo`}
            rotulo={CATALOGO_ROTULO_ATE}
            inputMode="decimal"
            autoComplete="off"
            mascara={mascararMoedaDigitada}
            value={campos.precoMaximo}
            onChange={(evento) => aoMudar('precoMaximo', evento.target.value)}
            erro={erros.precoMaximo}
          />
        </Grupo>
        <Grupo titulo={CATALOGO_ROTULO_ANO}>
          <Campo
            id={`${idBase}-ano-minimo`}
            rotulo={CATALOGO_ROTULO_DE}
            inputMode="numeric"
            autoComplete="off"
            mascara={mascararAno}
            value={campos.anoMinimo}
            onChange={(evento) => aoMudar('anoMinimo', evento.target.value)}
            erro={erros.anoMinimo}
          />
          <Campo
            id={`${idBase}-ano-maximo`}
            rotulo={CATALOGO_ROTULO_ATE}
            inputMode="numeric"
            autoComplete="off"
            mascara={mascararAno}
            value={campos.anoMaximo}
            onChange={(evento) => aoMudar('anoMaximo', evento.target.value)}
            erro={erros.anoMaximo}
          />
        </Grupo>
        <div className={classeDescer}>
          <Campo
            id={`${idBase}-km-maximo`}
            rotulo={CATALOGO_ROTULO_KM}
            placeholder={CATALOGO_EXEMPLO_KM}
            inputMode="numeric"
            autoComplete="off"
            mascara={mascararKm}
            value={campos.kmMaximo}
            onChange={(evento) => aoMudar('kmMaximo', evento.target.value)}
            erro={erros.kmMaximo}
          />
        </div>
      </div>
      {lateral ? (
        <div className="flex flex-col items-stretch gap-2">
          <Botao type="submit" tamanho="medio" larguraTotal>
            {CATALOGO_BOTAO_APLICAR}
          </Botao>
          <Botao type="button" variante="fantasma" className="underline underline-offset-4" onClick={aoLimpar}>
            {CATALOGO_BOTAO_LIMPAR}
          </Botao>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Botao type="button" variante="fantasma" onClick={aoLimpar}>
            {CATALOGO_BOTAO_LIMPAR}
          </Botao>
          <Botao type="submit" icone="filter_alt">
            {CATALOGO_BOTAO_APLICAR}
          </Botao>
        </div>
      )}
    </form>
  );
}
