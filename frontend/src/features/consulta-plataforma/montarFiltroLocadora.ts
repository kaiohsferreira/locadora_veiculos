import type { OpcaoSelect } from '@/components/ui';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_CONSULTA_LOCADORA_DESATIVADA,
  MENSAGEM_CONSULTA_ROTULO_LOCADORA,
  MENSAGEM_CONSULTA_TODAS_LOCADORAS,
  mensagemComprasLocadoraForaDaLista,
} from '@/lib/mensagens';
import type { ConsultaPlataforma } from './hooks/useConsultaPlataforma';
import { lerIdLocadora } from './locadoraDaUrl';

/** Dados do filtro "Locadora" para qualquer `<select>`: o componente padrão e as telas que pedem visual próprio. */
export interface FiltroLocadoraMontado {
  /** Verdadeiro para a equipe da plataforma. Fora dela, o filtro não aparece. */
  visivel: boolean;
  rotulo: string;
  opcaoTodas: string;
  /** Valor selecionado: o id como texto, ou vazio para "Todas as locadoras". */
  valor: string;
  opcoes: OpcaoSelect[];
  /** Aviso de erro das opções, ou `undefined`. */
  erro: string | undefined;
  /** Recebe o valor do `<select>` e troca a locadora da busca. */
  aoMudar: (valor: string) => void;
}

/**
 * Regras do filtro "Locadora" das telas padrão, sem visual. Locadora desativada leva a marca. O id da URL fora da lista
 * entra como opção extra no fim e selecionada, mas só com as opções carregadas. Com erro, o aviso vem em `erro` e a
 * lista segue em "Todas" (o hook já entrega o id como null).
 */
export function montarFiltroLocadora(consulta: ConsultaPlataforma): FiltroLocadoraMontado {
  const { opcoes } = consulta;
  const itens = opcoes.data?.itens ?? [];
  const carregando = opcoes.data === undefined && !opcoes.isError;
  const opcoesDoSelect: OpcaoSelect[] = itens.map((item) => ({
    valor: String(item.idLocadora),
    rotulo: item.desativada ? `${item.nomeFantasia} ${MENSAGEM_CONSULTA_LOCADORA_DESATIVADA}` : item.nomeFantasia,
  }));
  const idEscolhido = consulta.idLocadora;
  if (!carregando && idEscolhido !== null && !itens.some((item) => item.idLocadora === idEscolhido)) {
    opcoesDoSelect.push({ valor: String(idEscolhido), rotulo: mensagemComprasLocadoraForaDaLista(idEscolhido) });
  }
  return {
    visivel: consulta.ativo,
    rotulo: MENSAGEM_CONSULTA_ROTULO_LOCADORA,
    opcaoTodas: MENSAGEM_CONSULTA_TODAS_LOCADORAS,
    valor: idEscolhido === null ? '' : String(idEscolhido),
    opcoes: opcoesDoSelect,
    erro: opcoes.isError ? obterMensagemErro(opcoes.error) : undefined,
    aoMudar: (valor: string) => consulta.definirLocadora(lerIdLocadora(valor)),
  };
}
