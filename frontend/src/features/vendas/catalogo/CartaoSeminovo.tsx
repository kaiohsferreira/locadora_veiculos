import { Link } from 'react-router-dom';
import { FotoCapaVeiculoVenda } from '@/features/vendas/componentes/FotoCapaVeiculoVenda';
import { textoAnos } from '@/features/vendas/proposta/textosProposta';
import { formatarQuilometragem } from '@/lib/formatters';
import {
  CATALOGO_BOTAO_CARTAO,
  CATALOGO_ROTULO_ANO_CARTAO,
  CATALOGO_ROTULO_COR,
  CATALOGO_ROTULO_PRECO,
} from '@/lib/mensagensCatalogo';
import type { VeiculoAVenda } from '@/types/vendas';
import { caminhoProposta } from './enderecoCatalogo';

export interface CartaoSeminovoProps {
  veiculo: VeiculoAVenda;
  /** Chamado quando a imagem da capa falha ao carregar (a tela refaz a consulta uma vez). */
  aoFalharFoto?: () => void;
}

/** Aparência do botão do cartão (`.bp` do protótipo, 48 px). É um `span` dentro do link, sem ser um segundo destino. */
const CLASSE_BOTAO_CARTAO =
  'mt-auto flex min-h-12 items-center justify-center rounded-controle bg-preto px-6 text-corpo font-semibold text-branco transition-colors group-hover:bg-preto-superficie-alta motion-reduce:transition-none';

/**
 * Cartão de um seminovo (`.vc` do protótipo): foto 4:3 com a quilometragem num selo preto sobre a foto, nome do modelo,
 * "Preço à vista" com o preço do servidor, ano e cor, e o botão "Simular e fazer proposta". O cartão inteiro é um link para
 * a proposta de compra (um único destino por cartão, para teclado e leitor de tela).
 *
 * Fora do protótipo por não haver dado: a versão do modelo (linha abaixo do nome). O servidor não devolve a versão separada.
 */
export function CartaoSeminovo({ veiculo, aoFalharFoto }: CartaoSeminovoProps) {
  const nome = `${veiculo.marca} ${veiculo.modelo}`;
  const anos = textoAnos(veiculo.anoFabricacao, veiculo.anoModelo);

  return (
    <article className="h-full">
      <Link
        to={caminhoProposta(veiculo.idVeiculo)}
        className="group flex h-full flex-col overflow-hidden rounded-painel border border-linha bg-branco transition-colors hover:border-preto motion-reduce:transition-none"
      >
        <div className="relative">
          <FotoCapaVeiculoVenda
            veiculo={veiculo}
            compacta
            className="aspect-[4/3] w-full"
            classeFundo="bg-cinza-medio"
            tamanhoIcone={56}
            aoFalhar={aoFalharFoto}
          />
          <span className="absolute bottom-3 right-3 rounded-pilula bg-preto px-2.5 py-1 text-corpo-denso font-semibold tabular-nums text-branco">
            {formatarQuilometragem(veiculo.kmAtual)}
          </span>
        </div>
        {veiculo.erroFotoCapa && (
          <output className="flex items-center gap-2 bg-situacao-pendente-fundo px-4 py-2 text-corpo-denso text-situacao-pendente-texto">
            {veiculo.erroFotoCapa}
          </output>
        )}

        <div className="flex flex-1 flex-col gap-4 p-5">
          <h2 className="text-titulo-evento text-preto">{nome}</h2>

          <div className="flex flex-col gap-1">
            <span className="text-corpo-denso text-texto-secundario">{CATALOGO_ROTULO_PRECO}</span>
            <p className="largura-125 text-valor-total text-preto tabular-nums">{veiculo.valorVendaStr}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-linha py-3 text-corpo-denso">
            <div>
              <dt className="text-texto-secundario">{CATALOGO_ROTULO_ANO_CARTAO}</dt>
              <dd className="font-semibold tabular-nums text-preto">{anos}</dd>
            </div>
            {veiculo.cor && (
              <div>
                <dt className="text-texto-secundario">{CATALOGO_ROTULO_COR}</dt>
                <dd className="font-semibold text-preto">{veiculo.cor}</dd>
              </div>
            )}
          </dl>

          <span className={CLASSE_BOTAO_CARTAO}>{CATALOGO_BOTAO_CARTAO}</span>
        </div>
      </Link>
    </article>
  );
}
