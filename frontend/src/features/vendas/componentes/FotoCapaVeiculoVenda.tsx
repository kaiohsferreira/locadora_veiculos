import { Icone, ImagemVeiculo } from '@/components/ui';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import type { VeiculoAVenda } from '@/types/vendas';

export interface FotoCapaVeiculoVendaProps {
  veiculo: Pick<VeiculoAVenda, 'marca' | 'modelo' | 'fotoCapa' | 'erroFotoCapa'>;
  /** Tamanho e proporção da caixa da foto. Padrão: paisagem 16:9 na largura toda. */
  className?: string;
  /** Tamanho do ícone de carro quando não há foto. Padrão: 72. */
  tamanhoIcone?: number;
  /** Chamado quando a imagem falha ao carregar (a tela pode refazer a consulta uma vez). */
  aoFalhar?: () => void;
  /**
   * Miniatura (linhas de tabela): sem a faixa de erro embaixo. Quem usa a miniatura mostra o `erroFotoCapa` como texto ao
   * lado. Padrão: false (a faixa de erro aparece, como antes).
   */
  compacta?: boolean;
  /**
   * Texto alternativo da foto. Padrão: marca e modelo. Vazio ("") quando a foto é só decorativa, porque o nome do veículo já
   * está ao lado (a miniatura da tabela da gestão de vendas).
   */
  alt?: string;
  /**
   * Cor de fundo da caixa, como classe de token (ex.: "bg-cinza-medio"). Padrão: o fundo de sempre (telas que ainda não
   * foram redesenhadas). A proposta e o catálogo passam o token novo.
   */
  classeFundo?: string;
}

/**
 * Foto de capa de um seminovo, usada na proposta (P6-FE-02), no catálogo (P6-FE-01) e na gestão de vendas (P6-FE-03). Com
 * foto, mostra a foto; sem foto, o ícone de carro; quando o servidor manda `erroFotoCapa` (fotoCapa nula), mostra o ícone e,
 * embaixo, uma faixa com o texto do servidor (ícone e texto, nunca só cor). Com `compacta`, só a caixa da imagem.
 */
export function FotoCapaVeiculoVenda({
  veiculo,
  className = 'aspect-[16/9] w-full',
  tamanhoIcone = 72,
  aoFalhar,
  compacta = false,
  alt,
  classeFundo,
}: FotoCapaVeiculoVendaProps) {
  return (
    <div className={classeFundo ?? 'bg-cinza-medio'}>
      <ImagemVeiculo
        url={veiculo.fotoCapa ? urlDaImagem(veiculo.fotoCapa) : null}
        alt={alt ?? `${veiculo.marca} ${veiculo.modelo}`}
        ajuste="cover"
        className={className}
        classeFundo={classeFundo}
        tamanhoIcone={tamanhoIcone}
        aoFalhar={aoFalhar}
      />
      {!compacta && veiculo.erroFotoCapa && (
        <output className="flex items-center gap-2 bg-situacao-pendente-fundo px-4 py-2 text-corpo-denso text-situacao-pendente-texto">
          <Icone nome="image_not_supported" tamanho={18} />
          <span>{veiculo.erroFotoCapa}</span>
        </output>
      )}
    </div>
  );
}
