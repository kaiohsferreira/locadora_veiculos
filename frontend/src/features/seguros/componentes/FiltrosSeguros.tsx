import { FiltroSegmentado, Icone, type OpcaoFiltro } from '@/components/ui';
import {
  SEGUROS_FILTRO_PLACA,
  SEGUROS_FILTRO_PLACA_ETIQUETA,
  SEGUROS_FILTRO_REMOVER_PLACA,
  SEGUROS_FILTRO_SITUACAO,
  SEGUROS_FILTRO_TODAS,
  SEGUROS_FILTRO_VENCENDO,
  textoPilula,
} from '@/lib/mensagensSeguros';
import type { VeiculoPlaca } from '@/types/seguros';
import { CampoVeiculoPlaca } from './CampoVeiculoPlaca';

/** Valores do filtro de situação: todas as apólices ou só as que vencem em até 60 dias. */
const VALOR_TODAS = 'todas';
const VALOR_VENCENDO = 'vencendo';

export interface FiltroSituacaoProps {
  apenasAVencer: boolean;
  /** Contagem de "Todas" (as cadastradas) e de "Vencendo em breve"; ausentes enquanto carregam. */
  totalTodas: number | undefined;
  totalVencendo: number | undefined;
  aoMudarSituacao: (apenasAVencer: boolean) => void;
}

/**
 * Filtro de situação da lista ("Todas (N)" e "Vencendo em breve (N)"), em botões segmentados (protótipo BoSeguros, `.sgm`).
 * A contagem vai no rótulo; sem ela (carregando ou falhou), só o nome.
 */
export function FiltroSituacao({ apenasAVencer, totalTodas, totalVencendo, aoMudarSituacao }: FiltroSituacaoProps) {
  const opcoes: readonly OpcaoFiltro[] = [
    { valor: VALOR_TODAS, rotulo: textoPilula(SEGUROS_FILTRO_TODAS, totalTodas) },
    { valor: VALOR_VENCENDO, rotulo: textoPilula(SEGUROS_FILTRO_VENCENDO, totalVencendo) },
  ];
  return (
    <FiltroSegmentado
      opcoes={opcoes}
      valor={apenasAVencer ? VALOR_VENCENDO : VALOR_TODAS}
      aoMudar={(valor) => aoMudarSituacao(valor === VALOR_VENCENDO)}
      rotuloGrupo={SEGUROS_FILTRO_SITUACAO}
    />
  );
}

export interface FiltroPlacaProps {
  /** Veículo do filtro (com a placa, para a etiqueta), ou nulo para todos. */
  veiculo: { idVeiculo: number; placa: string } | null;
  aoEscolherVeiculo: (veiculo: VeiculoPlaca | null) => void;
}

/** Filtro do veículo pela placa: escolhido, vira etiqueta com ✕ (remover). */
export function FiltroPlaca({ veiculo, aoEscolherVeiculo }: FiltroPlacaProps) {
  return (
    <div className="w-full md:w-[200px]">
      {veiculo === null ? (
        <CampoVeiculoPlaca rotulo={SEGUROS_FILTRO_PLACA} valor={null} aoEscolher={aoEscolherVeiculo} />
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-corpo-denso font-semibold text-preto">{SEGUROS_FILTRO_PLACA}</span>
          <button
            type="button"
            onClick={() => aoEscolherVeiculo(null)}
            aria-label={`${SEGUROS_FILTRO_REMOVER_PLACA} ${veiculo.placa}`}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-pilula border-[1.5px] border-preto bg-branco py-1 pl-4 pr-3 text-corpo-denso font-semibold text-preto transition-colors motion-reduce:transition-none enabled:hover:bg-preto enabled:hover:text-branco"
          >
            {SEGUROS_FILTRO_PLACA_ETIQUETA} {veiculo.placa}
            <Icone nome="close" tamanho={16} />
          </button>
        </div>
      )}
    </div>
  );
}
