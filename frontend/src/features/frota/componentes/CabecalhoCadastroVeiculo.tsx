import { Link } from 'react-router-dom';
import {
  MENSAGEM_VEICULO_APOIO_CADASTRAR,
  MENSAGEM_VEICULO_APOIO_EDITAR,
  MENSAGEM_VEICULO_APOIO_LEITURA,
  MENSAGEM_VEICULO_TITULO_CADASTRAR,
  MENSAGEM_VEICULO_TITULO_EDITAR,
  MENSAGEM_VEICULO_TITULO_LEITURA,
  MENSAGEM_VEICULO_TRILHA_CADASTRAR,
  MENSAGEM_VEICULO_TRILHA_EDITAR,
  MENSAGEM_VEICULO_TRILHA_FROTA,
  MENSAGEM_VEICULO_TRILHA_LEITURA,
  MENSAGEM_VEICULO_TRILHA_NAVEGACAO,
} from '@/lib/mensagensVeiculos';
import type { ModoFormularioVeiculo } from './tiposBlocosVeiculo';

export interface CabecalhoCadastroVeiculoProps {
  modo: ModoFormularioVeiculo;
  /** Destino do item "Frota" da trilha (ex.: a rota da frota no back office). */
  caminhoFrota: string;
  /** Mostra o texto de apoio abaixo do título. Padrão: sim. Não mostra quando não há veículo (não encontrado). */
  mostrarApoio?: boolean;
  /** Modo leitura (quem não cadastra nem edita): título, trilha e apoio próprios, sem a palavra Editar. */
  somenteLeitura?: boolean;
}

/**
 * Trilha, título e texto de apoio da tela 05 (`.cr` e o `h1` do protótipo). Na edição o título e o último item da trilha
 * mudam para "Editar veículo", e o apoio passa a ser o da edição. No modo leitura, trilha e título viram "Detalhes do
 * veículo" e o apoio diz que é só consulta. Sem veículo (não encontrado), o texto de apoio não aparece.
 */
export function CabecalhoCadastroVeiculo({
  modo,
  caminhoFrota,
  mostrarApoio = true,
  somenteLeitura = false,
}: CabecalhoCadastroVeiculoProps) {
  const edicao = modo === 'edicao';

  let trilha = MENSAGEM_VEICULO_TRILHA_CADASTRAR;
  let titulo = MENSAGEM_VEICULO_TITULO_CADASTRAR;
  let apoio = MENSAGEM_VEICULO_APOIO_CADASTRAR;
  if (edicao) {
    trilha = MENSAGEM_VEICULO_TRILHA_EDITAR;
    titulo = MENSAGEM_VEICULO_TITULO_EDITAR;
    apoio = MENSAGEM_VEICULO_APOIO_EDITAR;
  }
  if (somenteLeitura) {
    trilha = MENSAGEM_VEICULO_TRILHA_LEITURA;
    titulo = MENSAGEM_VEICULO_TITULO_LEITURA;
    apoio = MENSAGEM_VEICULO_APOIO_LEITURA;
  }

  return (
    <div className="flex flex-col gap-1">
      <nav aria-label={MENSAGEM_VEICULO_TRILHA_NAVEGACAO} className="flex flex-wrap items-center gap-2 text-corpo-denso text-texto-secundario">
        <Link to={caminhoFrota} className="inline-flex min-h-11 items-center transition-colors hover:text-preto">
          {MENSAGEM_VEICULO_TRILHA_FROTA}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-semibold text-preto">
          {trilha}
        </span>
      </nav>
      <h1 className="text-titulo-pagina largura-125 text-preto">{titulo}</h1>
      {mostrarApoio && <p className="text-corpo text-texto-secundario">{apoio}</p>}
    </div>
  );
}
