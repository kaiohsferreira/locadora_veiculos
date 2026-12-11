import type { ReactNode } from 'react';
import { Esqueleto, Etiqueta, ImagemVeiculo } from '@/components/ui';
import { ChassiEAno, PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import { EtiquetaStatusFrota } from '@/features/frota/componentes/EtiquetaStatusFrota';
import type { ItemMenuOperacional } from '@/features/frota/status/menuOperacional';
import { CelulaLocadoraFrota } from '@/features/frota/componentes/CelulaLocadoraFrota';
import { CHAVE_COLUNA_LOCADORA_FROTA, inserirColunaDepoisDaPlaca } from '@/features/frota/componentes/colunasLocadoraFrota';
import { formatarQuilometragem } from '@/lib/formatters';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_FROTA_COLUNA_KM,
  MENSAGEM_FROTA_COLUNA_STATUS,
  MENSAGEM_FROTA_COLUNA_VEICULO,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_CHASSI,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA,
  MENSAGEM_FROTA_TABELA_LEGENDA,
  mensagemFotoAlt,
} from '@/lib/mensagens';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import type { CategoriaVeiculo } from '@/types/categorias';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { VeiculoRetorno } from '@/types/veiculos';

/** Uma coluna da tabela: chave, título e alinhamento. */
interface ColunaTabelaVeiculos {
  chave: string;
  titulo: string;
  alinhamento: 'esquerda' | 'direita';
}

/** Colunas da tabela do Painel. Sem ações: a ação do veículo fica no painel de detalhe ao lado. */
const COLUNAS: readonly ColunaTabelaVeiculos[] = [
  { chave: 'veiculo', titulo: MENSAGEM_FROTA_COLUNA_VEICULO, alinhamento: 'esquerda' },
  { chave: 'placa', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA, alinhamento: 'esquerda' },
  { chave: 'chassi', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_CHASSI, alinhamento: 'esquerda' },
  { chave: 'km', titulo: MENSAGEM_FROTA_COLUNA_KM, alinhamento: 'direita' },
  { chave: 'status', titulo: MENSAGEM_FROTA_COLUNA_STATUS, alinhamento: 'esquerda' },
];

const LINHAS_ESQUELETO = 5;

/**
 * Ações de troca de status (usadas pelo painel de detalhe e pela Lista). `aoEscolher` recebe o veículo e o item do menu;
 * a tela já confere o cargo antes de passar este objeto.
 */
export interface AcoesStatusTabelaVeiculos {
  /** Veículo com troca em andamento. Com um pedido em curso, todas as ações ficam bloqueadas. */
  idEmAndamento: number | null;
  /** Chamado com o veículo e o item escolhido no menu. */
  aoEscolher: (veiculo: VeiculoRetorno, item: ItemMenuOperacional) => void;
}

export interface TabelaVeiculosProps {
  /** Veículos da página atual. A paginação é do servidor. */
  itens: readonly VeiculoRetorno[];
  /** Mostra linhas de esqueleto no lugar dos dados (primeira carga). */
  carregando: boolean;
  /** Conteúdo quando não há linhas (ex.: estado vazio da tela). */
  vazio: ReactNode;
  /** Chamado quando a capa de um veículo falha ao abrir (a tela decide se refaz a consulta). */
  aoFalharFotoCapa?: () => void;
  /** Lista de categorias, para mostrar a descrição ao lado do grupo. Sem ela, a linha mostra só o grupo. */
  categorias?: readonly CategoriaVeiculo[];
  /** Veículo selecionado (linha marcada). Nulo quando nenhum está marcado. */
  idSelecionado: number | null;
  /** Chamado com o id quando a pessoa escolhe um veículo pelo nome dele. */
  aoSelecionar: (idVeiculo: number) => void;
  /** Coluna "Locadora" depois da placa (só a equipe da plataforma). Sem ela, a tabela fica igual à de antes. */
  mostrarLocadora?: boolean;
  /** Opções do filtro de locadora. `undefined` enquanto carregam ou com erro. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Tabela do Painel da frota, no estilo `.t` do protótipo: cabeçalho com régua preta, linhas com divisória fina e a linha
 * selecionada em cinza. O nome do veículo é o botão que seleciona a linha (aria-pressed); o painel de detalhe ao lado
 * mostra as ações.
 */
export function TabelaVeiculos({
  itens,
  carregando,
  vazio,
  aoFalharFotoCapa,
  categorias,
  idSelecionado,
  aoSelecionar,
  mostrarLocadora = false,
  opcoesLocadora,
}: TabelaVeiculosProps) {
  const descricaoPorCategoria = new Map<number, string | null>(
    (categorias ?? []).map((categoria) => [categoria.idCategoria, categoria.descricao]),
  );
  const colunas = mostrarLocadora
    ? inserirColunaDepoisDaPlaca(COLUNAS, {
        chave: CHAVE_COLUNA_LOCADORA_FROTA,
        titulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA,
        alinhamento: 'esquerda',
      })
    : COLUNAS;
  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full border-collapse text-corpo-denso" aria-busy={carregando || undefined}>
        <caption className="sr-only">{MENSAGEM_FROTA_TABELA_LEGENDA}</caption>
        <thead>
          <tr className="border-b border-preto">
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`px-3 py-3 text-corpo-denso font-semibold text-texto-secundario ${
                  coluna.alinhamento === 'direita' ? 'text-right' : 'text-left'
                }`}
              >
                {coluna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {carregando &&
            Array.from({ length: LINHAS_ESQUELETO }, (_, indice) => (
              <tr key={`esqueleto-${indice}`}>
                {colunas.map((coluna) => (
                  <td key={coluna.chave} className="px-3 py-3.5">
                    <Esqueleto className="h-4 w-full" />
                  </td>
                ))}
              </tr>
            ))}

          {!carregando && itens.length === 0 && (
            <tr>
              <td colSpan={colunas.length}>{vazio}</td>
            </tr>
          )}

          {!carregando &&
            itens.map((veiculo) => (
              <LinhaVeiculo
                key={veiculo.idVeiculo}
                veiculo={veiculo}
                selecionada={veiculo.idVeiculo === idSelecionado}
                aoSelecionar={aoSelecionar}
                aoFalharFotoCapa={aoFalharFotoCapa}
                descricaoCategoria={descricaoPorCategoria.get(veiculo.idCategoria) ?? null}
                mostrarLocadora={mostrarLocadora}
                opcoesLocadora={opcoesLocadora}
              />
            ))}
        </tbody>
      </table>
    </div>
  );
}

interface LinhaVeiculoProps {
  veiculo: VeiculoRetorno;
  selecionada: boolean;
  aoSelecionar: (idVeiculo: number) => void;
  aoFalharFotoCapa?: () => void;
  descricaoCategoria: string | null;
  mostrarLocadora: boolean;
  opcoesLocadora: readonly OpcaoLocadoraConsulta[] | undefined;
}

function LinhaVeiculo({
  veiculo,
  selecionada,
  aoSelecionar,
  aoFalharFotoCapa,
  descricaoCategoria,
  mostrarLocadora,
  opcoesLocadora,
}: LinhaVeiculoProps) {
  const nome = `${veiculo.marca} ${veiculo.modelo}`;
  return (
    <tr
      className={`border-b border-linha transition-colors hover:bg-cinza-faixa ${selecionada ? 'bg-cinza-medio hover:bg-cinza-medio' : ''}`}
    >
      <td className="px-3 py-3 align-middle">
        <div className="flex items-center gap-3">
          <ImagemVeiculo
            url={veiculo.fotoCapa ? urlDaImagem(veiculo.fotoCapa) : null}
            alt={mensagemFotoAlt(nome)}
            className="h-[58px] w-[84px] shrink-0 rounded-miudo"
            tamanhoIcone={18}
            aoFalhar={aoFalharFotoCapa}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <button
              type="button"
              aria-pressed={selecionada}
              onClick={() => aoSelecionar(veiculo.idVeiculo)}
              className="min-h-10 truncate text-left text-corpo-denso font-semibold text-preto underline-offset-2 hover:underline focus-visible:outline-acento"
            >
              {nome}
            </button>
            <span className="flex flex-wrap items-center gap-1 text-corpo-denso font-medium text-texto-secundario">
              <Etiqueta rotulo={veiculo.categoriaNome} tom="neutro" />
              {descricaoCategoria && <span>{descricaoCategoria}</span>}
            </span>
          </div>
        </div>
      </td>

      <td className="px-3 py-3 align-middle">
        <PlacaMercosul placa={veiculo.placa} />
      </td>

      {mostrarLocadora && (
        <CelulaLocadoraFrota
          crua={{ idLocadora: veiculo.idLocadora, nomeLocadora: veiculo.locadoraNomeFantasia }}
          opcoes={opcoesLocadora}
        />
      )}

      <td className="px-3 py-3 align-middle">
        <ChassiEAno chassi={veiculo.chassi} anoFabricacao={veiculo.anoFabricacao} anoModelo={veiculo.anoModelo} />
      </td>

      <td className="whitespace-nowrap px-3 py-3 text-right align-middle text-corpo-denso font-medium text-preto">
        {formatarQuilometragem(veiculo.kmAtual)}
      </td>

      <td className="px-3 py-3 align-middle">
        <EtiquetaStatusFrota status={veiculo.status} />
      </td>
    </tr>
  );
}
