import { APOIO_ETAPA, textoEtapaDe } from '@/lib/mensagensGestaoVendas';
import type { EtapaNegociacao } from '@/types/gestaoVendas';
import { ETAPAS } from './regrasGestaoVendas';

export interface IndicadorEtapasProps {
  etapa: EtapaNegociacao;
}

/**
 * Etapa da documentação no formato do protótipo BoVendas: quatro segmentos (preto até a etapa atual, cinza depois) e, embaixo,
 * a frase de apoio da etapa (N1). A barra é lida como "Etapa N de 4" pelo leitor de tela; a frase carrega o texto.
 */
export function IndicadorEtapas({ etapa }: IndicadorEtapasProps) {
  const posicao = ETAPAS.indexOf(etapa) + 1;
  return (
    <div className="flex min-w-40 flex-col gap-2">
      <div role="img" aria-label={textoEtapaDe(posicao, ETAPAS.length)} className="flex w-[120px] gap-[3px]">
        {ETAPAS.map((passo, indice) => (
          <i
            key={passo}
            className={`h-1.5 flex-1 rounded-miudo ${indice < posicao ? 'bg-preto' : 'bg-linha'}`}
          />
        ))}
      </div>
      <span className="text-corpo-denso text-texto-secundario">{APOIO_ETAPA[etapa]}</span>
    </div>
  );
}
