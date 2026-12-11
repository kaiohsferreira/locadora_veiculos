import { ImagemVeiculo } from '@/components/ui';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';

export interface FotoVeiculoProps {
  /** Capa do veículo. Nula ou ausente: mostra a caixa com o ícone de carro, como no protótipo sem foto. */
  fotoCapa?: FotoCapaVeiculo | null;
  /** Texto alternativo da foto (marca e modelo). */
  descricao: string;
  /** Chamado quando a imagem falha (ex.: URL vencida). A tela decide se refaz a consulta. */
  aoFalhar?: () => void;
  /** Classe de fundo da caixa (token). Sem a prop, vale `bg-cinza-medio`. */
  classeFundo?: string;
  /** Tamanho da caixa. Sem a prop, a caixa ocupa a altura do cartão, com no mínimo 240 px (Reservas.html e Locacoes.html). */
  className?: string;
  /** Tamanho do ícone de carro quando não há foto. Sem a prop, vale 64. */
  tamanhoIcone?: number;
}

/**
 * Foto de capa do cartão da reserva e da locação. O corte cobre a caixa (object-cover), como no protótipo. Sem foto ou
 * com falha, a caixa mostra o ícone de carro. Quem decide a nova consulta é a tela, por `aoFalhar`.
 */
export function FotoVeiculo({
  fotoCapa,
  descricao,
  aoFalhar,
  classeFundo = 'bg-cinza-medio',
  className = 'h-full min-h-60 w-full',
  tamanhoIcone = 64,
}: FotoVeiculoProps) {
  return (
    <ImagemVeiculo
      url={fotoCapa ? urlDaImagem(fotoCapa) : null}
      alt={descricao}
      ajuste="cover"
      classeFundo={classeFundo}
      className={className}
      tamanhoIcone={tamanhoIcone}
      aoFalhar={aoFalhar}
    />
  );
}
