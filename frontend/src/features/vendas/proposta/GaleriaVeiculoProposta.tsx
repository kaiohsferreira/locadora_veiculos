import { useState, type ReactNode } from 'react';
import { Icone, ImagemVeiculo } from '@/components/ui';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import {
  PROPOSTA_GALERIA_FALHA,
  PROPOSTA_GALERIA_ROTULO,
  propostaGaleriaFoto,
  propostaGaleriaSelecionar,
} from '@/lib/mensagensProposta';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';

/** Tamanho do ícone de carro na foto grande quando não há foto: o mesmo da capa do cartão. */
const TAMANHO_ICONE_FOTO_GRANDE = 72;

export interface GaleriaVeiculoPropostaProps {
  /** Fotos na ordem de exibição (a primeira é a capa). Lista vazia mostra o ícone de carro. */
  fotos: FotoCapaVeiculo[];
  /** Marca e modelo: texto alternativo da foto grande quando há uma foto só, ou nenhuma. */
  titulo: string;
  /** Aviso do servidor sobre as fotos, mostrado numa faixa abaixo da galeria. Nulo quando não há erro. */
  erro: string | null;
  /** Chamado quando qualquer imagem da galeria falha (a tela decide se refaz a consulta). */
  aoFalharFoto: () => void;
  /** Conteúdo por cima da foto grande (a quilometragem, no cartão). */
  sobreFoto?: ReactNode;
}

/**
 * Galeria do cartão do carro na proposta. A foto grande usa a URL da foto (nunca a miniatura) e recebe `sobreFoto` por
 * cima. Com 2 ou mais fotos, uma fileira de miniaturas embaixo troca a foto grande, como na ficha de aluguel; cada
 * miniatura é um botão nativo, com teclado. A miniatura usa a miniatura quando existir.
 */
export function GaleriaVeiculoProposta({ fotos, titulo, erro, aoFalharFoto, sobreFoto }: GaleriaVeiculoPropostaProps) {
  const [escolhida, escolher] = useState(0);
  const [urlGrandeComFalha, marcarFalhaGrande] = useState<string | null>(null);
  // Se a lista encolheu e o índice escolhido ficou fora dela, volta para a primeira foto (ajuste durante a renderização).
  if (escolhida > 0 && escolhida >= fotos.length) escolher(0);
  const indiceAtual = escolhida < fotos.length ? escolhida : 0;
  const selecionada = fotos[indiceAtual];
  const urlGrande = selecionada?.url ?? null;
  const grandeFalhou = urlGrande !== null && urlGrande === urlGrandeComFalha;
  const comMiniaturas = fotos.length > 1;

  return (
    <div>
      <div className="relative">
        <ImagemVeiculo
          url={urlGrande}
          alt={comMiniaturas ? propostaGaleriaFoto(indiceAtual + 1, titulo) : titulo}
          ajuste="cover"
          className="aspect-[16/10] w-full"
          tamanhoIcone={TAMANHO_ICONE_FOTO_GRANDE}
          aoFalhar={() => {
            marcarFalhaGrande(urlGrande);
            aoFalharFoto();
          }}
        />
        {sobreFoto}
      </div>

      {grandeFalhou && (
        <output className="block px-4 pt-2 text-center text-apoio text-texto-apoio">{PROPOSTA_GALERIA_FALHA}</output>
      )}

      {comMiniaturas && (
        <fieldset aria-label={PROPOSTA_GALERIA_ROTULO} className="min-w-0 px-6 pt-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {fotos.map((foto, indice) => (
              <button
                key={indice}
                type="button"
                aria-label={propostaGaleriaSelecionar(indice + 1)}
                aria-pressed={indice === indiceAtual}
                onClick={() => escolher(indice)}
                className="min-w-0 overflow-hidden rounded-cartao border-2 border-borda hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy aria-pressed:border-navy"
              >
                <ImagemVeiculo
                  url={urlDaImagem(foto)}
                  alt=""
                  className="aspect-[16/10] w-full"
                  tamanhoIcone={24}
                  aoFalhar={aoFalharFoto}
                />
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {erro && (
        <output className="mt-4 flex items-center gap-2 bg-status-pendente-fundo px-4 py-2 text-corpo-denso text-status-pendente">
          <Icone nome="image_not_supported" tamanho={18} />
          <span>{erro}</span>
        </output>
      )}
    </div>
  );
}
