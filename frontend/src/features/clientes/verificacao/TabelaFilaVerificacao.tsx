import type { MouseEvent, ReactNode } from 'react';
import { Esqueleto, Etiqueta } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { formatarCpf } from '@/lib/formatters';
import {
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_VERIFICACAO_COLUNA_CLIENTE,
  MENSAGEM_VERIFICACAO_COLUNA_CPF,
  MENSAGEM_VERIFICACAO_COLUNA_DATA,
  MENSAGEM_VERIFICACAO_COLUNA_STATUS,
  MENSAGEM_VERIFICACAO_TABELA_LEGENDA,
  mensagemVerificacaoAbrirCadastro,
} from '@/lib/mensagens';
import type { LocadoraCruaDaLinha, OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { ClienteFila } from '@/types/verificacaoCadastros';
import { dataHoraExibicao, iniciaisCliente } from './regras';

type ChaveColuna = 'cliente' | 'cpf' | 'locadora' | 'data' | 'status';

interface ColunaFila {
  chave: ChaveColuna;
  titulo: string;
  /** Largura de referência do protótipo (40, 21, 21 e 18 por cento). */
  largura: string;
}

/** Colunas da fila (tela 18, protótipo): cliente, CPF, data do cadastro e status. Sem coluna de ação: o nome abre o painel. */
const COLUNAS: readonly ColunaFila[] = [
  // O cliente absorve a largura que sobra; com max-w-0 o nome longo corta com reticências em vez de empurrar a tabela.
  { chave: 'cliente', titulo: MENSAGEM_VERIFICACAO_COLUNA_CLIENTE, largura: 'w-full max-w-0' },
  { chave: 'cpf', titulo: MENSAGEM_VERIFICACAO_COLUNA_CPF, largura: 'w-[21%]' },
  { chave: 'data', titulo: MENSAGEM_VERIFICACAO_COLUNA_DATA, largura: 'w-[21%]' },
  { chave: 'status', titulo: MENSAGEM_VERIFICACAO_COLUNA_STATUS, largura: 'w-[18%]' },
];

/** Coluna "Locadora" da equipe da plataforma: logo depois do CPF (a que identifica a linha), antes de data e status. */
const COLUNA_LOCADORA: ColunaFila = {
  chave: 'locadora',
  titulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  largura: 'w-[18%]',
};

const COLUNAS_COM_LOCADORA: readonly ColunaFila[] = [COLUNAS[0], COLUNAS[1], COLUNA_LOCADORA, ...COLUNAS.slice(2)];

/**
 * Classes extras da coluna. A data some quando o painel está aberto abaixo de 1400px: as colunas não cabem sem cortar o nome
 * (o painel já mostra a data do pedido). Sem painel, a coluna de data aparece sempre.
 */
function classeDaColuna(chave: ChaveColuna, comPainel: boolean): string {
  if (chave === 'data' && comPainel) return 'hidden min-[1400px]:table-cell';
  return '';
}

/** Id e nome da locadora que a linha traz do servidor (visão da equipe). */
function lerLocadoraDaLinha(cliente: ClienteFila): LocadoraCruaDaLinha {
  return { idLocadora: cliente.idLocadora, nomeLocadora: cliente.nomeLocadora };
}

const LINHAS_ESQUELETO = 5;

export interface TabelaFilaVerificacaoProps {
  /** Linhas da página atual. A paginação é do servidor. */
  itens: readonly ClienteFila[];
  /** Mostra linhas de esqueleto no lugar dos dados (primeira carga). */
  carregando: boolean;
  /** Conteúdo quando não há linhas (lista vazia, com ou sem filtro). */
  vazio: ReactNode;
  /** Cliente cujo painel está aberto: a linha dele fica destacada. */
  idSelecionado: number | null;
  /**
   * Abre o painel do cliente. Recebe a locadora da linha (null fora da visão da equipe): o mesmo cliente pode aparecer em
   * mais de uma locadora, e o painel precisa saber qual.
   */
  aoAbrir: (idCliente: number, idLocadora: number | null) => void;
  /**
   * Painel lateral aberto: a coluna de data some abaixo de 1400px (o painel já mostra a data do pedido) e o nome do cliente
   * corta com reticências quando não cabe. Sem painel, a coluna de data aparece sempre.
   */
  comPainel?: boolean;
  /** Mostra a coluna "Locadora" (só na visão da equipe da plataforma). Fora dela, a tabela é a mesma de sempre. */
  comLocadora?: boolean;
  /** Opções carregadas do filtro (cidade, UF e desativada). `undefined` enquanto carregam ou com erro: a célula segue com o nome da linha. */
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
  /** Locadora da linha aberta (visão da equipe). Junto com `idSelecionado`, marca só a linha do par cliente x locadora. */
  locadoraSelecionada?: number | null;
}

/**
 * Tabela da fila de verificação (tela 18, protótipo BoClientes.html). Cada linha tem as iniciais e o nome do cliente (o nome
 * é o botão que abre o painel), o CPF, a data do cadastro e o status. A linha inteira também abre o painel; o botão continua
 * sendo o caminho do teclado e do leitor de tela. O e-mail não entra na fila: aparece no painel (decisão 9).
 */
export function TabelaFilaVerificacao({
  itens,
  carregando,
  vazio,
  idSelecionado,
  aoAbrir,
  comPainel = false,
  comLocadora = false,
  opcoesLocadoras,
  locadoraSelecionada = null,
}: TabelaFilaVerificacaoProps) {
  const colunas = comLocadora ? COLUNAS_COM_LOCADORA : COLUNAS;
  const celulaLocadora = comLocadora
    ? colunaLocadora<ClienteFila>(lerLocadoraDaLinha, opcoesLocadoras).renderizar
    : null;

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse" aria-busy={carregando || undefined}>
        <caption className="sr-only">{MENSAGEM_VERIFICACAO_TABELA_LEGENDA}</caption>
        <thead>
          <tr>
            {colunas.map((coluna) => (
              <th
                key={coluna.chave}
                scope="col"
                className={`${coluna.largura} border-b border-preto pb-3 text-left text-corpo-denso font-semibold text-texto-secundario ${classeDaColuna(coluna.chave, comPainel)}`}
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
                  <td key={coluna.chave} className={`border-b border-linha-clara py-3 ${classeDaColuna(coluna.chave, comPainel)}`}>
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
            itens.map((cliente) => (
              <LinhaFila
                key={`${cliente.idCliente}-${cliente.idLocadora ?? ''}`}
                cliente={cliente}
                selecionada={
                  cliente.idCliente === idSelecionado &&
                  (!comLocadora || (cliente.idLocadora ?? null) === locadoraSelecionada)
                }
                aoAbrir={aoAbrir}
                comPainel={comPainel}
                celulaLocadora={celulaLocadora}
              />
            ))}
        </tbody>
      </table>
    </div>
  );
}

interface LinhaFilaProps {
  cliente: ClienteFila;
  selecionada: boolean;
  aoAbrir: (idCliente: number, idLocadora: number | null) => void;
  comPainel: boolean;
  /** Célula da locadora (visão da equipe); null quando a coluna não aparece. */
  celulaLocadora: ((cliente: ClienteFila) => ReactNode) | null;
}

function LinhaFila({ cliente, selecionada, aoAbrir, comPainel, celulaLocadora }: LinhaFilaProps) {
  const nome = cliente.nome;
  const idLocadora = cliente.idLocadora ?? null;
  // Com a coluna da locadora, o botão do nome aponta para a célula dela: a mesma pessoa em duas locadoras tem o mesmo nome.
  const idCelulaLocadora =
    celulaLocadora !== null && idLocadora !== null ? `locadora-cadastro-${cliente.idCliente}-${idLocadora}` : undefined;
  // Clique em qualquer ponto da linha abre o painel. A linha não é controle: sem role e sem tabindex (o botão do nome é o caminho do teclado).
  return (
    <tr
      aria-current={selecionada || undefined}
      onClick={() => aoAbrir(cliente.idCliente, idLocadora)}
      className={`cursor-pointer transition-colors ${selecionada ? 'bg-cinza-medio' : 'hover:bg-cinza-claro'}`}
    >
      <th scope="row" className="w-full max-w-0 border-b border-linha-clara py-3 pr-4 text-left font-normal">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-situacao-neutra-fundo text-corpo-denso font-semibold text-situacao-neutra-texto"
          >
            {iniciaisCliente(nome)}
          </span>
          <button
            type="button"
            aria-label={mensagemVerificacaoAbrirCadastro(nome)}
            aria-describedby={idCelulaLocadora}
            onClick={(evento: MouseEvent<HTMLButtonElement>) => {
              // O clique também chega à linha: parar a propagação garante uma única abertura.
              evento.stopPropagation();
              aoAbrir(cliente.idCliente, idLocadora);
            }}
            className="inline-flex min-h-10 min-w-0 max-w-full items-center rounded-controle text-left font-semibold text-preto underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
          >
            <span title={nome} className="block min-w-0 truncate">{nome}</span>
          </button>
        </div>
      </th>
      <td className="whitespace-nowrap border-b border-linha-clara py-3 pr-4 text-corpo-denso text-preto tabular-nums">
        {formatarCpf(cliente.cpf)}
      </td>
      {celulaLocadora !== null && (
        <td id={idCelulaLocadora} className="border-b border-linha-clara py-3 pr-4 text-corpo-denso text-preto">
          {celulaLocadora(cliente)}
        </td>
      )}
      <td className={`whitespace-nowrap border-b border-linha-clara py-3 pr-4 text-corpo-denso text-texto-secundario ${classeDaColuna('data', comPainel)}`}>
        {dataHoraExibicao(cliente.dataCadastro)}
      </td>
      <td className="whitespace-nowrap border-b border-linha-clara py-3 text-corpo-denso">
        <Etiqueta status={cliente.status} />
      </td>
    </tr>
  );
}
