import { useId, useRef, useState } from 'react';
import { Botao, Icone, Campo, EstadoErro } from '@/components/ui';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { useCategoriasVeiculos } from '../hooks/useVeiculosDisponiveis';
import {
  calcularLimiteControle, montarLeituraFaixaDiaria, posicaoDoControle, valorDoControle, type FiltrosLateral,
} from './parametrosBusca';
import type { CamposPeriodoBuscaProps } from './CamposPeriodoBusca';

interface FiltrosDisponibilidadeProps extends Pick<CamposPeriodoBuscaProps, 'rascunho' | 'erros' | 'aoAlterar'> {
  aoLimpar: () => void;
  /** Aplica os filtros da lateral na hora, junto com o local e as datas digitados (se válidos). Sem argumento, aplica o que está na tela. */
  aoAplicar: (alteracao?: Partial<FiltrosLateral>) => boolean;
}

const FAIXAS_DIARIA = [
  { campo: 'valorDiariaMin', rotulo: texto.diariaMin, rotuloControle: texto.sliderMin, placeholder: texto.placeholderMinimo },
  { campo: 'valorDiariaMax', rotulo: texto.diariaMax, rotuloControle: texto.sliderMax, placeholder: texto.semLimite },
] as const;

/** Legenda de grupo da lateral (`.fl` do protótipo): 14 px, peso 700. */
const CLASSE_LEGENDA = 'text-corpo-denso font-bold text-preto';

/**
 * Lateral de filtros (Busca.html). No celular, o painel começa recolhido atrás do botão "Filtros" e abre sozinho quando surge
 * um erro. Em telas largas, o painel fica sempre aberto. O botão "Aplicar filtros" aparece em todas as larguras.
 */
export function FiltrosDisponibilidade({ rascunho, erros, aoAlterar, aoLimpar, aoAplicar }: FiltrosDisponibilidadeProps) {
  const categorias = useCategoriasVeiculos();
  const idPainel = useId();
  const botaoFiltros = useRef<HTMLButtonElement>(null);
  const temErroFiltro = Boolean(erros.idCategoria || erros.valorDiariaMin || erros.valorDiariaMax);
  const [painelAberto, definirPainelAberto] = useState(temErroFiltro);

  const [erroAnterior, definirErroAnterior] = useState(temErroFiltro);

  // Um novo erro precisa ficar visível; o usuário ainda pode recolher o painel.
  if (temErroFiltro !== erroAnterior) {
    definirErroAnterior(temErroFiltro);
    if (temErroFiltro) definirPainelAberto(true);
  }

  const opcoes = [
    { valor: '', nome: texto.todosGrupos },
    ...(categorias.data?.itens ?? []).map(({ idCategoria, nome }) => ({ valor: String(idCategoria), nome })),
  ];
  const limiteControle = calcularLimiteControle(rascunho.valorDiariaMin, rascunho.valorDiariaMax);

  return (
    <aside aria-label={texto.tituloFiltros} className="min-w-0">
      <h2 className="lg:hidden">
        <button
          ref={botaoFiltros}
          type="button"
          aria-expanded={painelAberto}
          aria-controls={idPainel}
          onClick={() => definirPainelAberto((aberto) => !aberto)}
          className="flex min-h-11 w-full items-center gap-2 rounded-controle border border-linha bg-branco px-3 text-left text-corpo-denso font-semibold text-preto focus-visible:outline-acento"
        >
          <Icone nome="tune" /> {texto.tituloFiltros}
          <Icone nome={painelAberto ? 'expand_less' : 'expand_more'} className="ml-auto" />
        </button>
      </h2>
      <div id={idPainel} className={painelAberto ? 'mt-3 lg:mt-0' : 'hidden lg:block'}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="hidden items-center gap-2 text-titulo-secao text-preto lg:flex">
            {texto.tituloFiltros}
          </h2>
          <button type="button" onClick={aoLimpar} className="inline-flex min-h-11 items-center text-corpo-denso font-semibold text-preto underline underline-offset-[3px]">
            {texto.limparFiltros}
          </button>
        </div>
        <div className="space-y-6 rounded-painel border border-linha bg-branco p-5">
          <fieldset aria-describedby={erros.idCategoria ? 'erro-categoria-busca' : undefined} className="min-w-0 space-y-1">
            <legend className={`mb-2 ${CLASSE_LEGENDA}`}>{texto.categoriaVeiculo}</legend>
            {opcoes.map(({ valor, nome }) => (
              <label
                key={valor}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-controle px-2 text-corpo-denso text-preto hover:bg-cinza-claro has-[:checked]:bg-cinza-medio has-[:checked]:font-semibold"
              >
                <input
                  type="radio"
                  name="idCategoria"
                  value={valor}
                  checked={rascunho.idCategoria === valor}
                  onChange={() => {
                    aoAlterar('idCategoria', valor);
                    aoAplicar({ idCategoria: valor });
                  }}
                  className="h-4 w-4 shrink-0 accent-preto"
                />
                <span className="min-w-0 break-words">{nome}</span>
              </label>
            ))}
            {erros.idCategoria && <p id="erro-categoria-busca" role="alert" className="text-corpo-denso text-erro-texto">{erros.idCategoria}</p>}
            {categorias.isPending && <output className="block text-corpo-denso text-texto-secundario">{texto.carregandoCategorias}</output>}
            {categorias.isError && (
              <EstadoErro titulo={texto.erroCategorias} aoTentarNovamente={() => void categorias.refetch()} tentando={categorias.isFetching} />
            )}
          </fieldset>
          <fieldset className="grid min-w-0 grid-cols-2 gap-3 border-t border-linha pt-5">
            <legend className="col-span-2 mb-1 flex w-full items-center justify-between gap-2 max-sm:flex-wrap max-sm:[&>span:last-child]:break-all">
              <span className={CLASSE_LEGENDA}>{texto.faixaDiaria}</span>
              {/* Só visual: a faixa já está nos campos de mínimo e máximo, e o nome do grupo fica só com o título. */}
              <span className="text-corpo-denso font-bold tabular-nums text-preto" aria-hidden="true">
                {montarLeituraFaixaDiaria(rascunho)}
              </span>
            </legend>
            {FAIXAS_DIARIA.map(({ campo, rotulo, rotuloControle, placeholder }) => (
              <div key={campo} className="min-w-0">
                <input
                  type="range"
                  aria-label={rotuloControle}
                  aria-valuetext={campo === 'valorDiariaMax' && !rascunho[campo] ? texto.semLimite : undefined}
                  className="mb-2 min-h-11 w-full cursor-pointer accent-preto lg:min-h-6"
                  min="0"
                  max={limiteControle}
                  step="1"
                  value={posicaoDoControle(campo, rascunho[campo], limiteControle)}
                  onChange={(evento) => aoAlterar(campo, valorDoControle(campo, Number(evento.target.value), limiteControle))}
                  onPointerUp={() => aoAplicar()}
                  onKeyUp={() => aoAplicar()}
                  onBlur={() => aoAplicar()}
                />
                <Campo
                  name={campo}
                  rotulo={rotulo}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder={placeholder}
                  className="min-w-0 max-w-full max-sm:h-11 max-sm:px-2"
                  value={rascunho[campo]}
                  erro={erros[campo]}
                  onChange={(evento) => aoAlterar(campo, evento.target.value)}
                  onBlur={() => aoAplicar()}
                  onKeyDown={(evento) => {
                    // Enter aplica os filtros na hora (com o local e as datas digitados, se válidos) e não envia o formulário:
                    // o Buscar é quem cria passo no histórico.
                    if (evento.key !== 'Enter') return;
                    evento.preventDefault();
                    aoAplicar();
                  }}
                />
              </div>
            ))}
          </fieldset>
          <Botao
            type="button"
            larguraTotal
            variante="secundario"
            onClick={() => {
              if (aoAplicar()) {
                botaoFiltros.current?.focus();
                definirPainelAberto(false);
              }
            }}
          >
            {texto.aplicarFiltros}
          </Botao>
        </div>
      </div>
    </aside>
  );
}
