import { Link } from 'react-router-dom';
import { Icone } from '@/components/ui';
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

/** Área de toque mínima no celular (44 px); em telas a partir de sm o tamanho volta ao do desenho. */
const CLASSE_AREA_TOQUE = 'flex min-h-11 items-center gap-1 transition-colors hover:text-navy-profundo sm:min-h-0';

/** Trilha no topo da página: Aluguel de Carros (volta à busca) / categoria (lista da categoria) / veículo. */
export function TrilhaVeiculo({ parametros, parametrosCategoria, categoria, veiculo }: TrilhaVeiculoProps) {
  return (
    <nav aria-label={texto.trilha} className="bg-steel-fundo py-1">
      <div className="mx-auto flex w-full max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-rotulo text-texto-apoio">
          <li>
            <Link to={{ pathname: CAMINHOS.resultadosBusca, search: parametros.toString() }} className={CLASSE_AREA_TOQUE}>
              <Icone nome="car_rental" tamanho={16} />
              <span>{texto.aluguel}</span>
            </Link>
          </li>
          <li aria-hidden="true" className="text-contorno-suave">{texto.separadorTrilha}</li>
          <li className="min-w-0">
            <Link
              to={{ pathname: CAMINHOS.resultadosBusca, search: parametrosCategoria.toString() }}
              className={`${CLASSE_AREA_TOQUE} min-w-0`}
            >
              <span className="truncate">{categoria}</span>
            </Link>
          </li>
          <li aria-hidden="true" className="text-contorno-suave">{texto.separadorTrilha}</li>
          <li aria-current="page" className="min-w-0 truncate font-semibold text-navy-profundo">{veiculo}</li>
        </ol>
      </div>
    </nav>
  );
}

interface SelosVeiculoProps {
  anoFabricacao: number;
  categoria: string;
}

/** Selo "Frota {ano}" e, à direita no desktop, "Grupo {categoria}", como no desenho. */
export function SelosVeiculo({ anoFabricacao, categoria }: SelosVeiculoProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 rounded-sm bg-steel-alto px-2 py-1 text-rotulo text-texto-desenho">
        <Icone nome="verified" tamanho={14} />
        <span>{`${texto.frota} ${anoFabricacao}`}</span>
      </span>
      <span className="ml-auto hidden text-micro text-texto-apoio sm:inline-block">
        {texto.grupo} <strong className="font-bold text-navy-profundo">{categoria}</strong>
      </span>
    </div>
  );
}
