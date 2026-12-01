import type { ReactNode } from 'react';
import { Esqueleto, Icone, ImagemVeiculo } from '@/components/ui';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { VALOR_AUSENTE, formatarPlaca } from '@/lib/formatters';
import { MENSAGEM_CUSTO_COLUNA_CUSTO, MENSAGEM_CUSTO_TABELA_LEGENDA } from '@/lib/mensagensCustoResultadoFrota';
import {
  MENSAGEM_MANUTENCAO_COLUNA_ENTRADA,
  MENSAGEM_MANUTENCAO_COLUNA_OFICINA,
  MENSAGEM_MANUTENCAO_COLUNA_SAIDA,
  MENSAGEM_MANUTENCAO_COLUNA_STATUS,
  MENSAGEM_MANUTENCAO_COLUNA_TIPO,
  MENSAGEM_MANUTENCAO_COLUNA_VEICULO,
  MENSAGEM_MANUTENCAO_EM_ABERTO,
  MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA,
  MENSAGEM_MANUTENCAO_STATUS_EXECUCAO,
  mensagemFotoAlt,
  mensagemManutencaoOs,
} from '@/lib/mensagens';
import { ROTULO_TIPO_MANUTENCAO, type TipoManutencao } from '@/types/enums';
import type { ManutencaoListaRetorno } from '@/types/manutencao';
import { valorOuAusente } from '@/features/manutencao/custo-resultado/regrasCustoResultado';

const LINHAS_ESQUELETO = 5;

/** Ordem das colunas do desenho 10 e do contrato: Veículo, Tipo, Oficina, Entrada, Saída, Custo, Status. */
const COLUNAS: readonly { chave: string; titulo: string; direita?: boolean }[] = [
  { chave: 'veiculo', titulo: MENSAGEM_MANUTENCAO_COLUNA_VEICULO },
  { chave: 'tipo', titulo: MENSAGEM_MANUTENCAO_COLUNA_TIPO },
  { chave: 'oficina', titulo: MENSAGEM_MANUTENCAO_COLUNA_OFICINA },
  { chave: 'entrada', titulo: MENSAGEM_MANUTENCAO_COLUNA_ENTRADA },
  { chave: 'saida', titulo: MENSAGEM_MANUTENCAO_COLUNA_SAIDA },
  { chave: 'custo', titulo: MENSAGEM_CUSTO_COLUNA_CUSTO, direita: true },
  { chave: 'status', titulo: MENSAGEM_MANUTENCAO_COLUNA_STATUS },
];

export interface TabelaOrdensResultadoProps {
  /** Ordens da página atual (a paginação é do servidor). */
  itens: readonly ManutencaoListaRetorno[];
  carregando: boolean;
  /** Conteúdo quando a página não tem linhas. */
  vazio: ReactNode;
  /** Chamado na primeira falha de capa (a página refaz a consulta, uma vez por visita). */
  aoFalharFotoCapa: () => void;
}

/**
 * Tabela de ordens do desenho 10. Não é filtrada pelo período: a lista de ordens não tem filtro de data. Sem coluna de
 * ações (o desenho tinha Laudo, Liberar e Aprovar Orçamento, que não existem no sistema).
 */
export function TabelaOrdensResultado({ itens, carregando, vazio, aoFalharFotoCapa }: TabelaOrdensResultadoProps) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left" aria-busy={carregando || undefined}>
        <caption className="sr-only">{MENSAGEM_CUSTO_TABELA_LEGENDA}</caption>
        <thead className="bg-steel-fundo">
          <tr>
            {COLUNAS.map((coluna, indice) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`whitespace-nowrap px-4 py-3 text-micro uppercase tracking-wider text-texto-apoio ${
                  indice === 0 ? 'rounded-l-sm' : ''
                } ${indice === COLUNAS.length - 1 ? 'rounded-r-sm' : ''} ${coluna.direita ? 'text-right' : 'text-left'}`}
              >
                {coluna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-steel-suave text-apoio text-texto-desenho">
          {carregando &&
            Array.from({ length: LINHAS_ESQUELETO }, (_, indice) => (
              <tr key={`esqueleto-${indice}`}>
                {COLUNAS.map((coluna) => (
                  <td key={coluna.chave} className="px-4 py-3.5">
                    <Esqueleto className="h-4 w-full" />
                  </td>
                ))}
              </tr>
            ))}

          {!carregando && itens.length === 0 && (
            <tr>
              <td colSpan={COLUNAS.length}>{vazio}</td>
            </tr>
          )}

          {!carregando &&
            itens.map((ordem) => (
              <LinhaOrdemResultado key={ordem.idManutencao} ordem={ordem} aoFalharFotoCapa={aoFalharFotoCapa} />
            ))}
        </tbody>
      </table>
    </div>
  );
}

/** Etiqueta de situação com o desenho: laranja para "Em Execução"; cinza-azulado com check para "Concluída". */
function EtiquetaSituacao({ aberta }: { aberta: boolean }) {
  return aberta ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-frota-oficina-fundo px-2.5 py-1 text-rotulo font-semibold text-pagamento-texto-pendente">
      <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-orange-acao" />
      {MENSAGEM_MANUTENCAO_STATUS_EXECUCAO}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-steel-linha px-2.5 py-1 text-rotulo font-semibold text-navy-profundo">
      <Icone nome="check_circle" tamanho={14} className="text-frota-oficina" />
      {MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA}
    </span>
  );
}

/** Tipo com a descrição embaixo (o contrato pede a descrição na coluna do tipo). */
function CelulaTipo({ tipo, descricao }: { tipo: TipoManutencao; descricao: string | null }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="font-semibold text-texto-desenho">{ROTULO_TIPO_MANUTENCAO[tipo]}</span>
      {descricao && <span className="text-micro text-texto-apoio">{descricao}</span>}
    </div>
  );
}

function LinhaOrdemResultado({
  ordem,
  aoFalharFotoCapa,
}: {
  ordem: ManutencaoListaRetorno;
  aoFalharFotoCapa: () => void;
}) {
  const nome = `${ordem.marca} ${ordem.modelo}`;
  return (
    <tr className="transition-colors hover:bg-steel-fundo/60">
      <td className="px-4 py-3.5 align-middle">
        <div className="flex items-center gap-2">
          <ImagemVeiculo
            url={ordem.fotoCapa ? urlDaImagem(ordem.fotoCapa) : null}
            alt={mensagemFotoAlt(nome)}
            className="h-10 w-10 shrink-0 rounded-sm"
            classeFundo="bg-steel-suave"
            tamanhoIcone={20}
            aoFalhar={aoFalharFotoCapa}
          />
          <div className="flex min-w-0 flex-col">
            <span className="text-corpo-denso font-semibold text-texto-desenho">{nome}</span>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-sm bg-steel-suave px-1.5 py-0.5 text-micro font-bold tracking-widest text-texto-desenho shadow-sm">
                {formatarPlaca(ordem.placa)}
              </span>
              <span className="text-micro text-contorno">{mensagemManutencaoOs(ordem.idManutencao)}</span>
            </div>
          </div>
        </div>
      </td>

      <td className="px-4 py-3.5 align-middle">
        <CelulaTipo tipo={ordem.tipo} descricao={ordem.descricao} />
      </td>

      <td className="px-4 py-3.5 align-middle">
        <div className="flex items-center gap-1.5">
          <Icone nome="store" tamanho={16} className="text-contorno" />
          <span className="font-medium">{ordem.oficina ?? VALOR_AUSENTE}</span>
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-3.5 align-middle text-dado-tabular font-medium">
        <span className="font-semibold text-texto-desenho">{ordem.dataEntradaStr}</span>
      </td>

      <td className="whitespace-nowrap px-4 py-3.5 align-middle text-dado-tabular font-medium">
        {ordem.aberta ? (
          <span className="text-micro text-contorno">{MENSAGEM_MANUTENCAO_EM_ABERTO}</span>
        ) : (
          <span className="font-semibold text-texto-desenho">{ordem.dataSaidaStr}</span>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle text-dado-tabular font-bold text-texto-desenho">
        {ordem.custo === null ? VALOR_AUSENTE : valorOuAusente(ordem.custoStr)}
      </td>

      <td className="whitespace-nowrap px-4 py-3.5 align-middle">
        <EtiquetaSituacao aberta={ordem.aberta} />
      </td>
    </tr>
  );
}
