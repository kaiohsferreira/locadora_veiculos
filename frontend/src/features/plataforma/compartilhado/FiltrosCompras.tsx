import type { ReactNode } from 'react';
import {
  mensagemComprasAvisoCorteLocadoras,
  MENSAGEM_COMPRAS_ERRO_FILTRO_LOCADORAS,
  MENSAGEM_COMPRAS_FILTRO_LOCADORA,
  MENSAGEM_COMPRAS_FILTRO_LOCADORA_TODAS,
  MENSAGEM_COMPRAS_LIMPAR_FILTROS,
} from '@/lib/mensagens';
import { Botao, Select } from '@/components/ui';
import { CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM } from '@/components/ui/estilosCampo';
import { AbrirPorCodigo } from '@/features/plataforma/compartilhado/AbrirPorCodigo';
import { FiltroPeriodoPlataforma, type PeriodoAplicado } from '@/features/plataforma/compartilhado/FiltroPeriodoPlataforma';
import { opcoesDoFiltroLocadora } from '@/features/plataforma/compartilhado/opcoesLocadoraCompras';
import type { OpcaoLocadoraCompras } from '@/types/plataformaCompras';

export interface FiltrosComprasProps {
  /** Locadora do endereço (undefined = todas). */
  idLocadora: number | undefined;
  aoMudarLocadora: (idLocadora: number | undefined) => void;
  opcoesLocadora: readonly OpcaoLocadoraCompras[];
  erroLocadoras: boolean;
  /** As opções de locadora ainda carregam: enquanto isso, a locadora do endereço não ganha opção extra. */
  carregandoLocadoras: boolean;
  truncadoLocadoras: boolean;
  /** Limite de opções que a resposta devolveu (aparece no aviso de corte). */
  limiteLocadoras: number;
  /**
   * Filtros próprios da aba (estágio e forma nas vendas; situação nas propostas). Quem passar um campo com rótulo escondido
   * (`ocultarRotulo`) deixa o "Limpar filtros" 24 px abaixo dele, porque o botão assume rótulo visível nos vizinhos.
   */
  extras: ReactNode;
  /** Período que o servidor aplicou (undefined enquanto a primeira resposta não chega). */
  periodo: PeriodoAplicado | undefined;
  aoAplicarPeriodo: (periodo: { de?: string; ate?: string }) => void;
  /** Campo "Abrir ... pelo número" (a aba de reservas aceita o prefixo AV-; as outras abas aceitam só o número). */
  rotuloCodigo: string;
  aoAbrirCodigo: (id: number) => void;
  erroCodigo: string | undefined;
  abrindoCodigo: boolean;
  /** Aceita o prefixo "AV-" no número: só a aba de reservas usa (ver AbrirPorCodigo). */
  aceitaPrefixoCodigo?: boolean;
  /**
   * Há algum filtro no endereço: locadora, situação (nas vendas, estágio e forma) ou período. A página não conta.
   * Só então o botão "Limpar filtros" aparece.
   */
  comFiltro: boolean;
  aoLimparFiltros: () => void;
}

/**
 * Filtros das quatro listas de compras (reservas, locações, vendas e propostas): locadora, filtros da aba (extras), período e
 * abrir pelo número. Todos controlados pelo endereço; a tela decide o que muda na URL. O campo do número aceita só o número,
 * exceto na aba de reservas, que aceita também o prefixo AV-.
 */
export function FiltrosCompras({
  idLocadora,
  aoMudarLocadora,
  opcoesLocadora,
  erroLocadoras,
  carregandoLocadoras,
  truncadoLocadoras,
  limiteLocadoras,
  extras,
  periodo,
  aoAplicarPeriodo,
  rotuloCodigo,
  aoAbrirCodigo,
  erroCodigo,
  abrindoCodigo,
  aceitaPrefixoCodigo = false,
  comFiltro,
  aoLimparFiltros,
}: FiltrosComprasProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start">
        <div className="flex w-full flex-col gap-1 sm:w-64">
          <Select
            rotulo={MENSAGEM_COMPRAS_FILTRO_LOCADORA}
            opcoes={opcoesDoFiltroLocadora(opcoesLocadora, idLocadora, carregandoLocadoras)}
            opcaoVazia={MENSAGEM_COMPRAS_FILTRO_LOCADORA_TODAS}
            value={idLocadora === undefined ? '' : String(idLocadora)}
            onChange={(evento) =>
              aoMudarLocadora(evento.target.value === '' ? undefined : Number(evento.target.value))
            }
          />
          {erroLocadoras && (
            <p role="alert" className="text-legenda text-status-perigo">
              {MENSAGEM_COMPRAS_ERRO_FILTRO_LOCADORAS}
            </p>
          )}
          {truncadoLocadoras && (
            <p className="text-legenda text-texto-suave">{mensagemComprasAvisoCorteLocadoras(limiteLocadoras)}</p>
          )}
        </div>
        {extras}
        {comFiltro && (
          <Botao variante="contorno" onClick={aoLimparFiltros} className={`w-full sm:w-auto ${CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM}`}>
            {MENSAGEM_COMPRAS_LIMPAR_FILTROS}
          </Botao>
        )}
      </div>
      <FiltroPeriodoPlataforma aplicado={periodo} aoAplicar={aoAplicarPeriodo} />
      <AbrirPorCodigo
        rotulo={rotuloCodigo}
        aceitaPrefixo={aceitaPrefixoCodigo}
        aoAbrir={aoAbrirCodigo}
        erroServidor={erroCodigo}
        abrindo={abrindoCodigo}
      />
    </div>
  );
}
