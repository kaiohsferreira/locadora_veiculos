import { Link } from 'react-router-dom';
import { Icone } from '@/components/ui';
import {
  PROPOSTA_TRILHA_ATUAL,
  PROPOSTA_TRILHA_CATALOGO,
  PROPOSTA_TRILHA_INICIO,
  PROPOSTA_TRILHA_ROTULO,
} from '@/lib/mensagensProposta';
import { CAMINHOS } from '@/routes/caminhos';

export interface TrilhaPropostaProps {
  /** Marca e modelo do carro; sem carro (carregando ou fora do catálogo), o item some. */
  nomeVeiculo: string | null;
}

/** Mesma classe dos links da trilha do veículo (CabecalhoVeiculo): 44 px de altura, sublinhado e foco sobre preto. */
const CLASSE_LINK_TRILHA =
  'inline-flex min-h-11 items-center underline underline-offset-[3px] transition-colors motion-reduce:transition-none hover:text-sobre-preto focus-visible:outline-acento-foco-sobre-preto';

function Separador() {
  return <Icone nome="chevron_right" tamanho={14} className="text-sobre-preto-apagado" />;
}

/**
 * Trilha do protótipo, na faixa escura: Início > Carros à venda > (carro) > Enviar proposta de compra. Os links são
 * claros sobre o preto e o último item é a página atual.
 */
export function TrilhaProposta({ nomeVeiculo }: TrilhaPropostaProps) {
  return (
    <nav aria-label={PROPOSTA_TRILHA_ROTULO} className="flex flex-wrap items-center gap-1 text-corpo-denso text-sobre-preto-secundario">
      <Link to={CAMINHOS.inicio} className={CLASSE_LINK_TRILHA}>
        {PROPOSTA_TRILHA_INICIO}
      </Link>
      <Separador />
      <Link to={CAMINHOS.seminovos} className={CLASSE_LINK_TRILHA}>
        {PROPOSTA_TRILHA_CATALOGO}
      </Link>
      {nomeVeiculo && (
        <>
          <Separador />
          <span className="text-sobre-preto">{nomeVeiculo}</span>
        </>
      )}
      <Separador />
      <span aria-current="page" className="font-semibold text-branco">
        {PROPOSTA_TRILHA_ATUAL}
      </span>
    </nav>
  );
}
