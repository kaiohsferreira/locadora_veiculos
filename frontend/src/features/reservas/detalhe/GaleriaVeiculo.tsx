import { useState } from 'react';
import { ImagemVeiculo } from '@/components/ui';
import { AvisoFotosReservas } from '@/features/area-cliente/reservas/componentes/AvisoFotosReservas';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';

interface GaleriaVeiculoProps {
  fotos: FotoCapaVeiculo[];
  titulo: string;
  erroFotos: string | null;
  /** Chamado na falha de qualquer foto. A tela decide se renova as URLs (uma vez por visita). */
  aoFalharFoto: () => void;
}

/** Quantas miniaturas ficam ao lado da foto principal (uma coluna no desktop). */
const MINIATURAS_VISIVEIS = 2;
/** Com mais fotos do que este número, a última miniatura mostra o selo "Ver as N fotos". */
const FOTOS_PARA_SELO = 3;

/**
 * Galeria da ficha, sobre fundo preto (Veiculo.html). A foto principal ocupa a maior parte da linha; ao lado ficam as fotos
 * seguintes à atual, em sequência cíclica, para que todas as fotos continuem alcançáveis. Uma foto que falha mostra o ícone
 * de carro e o aviso dela. A falha também avisa a tela, que refaz a consulta para buscar endereços novos das fotos assinadas.
 */
export function GaleriaVeiculo({ fotos, titulo, erroFotos, aoFalharFoto }: GaleriaVeiculoProps) {
  const [escolhida, escolher] = useState(0);
  const [urlComFalha, marcarFalha] = useState<string>();
  const indiceAtual = escolhida < fotos.length ? escolhida : 0;
  const selecionada = fotos[indiceAtual];
  const quantidadeMiniaturas = Math.min(MINIATURAS_VISIVEIS, fotos.length - 1);
  const miniaturas = Array.from({ length: Math.max(quantidadeMiniaturas, 0) }, (_, passo) => (indiceAtual + passo + 1) % fotos.length);

  return (
    <section aria-label={texto.galeria} className="flex flex-col gap-4">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-4">
        <ImagemVeiculo
          url={selecionada?.url}
          alt={texto.foto(indiceAtual + 1, titulo)}
          ajuste="cover"
          classeFundo="bg-preto-superficie"
          className="aspect-[16/10] w-full rounded-painel border border-preto-borda"
          aoFalhar={() => {
            marcarFalha(selecionada?.url);
            aoFalharFoto();
          }}
        />
        {miniaturas.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4">
            {miniaturas.map((indice, posicao) => {
              const ultima = posicao === miniaturas.length - 1;
              return (
                <li key={indice} className="min-w-0">
                  <button
                    type="button"
                    aria-label={texto.selecionarFoto(indice + 1)}
                    onClick={() => escolher(indice)}
                    className="relative block aspect-[16/10] w-full min-w-0 overflow-hidden rounded-painel border border-preto-borda hover:border-sobre-preto-secundario focus-visible:outline-acento-foco-sobre-preto"
                  >
                    <ImagemVeiculo url={urlDaImagem(fotos[indice])} alt="" ajuste="cover" classeFundo="bg-preto-superficie" className="h-full w-full" aoFalhar={aoFalharFoto} />
                    {ultima && fotos.length > FOTOS_PARA_SELO && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-3 left-3 rounded-pilula bg-branco px-3 py-1 text-etiqueta-foto text-preto"
                      >
                        {texto.verFotos(fotos.length)}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {!selecionada && <p className="text-center text-apoio-faixa text-sobre-preto-secundario">{texto.semFoto}</p>}
      {selecionada && urlComFalha === selecionada.url && (
        <output className="block text-center text-apoio-faixa text-sobre-preto">{texto.falhaFoto}</output>
      )}
      {erroFotos && <AvisoFotosReservas mensagem={erroFotos} />}
    </section>
  );
}
