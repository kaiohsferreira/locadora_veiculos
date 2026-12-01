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
          className="flex min-h-11 w-full items-center gap-2 rounded-md border border-borda bg-branco px-3 text-left text-corpo-denso font-semibold text-navy"
        >
          <Icone nome="tune" /> {texto.tituloFiltros}
          <Icone nome={painelAberto ? 'expand_less' : 'expand_more'} className="ml-auto" />
        </button>
      </h2>
      <div id={idPainel} className={painelAberto ? 'mt-3 lg:mt-0' : 'hidden lg:block'}>
        <div className="mb-3 flex items-center justify-end gap-2 lg:justify-between">
          <h2 className="hidden items-center gap-2 text-nome-veiculo text-navy lg:flex">
            <Icone nome="tune" tamanho={20} /> {texto.tituloFiltros}
          </h2>
          <button type="button" onClick={aoLimpar} className="min-h-11 text-rotulo font-semibold text-frota-oficina hover:underline lg:min-h-10">
            {texto.limparFiltros}
          </button>
        </div>
        <div className="space-y-6 rounded-cartao border border-borda bg-branco p-4 shadow-cartao">
          <fieldset aria-describedby={erros.idCategoria ? 'erro-categoria-busca' : undefined} className="min-w-0 space-y-1">
            <legend className="mb-2 text-rotulo uppercase text-navy">{texto.categoriaVeiculo}</legend>
            {opcoes.map(({ valor, nome }) => (
              <label key={valor} className="flex min-h-11 cursor-pointer items-center gap-2 rounded p-2 text-corpo-denso text-navy hover:bg-steel-fundo has-[:checked]:bg-steel-suave has-[:checked]:font-semibold lg:min-h-10">
                <input
                  type="radio"
                  name="idCategoria"
                  value={valor}
                  checked={rascunho.idCategoria === valor}
                  onChange={() => {
                    aoAlterar('idCategoria', valor);
                    aoAplicar({ idCategoria: valor });
                  }}
                  className="shrink-0 accent-navy"
                />
                <span className="min-w-0 break-words">{nome}</span>
              </label>
            ))}
            {erros.idCategoria && <p id="erro-categoria-busca" role="alert" className="text-legenda text-status-perigo">{erros.idCategoria}</p>}
            {categorias.isPending && <output className="block text-legenda text-texto-apoio">{texto.carregandoCategorias}</output>}
            {categorias.isError && (
              <EstadoErro titulo={texto.erroCategorias} aoTentarNovamente={() => void categorias.refetch()} tentando={categorias.isFetching} />
            )}
          </fieldset>
          <fieldset className="grid min-w-0 grid-cols-2 gap-3 border-t border-borda pt-2">
            <legend className="col-span-2 flex w-full items-center justify-between gap-2 max-sm:flex-wrap max-sm:[&>span:last-child]:break-all">
              <span className="text-rotulo uppercase text-navy">{texto.faixaDiaria}</span>
              {/* Só visual: a faixa já está nos campos de mínimo e máximo, e o nome do grupo fica só com o título. */}
              <span className="text-dado-tabular font-bold text-frota-oficina" aria-hidden="true">
                {montarLeituraFaixaDiaria(rascunho)}
              </span>
            </legend>
            {FAIXAS_DIARIA.map(({ campo, rotulo, rotuloControle, placeholder }) => (
              <div key={campo} className="min-w-0">
                <input
                  type="range"
                  aria-label={rotuloControle}
                  aria-valuetext={campo === 'valorDiariaMax' && !rascunho[campo] ? texto.semLimite : undefined}
                  className="mb-2 min-h-11 w-full cursor-pointer accent-navy lg:min-h-6"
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
                  className="min-w-0 max-w-full max-sm:!h-11 max-sm:!px-2"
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
            className="min-h-11 !text-navy lg:hidden"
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
