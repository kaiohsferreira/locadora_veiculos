import { Link } from 'react-router-dom';
import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import { CAMINHOS } from '@/routes/caminhos';

interface TrilhaVeiculoProps {
  /** Consulta do endereço: o primeiro item volta para a busca com os mesmos filtros. */
  parametros: URLSearchParams;
  /** Mesma consulta, com o filtro de categoria trocado pela categoria deste veículo e sem a página. */
  parametrosCategoria: URLSearchParams;
  categoria: string;
  veiculo: string;
}

/** Cada link da trilha tem 44 px de altura em todas as larguras, para o toque e para o foco. */
const CLASSE_LINK_TRILHA =
  'inline-flex min-h-11 items-center underline underline-offset-[3px] transition-colors motion-reduce:transition-none hover:text-sobre-preto focus-visible:outline-acento-foco-sobre-preto';

/**
 * Trilha de navegação sobre a faixa preta (Veiculo.html): Aluguel de carros (volta à busca) / categoria (lista da categoria)
 * / veículo. O separador é só visual e fica escondido das tecnologias assistivas.
 */
export function TrilhaVeiculo({ parametros, parametrosCategoria, categoria, veiculo }: TrilhaVeiculoProps) {
  return (
    <nav aria-label={texto.trilha} className="min-w-0">
      <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-corpo-denso text-sobre-preto-trilha">
        <li>
          <Link to={{ pathname: CAMINHOS.resultadosBusca, search: parametros.toString() }} className={CLASSE_LINK_TRILHA}>
            {texto.aluguel}
          </Link>
        </li>
        <li aria-hidden="true">{texto.separadorTrilha}</li>
        <li className="min-w-0">
          <Link
            to={{ pathname: CAMINHOS.resultadosBusca, search: parametrosCategoria.toString() }}
            className={`${CLASSE_LINK_TRILHA} min-w-0 break-words`}
          >
            {categoria}
          </Link>
        </li>
        <li aria-hidden="true">{texto.separadorTrilha}</li>
        <li aria-current="page" className="min-w-0 break-words font-semibold text-sobre-preto">{veiculo}</li>
      </ol>
    </nav>
  );
}
