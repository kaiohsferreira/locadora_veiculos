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
      <figure aria-label={textoEtapaDe(posicao, ETAPAS.length)} className="m-0 flex w-[120px] gap-[3px]">
        {ETAPAS.map((passo, indice) => (
          <i
            key={passo}
            aria-hidden="true"
            className={`h-1.5 flex-1 rounded-miudo ${indice < posicao ? 'bg-preto' : 'bg-linha'}`}
          />
        ))}
      </figure>
      <span className="text-corpo-denso text-texto-secundario">{APOIO_ETAPA[etapa]}</span>
    </div>
  );
}
