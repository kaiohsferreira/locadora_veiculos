import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { obterMensagemErro } from '@/lib/erros';
import {
  PARAMETRO_LOCADORA,
  PARAMETRO_PAGINA,
  PARAMETROS_LIMPAR_FILTROS_COMPRAS,
  TAMANHO_PAGINA_LISTAGEM,
  ehNumeroDoEndereco,
  ehPaginaDoEndereco,
  limitarPaginaListagem,
  montarBuscaListagem,
} from '@/features/plataforma/compartilhado/parametrosListagem';

export interface OpcoesListaComGaveta {
  /** Título (h1) da tela: recebe o foco ao entrar, ao trocar de página e ao fechar a gaveta sem link. */
  refTitulo: RefObject<HTMLElement>;
  /** Link da aba escolhida (layout da área), quando a entrada na página veio de uma troca de aba: o foco fica nele. */
  refFocoAba?: RefObject<HTMLElement | null>;
  /** Escreve no endereço da tela (a mesma função do useSearchParams; `replace` troca a entrada do histórico). */
  definirBusca: (atualizador: (anterior: URLSearchParams) => URLSearchParams, opcoes?: { replace?: boolean }) => void;
  /** Endereço atual da tela: página e gaveta inválidas saem dele. */
  busca: URLSearchParams;
  /** Total de registros da página carregada (undefined até a primeira resposta). Página além do total vai para a última. */
  total: number | undefined;
  /** Id da gaveta aberta (null = fechada). */
  idGaveta: number | null;
  /** Nome do parâmetro do endereço que abre a gaveta ("reserva", "locacao", "venda", "proposta"). */
  parametroGaveta: string;
  /** Lista em busca (a troca de página só dá o foco quando a página nova chega). */
  buscando: boolean;
  /** Há página carregada. */
  temDados: boolean;
  /** Página do endereço. Uma página que já está no cache muda este valor e leva o foco ao título na hora. */
  pagina: number;
  /** Opções de consulta do detalhe do registro (o abrir pelo número lê o detalhe ANTES de abrir a gaveta). */
  opcoesDetalhe: (id: number) => Parameters<QueryClient['fetchQuery']>[0];
}

export interface ListaComGaveta {
  /** Link que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  /** Erro do campo "abrir pelo número" (texto do servidor ou do formato). */
  erroCodigo: string | undefined;
  setErroCodigo: (erro: string | undefined) => void;
  /** Abrindo pelo número (o campo fica ocupado). */
  abrindoCodigo: boolean;
  /** Filtros aplicam na hora e voltam para a primeira página. */
  alterarFiltro: (mudancas: Readonly<Record<string, string | undefined>>) => void;
  /** Troca de página: pede o foco no título quando a página nova chegar. */
  mudarPagina: (nova: number) => void;
  /** Tira do endereço os filtros e a página (o caminho da aba fica; a gaveta aberta fica). */
  limparFiltros: () => void;
  /** Abre a gaveta pelo link da linha: o link recebe o foco de volta ao fechar. */
  abrirGaveta: (id: number, gatilho: HTMLElement) => void;
  /** Fecha a gaveta tirando o parâmetro. Sem link de origem, o foco vai ao título. */
  fecharGaveta: () => void;
  /** Abre pelo número: o detalhe é lido antes. Com erro, o texto fica junto do campo e a gaveta não abre. */
  abrirPorNumero: (id: number) => Promise<void>;
}

/**
 * Mecânica da lista com gaveta, igual nas telas de aluguéis e de vendas: foco no título (entrar, trocar de página e fechar
 * a gaveta sem link), link que abriu a gaveta guardado e devolvido ao fechar, abrir pelo número com o detalhe lido antes,
 * filtro voltando à página 1 e página limitada a 5.
 */
export function useListaComGaveta(opcoes: OpcoesListaComGaveta): ListaComGaveta {
  const {
    refTitulo,
    refFocoAba,
    definirBusca,
    busca,
    total,
    idGaveta,
    parametroGaveta,
    buscando,
    temDados,
    pagina,
    opcoesDetalhe,
  } = opcoes;
  const queryClient = useQueryClient();

  /** Link que abriu a gaveta: recebe o foco de volta quando ela fecha. */
  const refGatilho = useRef<HTMLElement | null>(null);
  /** A gaveta foi aberta sem link (pelo campo do número ou pelo endereço): ao fechar, o foco vai ao título. */
  const focarTituloAoFecharGaveta = useRef(false);
  /** Troca de página pediu o foco no título: vale quando a página nova chegar. */
  const focarTituloAposTroca = useRef(false);
  const [erroCodigo, setErroCodigo] = useState<string | undefined>(undefined);
  const [abrindoCodigo, setAbrindoCodigo] = useState(false);

  // Ao entrar na página, o foco vai ao título (h1). Quando a entrada veio de uma aba da área, o foco fica no link da aba.
  // O link é lido só na primeira execução e guardado aqui: o layout zera a referência depois da troca de caminho, e o
  // React repete o efeito de montagem em desenvolvimento (StrictMode), que leria null e levaria o foco ao título.
  const alvoAbaLido = useRef<HTMLElement | null | undefined>(undefined);
  useEffect(() => {
    if (alvoAbaLido.current === undefined) alvoAbaLido.current = refFocoAba?.current ?? null;
    const aba = alvoAbaLido.current;
    if (aba !== null && aba.isConnected) {
      aba.focus();
      return;
    }
    refTitulo.current?.focus();
  }, [refFocoAba, refTitulo]);

  // Depois da troca de página, o foco vai ao título quando a página nova chega. Página que já está no cache não
  // começa busca: a mudança de página (pagina) é o que faz o efeito rodar, e o foco vai ao título na hora.
  useEffect(() => {
    if (!focarTituloAposTroca.current || buscando || !temDados) return;
    focarTituloAposTroca.current = false;
    refTitulo.current?.focus();
  }, [buscando, temDados, pagina, refTitulo]);

  // Página além do total vai para a última página; página, locadora e gaveta com número inválido saem do endereço. Uma
  // troca só, com replace (não entra no histórico). Sem total (primeira resposta ainda não chegou), nada muda.
  useEffect(() => {
    const invalidos = [PARAMETRO_PAGINA, PARAMETRO_LOCADORA, parametroGaveta].filter((chave) => {
      const valor = busca.get(chave);
      if (valor === null) return false;
      return chave === PARAMETRO_PAGINA ? !ehPaginaDoEndereco(valor) : !ehNumeroDoEndereco(valor);
    });
    const ultimaPagina = total === undefined ? undefined : Math.max(1, Math.ceil(total / TAMANHO_PAGINA_LISTAGEM));
    const alemDoTotal = ultimaPagina !== undefined && pagina > ultimaPagina;
    if (invalidos.length === 0 && !alemDoTotal) return;
    const mudancas: Record<string, string | undefined> = Object.fromEntries(invalidos.map((chave) => [chave, undefined]));
    if (alemDoTotal) mudancas[PARAMETRO_PAGINA] = String(ultimaPagina);
    definirBusca((anterior) => montarBuscaListagem(anterior, mudancas), { replace: true });
  }, [busca, pagina, total, parametroGaveta, definirBusca]);

  // Gaveta aberta pelo endereço e fechada sem link: o foco vai ao título, senão ele se perde no corpo da página.
  useEffect(() => {
    if (idGaveta !== null || !focarTituloAoFecharGaveta.current) return;
    focarTituloAoFecharGaveta.current = false;
    refTitulo.current?.focus();
  }, [idGaveta, refTitulo]);

  function alterarFiltro(mudancas: Readonly<Record<string, string | undefined>>) {
    // Filtro nunca leva o foco ao título: um pedido de foco pendente de uma troca de página é descartado.
    focarTituloAposTroca.current = false;
    definirBusca((anterior) => montarBuscaListagem(anterior, { ...mudancas, [PARAMETRO_PAGINA]: undefined }));
  }

  function limparFiltros() {
    // O botão "Limpar filtros" some junto com os filtros: o foco vai ao título, e não cai no corpo da página.
    refTitulo.current?.focus();
    alterarFiltro(Object.fromEntries(PARAMETROS_LIMPAR_FILTROS_COMPRAS.map((chave) => [chave, undefined])));
  }

  function mudarPagina(nova: number) {
    focarTituloAposTroca.current = true;
    definirBusca((anterior) => montarBuscaListagem(anterior, { [PARAMETRO_PAGINA]: String(limitarPaginaListagem(nova)) }));
  }

  function abrirGaveta(id: number, gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    focarTituloAoFecharGaveta.current = false;
    definirBusca((anterior) => montarBuscaListagem(anterior, { [parametroGaveta]: String(id) }));
  }

  function fecharGaveta() {
    focarTituloAoFecharGaveta.current = refGatilho.current === null;
    refGatilho.current = null;
    definirBusca((anterior) => montarBuscaListagem(anterior, { [parametroGaveta]: undefined }));
  }

  async function abrirPorNumero(id: number) {
    setErroCodigo(undefined);
    setAbrindoCodigo(true);
    try {
      await queryClient.fetchQuery(opcoesDetalhe(id));
      refGatilho.current = null;
      focarTituloAoFecharGaveta.current = true;
      definirBusca((anterior) => montarBuscaListagem(anterior, { [parametroGaveta]: String(id) }));
    } catch (erro) {
      setErroCodigo(obterMensagemErro(erro));
    } finally {
      setAbrindoCodigo(false);
    }
  }

  return {
    refGatilho,
    erroCodigo,
    setErroCodigo,
    abrindoCodigo,
    alterarFiltro,
    mudarPagina,
    limparFiltros,
    abrirGaveta,
    fecharGaveta,
    abrirPorNumero,
  };
}
