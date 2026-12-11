import type { ReactNode } from 'react';
import { Botao, Esqueleto, Etiqueta, ImagemVeiculo } from '@/components/ui';
import { CelulaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/CelulaLocadoraConsulta';
import { montarLocadoraDaLinha } from '@/features/consulta-plataforma/montarLocadoraDaLinha';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { VALOR_AUSENTE, formatarPlaca } from '@/lib/formatters';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_MANUTENCAO_COLUNA_ACOES,
  MENSAGEM_MANUTENCAO_COLUNA_CUSTO,
  MENSAGEM_MANUTENCAO_COLUNA_ENTRADA,
  MENSAGEM_MANUTENCAO_COLUNA_OFICINA,
  MENSAGEM_MANUTENCAO_COLUNA_STATUS,
  MENSAGEM_MANUTENCAO_COLUNA_TIPO,
  MENSAGEM_MANUTENCAO_COLUNA_VEICULO,
  MENSAGEM_MANUTENCAO_EM_ABERTO,
  MENSAGEM_MANUTENCAO_ENCERRAR_OS,
  MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA,
  MENSAGEM_MANUTENCAO_STATUS_EXECUCAO,
  mensagemFotoAlt,
  mensagemManutencaoEncerrarTitulo,
  mensagemManutencaoOs,
} from '@/lib/mensagens';
import { MENSAGEM_CUSTO_TABELA_LEGENDA } from '@/lib/mensagensCustoResultadoFrota';
import { ROTULO_TIPO_MANUTENCAO } from '@/types/enums';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { ManutencaoListaRetorno } from '@/types/manutencao';
import { valorOuAusente } from '@/features/manutencao/custo-resultado/regrasCustoResultado';

const LINHAS_ESQUELETO = 5;

interface ColunaResultado {
  chave: string;
  titulo: string;
  direita?: boolean;
}

/**
 * Colunas do protótipo (BoCustos.html, "Ordens de manutenção"): Veículo e placa, Tipo, Entrada, Oficina, Custo, Status e
 * Ações. Sem a coluna Saída. A equipe da plataforma ganha "Locadora" depois de "Veículo"; só consulta, sem Ações.
 */
function montarColunas(mostrarLocadora: boolean, mostrarAcoes: boolean): readonly ColunaResultado[] {
  const veiculo: ColunaResultado = { chave: 'veiculo', titulo: MENSAGEM_MANUTENCAO_COLUNA_VEICULO };
  const locadora: ColunaResultado = { chave: 'locadora', titulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA };
  const miolo: readonly ColunaResultado[] = [
    { chave: 'tipo', titulo: MENSAGEM_MANUTENCAO_COLUNA_TIPO },
    { chave: 'entrada', titulo: MENSAGEM_MANUTENCAO_COLUNA_ENTRADA },
    { chave: 'oficina', titulo: MENSAGEM_MANUTENCAO_COLUNA_OFICINA },
    { chave: 'custo', titulo: MENSAGEM_MANUTENCAO_COLUNA_CUSTO, direita: true },
    { chave: 'status', titulo: MENSAGEM_MANUTENCAO_COLUNA_STATUS },
  ];
  const acoes: readonly ColunaResultado[] = mostrarAcoes
    ? [{ chave: 'acoes', titulo: MENSAGEM_MANUTENCAO_COLUNA_ACOES, direita: true }]
    : [];
  return [veiculo, ...(mostrarLocadora ? [locadora] : []), ...miolo, ...acoes];
}

export interface TabelaOrdensResultadoProps {
  /** Ordens da página atual (a paginação é do servidor). */
  itens: readonly ManutencaoListaRetorno[];
  carregando: boolean;
  /** Conteúdo quando a página não tem linhas. */
  vazio: ReactNode;
  /** Chamado na primeira falha de capa (a página refaz a consulta, uma vez por visita). */
  aoFalharFotoCapa: () => void;
  /** Abre o modal de encerrar da ordem (só o botão de ordem aberta chama). */
  aoEncerrar: (ordem: ManutencaoListaRetorno) => void;
  /** Equipe da plataforma (só consulta): some a coluna de ações. Padrão falso. */
  somenteConsulta?: boolean;
  /** Equipe da plataforma: a coluna "Locadora" depois de "Veículo". Padrão falso. */
  mostrarLocadora?: boolean;
  /** Opções carregadas do filtro de locadora. Ausentes enquanto carregam ou com erro. */
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Tabela de ordens do protótipo BoCustos.html. Não é filtrada pelo período: a lista de ordens não tem filtro de data. Ordem
 * aberta mostra "Em aberto" no custo e o botão Encerrar ordem; encerrada mostra o custo e a etiqueta Concluída. Rolagem
 * horizontal dentro do próprio bloco, nunca na página.
 */
export function TabelaOrdensResultado({
  itens,
  carregando,
  vazio,
  aoFalharFotoCapa,
  aoEncerrar,
  somenteConsulta = false,
  mostrarLocadora = false,
  opcoesLocadoras,
}: TabelaOrdensResultadoProps) {
  const colunas = montarColunas(mostrarLocadora, !somenteConsulta);
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-left text-corpo-denso" aria-busy={carregando || undefined}>
        <caption className="sr-only">{MENSAGEM_CUSTO_TABELA_LEGENDA}</caption>
        <thead>
          <tr className="border-b border-preto">
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`whitespace-nowrap px-3 pb-3 pt-0 font-semibold text-texto-secundario ${
                  coluna.direita ? 'text-right' : 'text-left'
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
              <tr key={`esqueleto-${indice}`} className="border-b border-linha-clara">
                {colunas.map((coluna) => (
                  <td key={coluna.chave} className="px-3 py-4">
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
            itens.map((ordem) => (
              <LinhaOrdemResultado
                key={ordem.idManutencao}
                ordem={ordem}
                aoFalharFotoCapa={aoFalharFotoCapa}
                aoEncerrar={aoEncerrar}
                mostrarLocadora={mostrarLocadora}
                mostrarAcoes={!somenteConsulta}
                opcoesLocadoras={opcoesLocadoras}
              />
            ))}
        </tbody>
      </table>
    </div>
  );
}

function LinhaOrdemResultado({
  ordem,
  aoFalharFotoCapa,
  aoEncerrar,
  mostrarLocadora,
  mostrarAcoes,
  opcoesLocadoras,
}: {
  ordem: ManutencaoListaRetorno;
  aoFalharFotoCapa: () => void;
  aoEncerrar: (ordem: ManutencaoListaRetorno) => void;
  mostrarLocadora: boolean;
  mostrarAcoes: boolean;
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
}) {
  const nome = `${ordem.marca} ${ordem.modelo}`;
  const locadora = mostrarLocadora ? montarLocadoraDaLinha(ordem, opcoesLocadoras) : null;
  return (
    <tr className="border-b border-linha-clara transition-colors last:border-b-0 hover:bg-cinza-claro">
      <th scope="row" className="px-3 py-3 text-left align-middle font-normal">
        <div className="flex items-center gap-3">
          <ImagemVeiculo
            url={ordem.fotoCapa ? urlDaImagem(ordem.fotoCapa) : null}
            alt={mensagemFotoAlt(nome)}
            className="h-10 w-14 shrink-0 rounded-controle"
            classeFundo="bg-cinza-medio"
            tamanhoIcone={18}
            aoFalhar={aoFalharFotoCapa}
          />
          <div className="flex min-w-0 flex-col">
            <span className="font-semibold text-preto">{nome}</span>
            <span className="text-corpo-denso text-texto-secundario">
              {formatarPlaca(ordem.placa)}, {mensagemManutencaoOs(ordem.idManutencao)}
            </span>
          </div>
        </div>
      </th>

      {mostrarLocadora && (
        <td className="px-3 py-3 align-middle">{locadora !== null && <CelulaLocadoraConsulta {...locadora} />}</td>
      )}

      <td className="px-3 py-3 align-middle text-preto">
        <span className="block">{ROTULO_TIPO_MANUTENCAO[ordem.tipo]}</span>
        {ordem.descricao && <span className="block text-corpo-denso text-texto-secundario">{ordem.descricao}</span>}
      </td>

      <td className="whitespace-nowrap px-3 py-3 align-middle text-corpo-denso font-medium text-preto">
        {valorOuAusente(ordem.dataEntradaStr)}
      </td>

      <td className="px-3 py-3 align-middle text-preto">{ordem.oficina ?? VALOR_AUSENTE}</td>

      <td className="whitespace-nowrap px-3 py-3 text-right align-middle text-corpo-denso font-semibold text-preto">
        {ordem.aberta ? (
          <span className="font-semibold text-texto-secundario">{MENSAGEM_MANUTENCAO_EM_ABERTO}</span>
        ) : (
          valorOuAusente(ordem.custoStr)
        )}
      </td>

      <td className="whitespace-nowrap px-3 py-3 align-middle">
        {ordem.aberta ? (
          <Etiqueta rotulo={MENSAGEM_MANUTENCAO_STATUS_EXECUCAO} tom="pendente" />
        ) : (
          <Etiqueta rotulo={MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA} tom="sucesso" />
        )}
      </td>

      {mostrarAcoes && (
        <td className="whitespace-nowrap px-3 py-3 text-right align-middle">
          {ordem.aberta && (
            <Botao
              variante="secundario"
              tamanho="pequeno"
              aria-label={mensagemManutencaoEncerrarTitulo(ordem.idManutencao)}
              onClick={() => aoEncerrar(ordem)}
            >
              {MENSAGEM_MANUTENCAO_ENCERRAR_OS}
            </Botao>
          )}
        </td>
      )}
    </tr>
  );
}
