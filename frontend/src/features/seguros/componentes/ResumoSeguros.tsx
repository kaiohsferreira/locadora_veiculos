import { Esqueleto } from '@/components/ui';
import {
  SEGUROS_INDICADOR_A_VENCER_ACAO,
  SEGUROS_NENHUMA_A_VENCER,
  SEGUROS_RESUMO_INDISPONIVEL,
  textoQuantidadeApolices,
  textoResumoAVencer,
  textoResumoCadastradas,
} from '@/lib/mensagensSeguros';

export interface ResumoSegurosProps {
  /** Total de apólices cadastradas (todas, inclusive as vencidas). Ausente enquanto carrega ou se falhou. */
  totalCadastradas: number | undefined;
  /** Total das que vencem de hoje até 60 dias. */
  totalAVencer: number | undefined;
  carregando: boolean;
  /** Clicar no trecho "N vencem em até 60 dias" liga o filtro "Vencendo em breve". */
  aoVerAVencer: () => void;
}

/**
 * Resumo da página em frase, com os números em negrito (padrão "Resumo em frase" do DESIGN.md, protótipo BoSeguros):
 * "6 apólices cadastradas, incluindo as vencidas. 1 vence em até 60 dias e requer renovação imediata." O trecho das que
 * vencem é um botão que liga o filtro. Os sinistros em aberto da frase ficam de fora: a lista não devolve essa contagem.
 */
export function ResumoSeguros({ totalCadastradas, totalAVencer, carregando, aoVerAVencer }: ResumoSegurosProps) {
  if (totalCadastradas === undefined || totalAVencer === undefined) {
    if (carregando) return <Esqueleto className="h-7 w-full max-w-[980px]" />;
    return <p className="max-w-[980px] text-frase-visao text-texto-apoio-escuro">{SEGUROS_RESUMO_INDISPONIVEL}</p>;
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
    </p>
  );
}
