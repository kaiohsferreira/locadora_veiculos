import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Esqueleto, Icone, ImagemVeiculo } from '@/components/ui';
import { caminhoEditarVeiculo } from '@/routes/caminhos';
import { EtiquetaStatusFrota } from '@/features/frota/componentes/EtiquetaStatusFrota';
import { MenuOperacionalVeiculo } from '@/features/frota/componentes/MenuOperacionalVeiculo';
import { PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import type { AcoesStatusTabelaVeiculos } from '@/features/frota/componentes/TabelaVeiculos';
import { CelulaLocadoraFrota } from '@/features/frota/componentes/CelulaLocadoraFrota';
import { CHAVE_COLUNA_LOCADORA_FROTA, inserirColunaDepoisDaPlaca } from '@/features/frota/componentes/colunasLocadoraFrota';
import { abreviarChassi } from '@/features/frota/listagem/opcoesListagemFrota';
import { montarMenuOperacional } from '@/features/frota/status/menuOperacional';
import { formatarQuilometragem } from '@/lib/formatters';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_FROTA_COLUNA_ACOES,
  MENSAGEM_FROTA_COLUNA_STATUS,
  MENSAGEM_FROTA_EDITAR,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_CATEGORIA,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_MODELO,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_ODOMETRO,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA,
  MENSAGEM_FROTA_TABELA_LEGENDA,
  MENSAGEM_FROTA_VER_DETALHES,
  mensagemFotoAlt,
  mensagemFrotaAnoEChassi,
  mensagemFrotaEditarDoVeiculo,
  mensagemFrotaVerDetalhesDoVeiculo,
} from '@/lib/mensagens';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { VeiculoRetorno } from '@/types/veiculos';

/** Uma coluna da tabela: chave, título e se alinha à direita. */
interface ColunaListagemVeiculos {
  chave: string;
  titulo: string;
  direita: boolean;
}

/** Colunas do desenho 12 (cabeçalho e número de células). Sem caixas de seleção. A coluna de ações existe sempre (lote 4). */
const COLUNAS: readonly ColunaListagemVeiculos[] = [
  { chave: 'placa', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA, direita: false },
  { chave: 'modelo', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_MODELO, direita: false },
  { chave: 'categoria', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_CATEGORIA, direita: false },
  { chave: 'odometro', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_ODOMETRO, direita: false },
  { chave: 'status', titulo: MENSAGEM_FROTA_COLUNA_STATUS, direita: false },
  { chave: 'acoes', titulo: MENSAGEM_FROTA_COLUNA_ACOES, direita: true },
];

const LINHAS_ESQUELETO = 5;

export interface TabelaListagemVeiculosProps {
  /** Veículos da página atual. A paginação é do servidor. */
  itens: readonly VeiculoRetorno[];
  /** Mostra linhas de esqueleto no lugar dos dados (primeira carga). */
  carregando: boolean;
  /** Conteúdo quando não há linhas (ex.: estado vazio da tela). */
  vazio: ReactNode;
  /** Chamado quando a capa de um veículo falha ao abrir (a tela decide se refaz a consulta). */
  aoFalharFotoCapa?: () => void;
  /** Menu de troca de status (três pontos). Só quem pode trocar recebe a propriedade; sem ela, o menu não aparece. */
  acoesStatus?: AcoesStatusTabelaVeiculos;
  /**
   * Quem cadastra e edita (Z8) vê o lápis, que abre a edição. Quem não edita vê o olho, que abre o mesmo cadastro em modo
   * leitura (lote 4).
   */
  podeEditar?: boolean;
  /** Coluna "Locadora" depois da placa (só a equipe da plataforma). Sem ela, a tabela fica igual à de antes. */
  mostrarLocadora?: boolean;
  /** Opções do filtro de locadora (cidade, UF e desativada da coluna). `undefined` enquanto carregam ou com erro. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Tabela da listagem da frota (tela 12). Irmã da `TabelaVeiculos` da tela 11, com as colunas do desenho: placa, modelo e
 * especificação (capa, marca e modelo, ano e chassi abreviado com o chassi inteiro no título), categoria, odômetro e
 * situação. Ações: o lápis (quem edita) ou o olho (quem não edita) abrem o cadastro do veículo; os três pontos só com
 * `acoesStatus`.
 */
export function TabelaListagemVeiculos({
  itens,
  carregando,
  vazio,
  aoFalharFotoCapa,
  acoesStatus,
  podeEditar = false,
  mostrarLocadora = false,
  opcoesLocadora,
}: TabelaListagemVeiculosProps) {
  /** Um menu aberto por vez: guarda o id da linha. Se a linha sumir da página, o menu fecha sozinho. */
  const [idMenuAberto, setIdMenuAberto] = useState<number | null>(null);
  const menuAbertoValido = itens.some((veiculo) => veiculo.idVeiculo === idMenuAberto) ? idMenuAberto : null;
  const colunas = mostrarLocadora
    ? inserirColunaDepoisDaPlaca(COLUNAS, {
        chave: CHAVE_COLUNA_LOCADORA_FROTA,
        titulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA,
        direita: false,
      })
    : COLUNAS;
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-corpo-denso" aria-busy={carregando || undefined}>
        <caption className="sr-only">{MENSAGEM_FROTA_TABELA_LEGENDA}</caption>
        <thead className="bg-steel-fundo">
          <tr>
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`px-4 py-3 text-micro font-semibold uppercase tracking-wider text-contorno ${
                  coluna.direita ? 'whitespace-nowrap text-right' : 'text-left'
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
                  <td key={coluna.chave} className="px-4 py-3.5">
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
              <LinhaListagemVeiculo
                key={veiculo.idVeiculo}
                veiculo={veiculo}
                aoFalharFotoCapa={aoFalharFotoCapa}
                acoesStatus={acoesStatus}
                podeEditar={podeEditar}
                menuAberto={menuAbertoValido === veiculo.idVeiculo}
                aoAbrirMenu={setIdMenuAberto}
                mostrarLocadora={mostrarLocadora}
                opcoesLocadora={opcoesLocadora}
              />
            ))}
        </tbody>
      </table>
    </div>
  );
}

interface LinhaListagemVeiculoProps {
  veiculo: VeiculoRetorno;
  aoFalharFotoCapa?: () => void;
  acoesStatus?: AcoesStatusTabelaVeiculos;
  /** Quem edita vê o lápis; os demais, o olho (modo leitura). */
  podeEditar: boolean;
  /** Este é o menu aberto da tabela. */
  menuAberto: boolean;
  /** Abre o menu desta linha (id) ou fecha qualquer um (null). */
  aoAbrirMenu: (idVeiculo: number | null) => void;
  /** Mostra a célula "Locadora" depois da placa (só a equipe da plataforma). */
  mostrarLocadora: boolean;
  opcoesLocadora: readonly OpcaoLocadoraConsulta[] | undefined;
}

function LinhaListagemVeiculo({
  veiculo,
  aoFalharFotoCapa,
  acoesStatus,
  podeEditar,
  menuAberto,
  aoAbrirMenu,
  mostrarLocadora,
  opcoesLocadora,
}: LinhaListagemVeiculoProps) {
  const nome = `${veiculo.marca} ${veiculo.modelo}`;
  const classesLink =
    'inline-flex items-center justify-center rounded p-1.5 text-contorno transition-colors hover:bg-steel-suave hover:text-texto-desenho focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-acao';
  return (
    <tr className="transition-colors hover:bg-steel-fundo/60">
      <td className="px-4 py-3.5 align-middle">
        <PlacaMercosul placa={veiculo.placa} />
      </td>

      {mostrarLocadora && (
        <CelulaLocadoraFrota
          crua={{ idLocadora: veiculo.idLocadora, nomeLocadora: veiculo.locadoraNomeFantasia }}
          opcoes={opcoesLocadora}
        />
      )}

      <td className="px-4 py-3.5 align-middle">
        <div className="flex items-center gap-2">
          <ImagemVeiculo
            url={veiculo.fotoCapa ? urlDaImagem(veiculo.fotoCapa) : null}
            alt={mensagemFotoAlt(nome)}
            className="h-10 w-12 shrink-0 rounded"
            tamanhoIcone={18}
            aoFalhar={aoFalharFotoCapa}
          />
          <div className="flex min-w-0 flex-col">
            <span className="text-corpo-denso font-semibold text-texto-desenho">{nome}</span>
            <span className="mt-0.5 text-apoio text-contorno" title={veiculo.chassi}>
              {mensagemFrotaAnoEChassi(veiculo.anoModelo, abreviarChassi(veiculo.chassi))}
            </span>
          </div>
        </div>
      </td>

      <td className="px-4 py-3.5 align-middle">
        <span className="inline-flex items-center whitespace-nowrap rounded-sm bg-steel-suave px-2 py-1 text-rotulo text-texto-apoio">
          {veiculo.categoriaNome}
        </span>
      </td>

      <td className="whitespace-nowrap px-4 py-3.5 align-middle text-dado-tabular text-texto-desenho">
        {formatarQuilometragem(veiculo.kmAtual)}
      </td>

      <td className="px-4 py-3.5 align-middle">
        <EtiquetaStatusFrota status={veiculo.status} />
      </td>

      <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle">
        <div className="inline-flex items-center justify-end gap-1">
          {podeEditar ? (
            <Link
              to={caminhoEditarVeiculo(veiculo.idVeiculo)}
              title={MENSAGEM_FROTA_EDITAR}
              aria-label={mensagemFrotaEditarDoVeiculo(veiculo.placa)}
              className={classesLink}
            >
              <Icone nome="edit" tamanho={18} />
            </Link>
          ) : (
            <Link
              to={caminhoEditarVeiculo(veiculo.idVeiculo)}
              title={MENSAGEM_FROTA_VER_DETALHES}
              aria-label={mensagemFrotaVerDetalhesDoVeiculo(veiculo.placa)}
              className={classesLink}
            >
              <Icone nome="visibility" tamanho={18} />
            </Link>
          )}
          {acoesStatus && (
            <MenuOperacionalVeiculo
              placa={veiculo.placa}
              menu={montarMenuOperacional(veiculo.status)}
              aberto={menuAberto}
              desabilitado={acoesStatus.idEmAndamento !== null}
              aoAlternar={() => aoAbrirMenu(menuAberto ? null : veiculo.idVeiculo)}
              aoFechar={() => aoAbrirMenu(null)}
              aoEscolher={(item) => acoesStatus.aoEscolher(veiculo, item)}
            />
          )}
        </div>
      </td>
    </tr>
  );
}
