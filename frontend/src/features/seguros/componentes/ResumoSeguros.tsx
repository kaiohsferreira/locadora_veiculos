import type { ReactNode } from 'react';
import { Esqueleto } from '@/components/ui';
import {
  SEGUROS_INDICADOR_A_VENCER_ACAO,
  SEGUROS_NENHUMA_A_VENCER,
  SEGUROS_RESUMO_INDISPONIVEL,
  textoQuantidadeApolices,
  textoResumoAVencer,
  textoResumoCadastradas,
  textoSinistrosEmAberto,
} from '@/lib/mensagensSeguros';

export interface ResumoSegurosProps {
  /** Total de apólices cadastradas (todas, inclusive as vencidas). Ausente enquanto carrega ou se falhou. */
  totalCadastradas: number | undefined;
  /** Total das que vencem de hoje até 60 dias. */
  totalAVencer: number | undefined;
  /**
   * Sinistros com status ABERTO da mesma locadora da lista. Ausente enquanto carrega ou se falhou; zero também não mostra a
   * frase. Não espera pelas apólices nem mostra erro por causa dela.
   */
  sinistrosEmAberto?: number;
  carregando: boolean;
  /** Clicar no trecho "N vencem em até 60 dias" liga o filtro "Vencendo em breve". */
  aoVerAVencer: () => void;
}

/** Frase "2 sinistros seguem em aberto.", com o número em negrito preto; sem sinistros em aberto, nada. */
function trechoSinistros(total: number | undefined): ReactNode {
  if (total === undefined || total <= 0) return null;
  const trecho = textoSinistrosEmAberto(total);
  return (
    <>
      <strong className="font-bold text-preto">{trecho.destaque}</strong>
      {trecho.restante}
    </>
  );
}

/**
 * Resumo da página em frase, com os números em negrito (padrão "Resumo em frase" do DESIGN.md, protótipo BoSeguros):
 * "6 apólices cadastradas, incluindo as vencidas. 1 vence em até 60 dias e requer renovação imediata. 2 sinistros seguem
 * em aberto." O trecho das que vencem é um botão que liga o filtro. A frase dos sinistros some quando o número não vem
 * (carregando, erro ou zero) e não espera pelas apólices.
 */
export function ResumoSeguros({ totalCadastradas, totalAVencer, sinistrosEmAberto, carregando, aoVerAVencer }: ResumoSegurosProps) {
  const sinistros = trechoSinistros(sinistrosEmAberto);

  if (totalCadastradas === undefined || totalAVencer === undefined) {
    return (
      <div className="flex flex-col gap-2">
        {carregando ? (
          <Esqueleto className="h-7 w-full max-w-[980px]" />
        ) : (
          <p className="max-w-[980px] text-frase-visao text-texto-apoio-escuro">{SEGUROS_RESUMO_INDISPONIVEL}</p>
        )}
        {sinistros !== null && <p className="max-w-[980px] text-frase-visao text-texto-apoio-escuro">{sinistros}</p>}
      </div>
    );
  }

  const aVencer = textoResumoAVencer(totalAVencer);
  return (
    <p className="max-w-[980px] text-frase-visao text-texto-apoio-escuro">
      <strong className="font-bold text-preto">{textoQuantidadeApolices(totalCadastradas)}</strong>
      {textoResumoCadastradas(totalCadastradas)}
      {totalAVencer === 0 ? (
        SEGUROS_NENHUMA_A_VENCER
      ) : (
        <>
          <button
            type="button"
            onClick={aoVerAVencer}
            title={SEGUROS_INDICADOR_A_VENCER_ACAO}
            className="inline-flex min-h-11 items-center rounded-controle font-bold text-erro-texto underline underline-offset-4 motion-reduce:transition-none"
          >
            {aVencer.destaque}
          </button>
          {aVencer.restante}
        </>
      )}
      {sinistros !== null && (
        <>
          {' '}
          {sinistros}
        </>
      )}
    </p>
  );
}
