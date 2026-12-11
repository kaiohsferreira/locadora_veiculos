import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Esqueleto, Icone, ImagemVeiculo } from '@/components/ui';
import { caminhoEditarVeiculo } from '@/routes/caminhos';
import { EtiquetaStatusFrota } from '@/features/frota/componentes/EtiquetaStatusFrota';
import { MenuOperacionalVeiculo } from '@/features/frota/componentes/MenuOperacionalVeiculo';
import { ChassiEAno, PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import type { AcoesStatusTabelaVeiculos } from '@/features/frota/componentes/TabelaVeiculos';
import { CelulaLocadoraFrota } from '@/features/frota/componentes/CelulaLocadoraFrota';
import { CHAVE_COLUNA_LOCADORA_FROTA, inserirColunaDepoisDaPlaca } from '@/features/frota/componentes/colunasLocadoraFrota';
import { montarMenuOperacional } from '@/features/frota/status/menuOperacional';
import { formatarQuilometragem } from '@/lib/formatters';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_FROTA_COLUNA_ACOES,
  MENSAGEM_FROTA_EDITAR,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_CHASSI,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_MODELO,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_ODOMETRO,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_STATUS,
  MENSAGEM_FROTA_TABELA_LEGENDA,
  MENSAGEM_FROTA_VER_DETALHES,
  mensagemFotoAlt,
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

/** Colunas da Lista (protótipo BoFrotaLista): modelo e especificação, placa, chassi e ano, odômetro, status e ações. */
const COLUNAS: readonly ColunaListagemVeiculos[] = [
  { chave: 'modelo', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_MODELO, direita: false },
  { chave: 'placa', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA, direita: false },
  { chave: 'chassi', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_CHASSI, direita: false },
  { chave: 'odometro', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_ODOMETRO, direita: true },
  { chave: 'status', titulo: MENSAGEM_FROTA_LISTAGEM_COLUNA_STATUS, direita: false },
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
  /** Quem cadastra e edita vê o lápis, que abre a edição. Quem não edita vê o olho, que abre o modo leitura. */
  podeEditar?: boolean;
  /** Coluna "Locadora" depois da placa (só a equipe da plataforma). Sem ela, a tabela fica igual à de antes. */
  mostrarLocadora?: boolean;
  /** Opções do filtro de locadora. `undefined` enquanto carregam ou com erro. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Tabela da Lista da frota (protótipo BoFrotaLista, estilo `.t`). Cada linha tem a capa e o nome com a categoria, a placa,
 * o chassi e ano, o odômetro e a situação. Ações: o lápis (quem edita) ou o olho (quem não edita) abrem o cadastro do
 * veículo; os três pontos só com `acoesStatus`. Botões de ação com 40 px, como pede a tabela.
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
        <thead>
          <tr className="border-b border-preto">
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`px-3 py-3 text-corpo-denso font-semibold text-texto-secundario ${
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

/** Caixa de 40 px dos botões de ação da linha (alvo de toque confortável, como pede a tabela). */
const CLASSES_ACAO_LINHA =
  'inline-flex h-10 w-10 items-center justify-center rounded-miudo text-preto transition-colors hover:bg-cinza-medio focus-visible:outline-acento';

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
  return (
    <tr className="border-b border-linha transition-colors hover:bg-cinza-faixa">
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
            <span className="text-corpo-denso font-semibold text-preto">{nome}</span>
            <span className="text-corpo-denso font-medium text-texto-secundario">{veiculo.categoriaNome}</span>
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

      <td className="whitespace-nowrap px-3 py-3 text-right align-middle">
        <div className="inline-flex items-center justify-end gap-1">
          {podeEditar ? (
            <Link
              to={caminhoEditarVeiculo(veiculo.idVeiculo)}
              title={MENSAGEM_FROTA_EDITAR}
              aria-label={mensagemFrotaEditarDoVeiculo(veiculo.placa)}
              className={CLASSES_ACAO_LINHA}
            >
              <Icone nome="edit" tamanho={18} />
            </Link>
          ) : (
            <Link
              to={caminhoEditarVeiculo(veiculo.idVeiculo)}
              title={MENSAGEM_FROTA_VER_DETALHES}
              aria-label={mensagemFrotaVerDetalhesDoVeiculo(veiculo.placa)}
              className={CLASSES_ACAO_LINHA}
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
