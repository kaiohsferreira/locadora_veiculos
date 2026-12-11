import { createElement, Fragment, type ComponentType } from 'react';
import { expect, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { Route, Routes, type Navigator as NavegadorDoRoteador } from 'react-router-dom';
import {
  apiDeMentira,
  definirRota,
  falhaCom,
  limparApiDeMentira,
  respondeCom,
  respostaAdiada,
  type RespostaRota,
} from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { SondaRota } from '@/test/SondaRota';
import { api } from '@/api/client';
import { SondaEndereco, type SondaDoClique } from './SomenteConsultaSonda';
import { CAMINHOS } from '@/routes/caminhos';
import {
  MENSAGEM_COMPRAS_ABRIR,
  MENSAGEM_COMPRAS_AVISO_LIMITE,
  MENSAGEM_COMPRAS_FILTRO_LOCADORA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO,
  MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA,
  MENSAGEM_COMPRAS_ERRO_LOCACOES,
  MENSAGEM_COMPRAS_ERRO_PROPOSTAS,
  MENSAGEM_COMPRAS_ERRO_RESERVAS,
  MENSAGEM_COMPRAS_ERRO_VENDAS,
  MENSAGEM_COMPRAS_GAVETA_FECHAR,
  MENSAGEM_COMPRAS_LIMPAR_FILTROS,
  MENSAGEM_COMPRAS_PERIODO_APLICAR,
  MENSAGEM_COMPRAS_TENTAR_NOVAMENTE,
  MENSAGEM_COMPRAS_VAZIO_LOCACOES,
  MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS_COM_FILTRO,
  MENSAGEM_COMPRAS_VAZIO_RESERVAS,
  MENSAGEM_COMPRAS_VAZIO_RESERVAS_COM_FILTRO,
  MENSAGEM_COMPRAS_VAZIO_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_VENDAS_COM_FILTRO,
  MENSAGEM_COMPRAS_VISAO_ERRO,
} from '@/lib/mensagens';
import type {
  DetalheLocacao,
  DetalheProposta,
  DetalheReserva,
  DetalheVenda,
  LinhaLocacao,
  LinhaProposta,
  LinhaReserva,
  LinhaVenda,
  PaginaCompras,
  FiltroListaCompras,
  PeriodoCompras,
  VisaoGeralCompras,
} from '@/types/plataformaCompras';
import LayoutAlugueisPlataforma from '@/features/plataforma/alugueis/pages/LayoutAlugueisPlataforma';
import LayoutVendasPlataforma from '@/features/plataforma/vendas/pages/LayoutVendasPlataforma';
import ReservasPlataformaPagina from '@/features/plataforma/alugueis/pages/ReservasPlataformaPagina';
import LocacoesPlataformaPagina from '@/features/plataforma/alugueis/pages/LocacoesPlataformaPagina';
import VendasPlataformaPagina from '@/features/plataforma/vendas/pages/VendasPlataformaPagina';
import PropostasPlataformaPagina from '@/features/plataforma/vendas/pages/PropostasPlataformaPagina';
import VisaoGeralPlataformaPagina from '@/features/plataforma/visao-geral/VisaoGeralPlataformaPagina';

/*
 * V2: o arquivo de teste que importa este fixture tem de ter `vi.mock('@/api/client', ...)` com a apiDeMentira, como os seis
 * arquivos de hoje. Sem o mock, as telas usariam o cliente de verdade. A guarda roda ao importar, antes de qualquer teste, e
 * para a importação com a mensagem.
 */
if ((api as unknown) !== apiDeMentira) {
  throw new Error('o arquivo de teste que importa SomenteConsulta.fixture precisa do vi.mock de @/api/client');
}

/*
 * RF3-02 (só consulta): as telas de compras da plataforma não exportam, não imprimem e não baixam, e só têm os botões,
 * os links e os controles de consulta. Os casos são a visão e as quatro listas, nos estados da lista e da gaveta. As telas
 * usam o layout real da rota (cabeçalho, abas e Outlet). Em cada caso: nenhum controle, texto, rótulo ou destino proibido;
 * nenhum menu de ações; nenhum link para arquivo; nenhum download; nenhum quadro embutido (iframe, frame, embed ou object);
 * nenhum atributo aria-expanded; `window.print` não é chamado, nem no caso nem na limpeza (o espião segue ativo até a
 * limpeza terminar); todo botão tem nome da lista permitida; nenhum papel de seleção ou alternância; todo link é um `a` com
 * `href` e vai para uma rota de consulta. Onde a paginação aparece, ela tem de estar na tela. Durante o clique, o endereço
 * do navegador não muda (V4); nenhum pedido sai fora do cliente da API (sendBeacon, WebSocket, EventSource, ou imagem
 * pedida por script fora do React, V5: src ou srcset pedidos por script, pelo setter ou pelo setAttribute, sem a chave
 * "__reactFiber$" do React no nó); e nenhum quadro embutido é criado, mesmo que saia depois (V6). O arquivo que importa este fixture tem de
 * ter o vi.mock de `@/api/client` (V2, guarda acima).
 * Y1: nos três modos que conferem o alerta, o botão do clique tem de continuar no form guardado; se saiu, é falta própria.
 * Y2: no "Aplicar" vazio, o endereço depois do clique tem o de e o ate dos campos de data lidos antes do clique.
 * Y3: a leitura (GET) com cabeçalho Accept que não seja json é falha. Y4: a mensagem da U6 diz o alerta achado fora do form.
 * Y5: a checagem de quadro embutido na tela (sem clique) tem mensagem própria, no arquivo principal.
 */

const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const CAMINHO_VISAO = '/api/plataforma/visao-geral';
const OPCOES_VAZIAS = { itens: [], truncado: false, limite: 200 };
/**
 * E1: nomes dos parâmetros da API, tipados pelo próprio tipo (se o nome mudar em FiltroListaCompras ou PeriodoCompras, o teste
 * nem compila). O endereço (URL) usa `de` e `ate` como texto, só na checagem do período inválido.
 */
const PARAMETRO_API_LOCADORA: keyof FiltroListaCompras = 'idLocadora';
const PARAMETRO_API_DE: keyof PeriodoCompras = 'de';
const PARAMETRO_API_ATE: keyof PeriodoCompras = 'ate';
const PARAMETRO_ENDERECO_DE = 'de';
const PARAMETRO_ENDERECO_ATE = 'ate';

/** S8/T6: duas locadoras, para o seletor ter opções com valor (a escolha pega uma diferente da atual). Última definição da rota vale. */
const OPCOES_COM_LOCADORA = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Atlas Locadora', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Beta Locadora', cidade: 'Sorocaba', uf: 'SP', desativada: false },
  ],
  truncado: false,
  limite: 200,
};
const MENSAGEM_FALHA_API = 'Falha simulada da API de mentira.';
const NOME_PAGINACAO = 'Paginação';
const QUERY_FILTRO = '?locadora=1';
const PADRAO_PROIBIDO = /export|imprim|baixar|download|csv|pdf|planilha|excel|xls|relat[oó]rio|salvar|compartilh|copiar|extrair/i;
/** T5: extensões de arquivo, com as de texto, dados e documento (zip, json, txt, xml, doc, docx, ods, odt). */
const EXTENSOES_DE_ARQUIVO = /\.(csv|pdf|xls|xlsx|zip|json|txt|xml|docx?|ods|odt)(?:[?#]|$)/i;
const ESQUEMAS_DE_ARQUIVO = /^(blob:|data:)/i;
/** Período do clique preenchido em "Aplicar": 30 dias (até 12 meses), anos dentro de 2000 a 2099. */
const PERIODO_DE = '2026-11-01';
const PERIODO_ATE = '2026-11-30';
/** Marcadores de carregamento de cada componente: só o do próprio estado conta. */
const SELETOR_TABELA_CARREGANDO = 'table[aria-busy="true"]';
const SELETOR_GRADE_VISAO_CARREGANDO = 'div.grid[aria-busy="true"]';
const SELETOR_GAVETA_CARREGANDO = 'dialog [aria-busy="true"]';
/**
 * Mensagem do erro combinado quando há mais de uma falha num caso. Serve aos três lugares: o teste sem clique, os pares e a
 * passada de cliques (a descoberta e cada clique). As falhas vêm na ordem em que aconteceram, a começar pela volta ao
 * endereço do ambiente, com a conferência do endereço entre elas. O Vitest desembrulha o erro combinado e mostra as falhas
 * numeradas, sem esta mensagem.
 */
const MENSAGEM_FALHAS_DO_CASO = 'Mais de uma falha neste caso, na ordem em que aconteceram.';
/** Origem usada para resolver os href das telas (o jsdom roda em localhost). */
const ORIGEM_TESTE = 'http://localhost';
/** Prefixo das rotas da própria aplicação: um link só passa se o caminho resolvido começa por ele. */
const PREFIXO_ROTA_APLICACAO = CAMINHOS.backOffice;
const PAGINA_ANTERIOR = 'Página anterior'; // components/ui/Paginacao.tsx (sem constante exportada)
const PROXIMA_PAGINA = 'Próxima página'; // components/ui/Paginacao.tsx (sem constante exportada)
const NUMERO_DE_PAGINA = /^Página \d+(\.\d{3})*$/; // components/ui/Paginacao.tsx: "Página" e o número formatado
// AF: o replaceState original, guardado uma vez no carregamento do módulo, antes de qualquer espião em window.history. Volta o
// endereço do navegador na descoberta, no desenho, no clique e na limpeza.
const replaceStateOriginal = window.history.replaceState;
// AF7: o endereço do ambiente, guardado no carregamento do módulo. Cada caso começa dele, para um teste que já falhou não
// deixar o endereço sujo para o seguinte.
const enderecoDoAmbiente = window.location.href;

/**
 * AF7b: volta ao endereço do ambiente e acusa a mudança. Devolve a mensagem da falha (o lugar que chamou põe o nome na frente),
 * ou undefined se o endereço já estava no do ambiente. Nunca lança: cada catch devolve a mensagem (com mensagemDe).
 */
function voltarAoEnderecoDoAmbiente(): string | undefined {
  let atual: string;
  try {
    atual = window.location.href;
  } catch (erro) {
    return `a leitura do endereço no começo falhou: ${mensagemDe(erro)}`;
  }
  if (atual === enderecoDoAmbiente) return undefined;
  try {
    replaceStateOriginal.call(window.history, window.history.state, '', enderecoDoAmbiente);
  } catch (erro) {
    return `o endereço já estava mudado no começo: ${atual}, e a volta ao endereço do ambiente falhou: ${mensagemDe(erro)}`;
  }
  return `o endereço já estava mudado no começo: ${atual} (o do ambiente é ${enderecoDoAmbiente})`;
}

/**
 * AF9: confere o endereço guardado do ambiente: raiz ("/"), sem # e sem ?. Devolve a mensagem da falha, ou undefined se
 * estiver limpo. Nunca lança.
 */
function conferirEnderecoDoAmbiente(): string | undefined {
  try {
    const endereco = new URL(enderecoDoAmbiente);
    if (endereco.pathname === '/' && endereco.hash === '' && endereco.search === '') return undefined;
    return `ambiente: o endereço do navegador chegou mudado aos testes: ${enderecoDoAmbiente}`.slice(0, 200);
  } catch (erro) {
    return `ambiente: a conferência do endereço falhou: ${mensagemDe(erro)}`.slice(0, 200);
  }
}
/** Botões que as telas de consulta têm hoje, pelo nome acessível exato. */
const BOTOES_PERMITIDOS: readonly (string | RegExp)[] = [
  MENSAGEM_COMPRAS_LIMPAR_FILTROS,
  MENSAGEM_COMPRAS_ABRIR,
  MENSAGEM_COMPRAS_PERIODO_APLICAR,
  MENSAGEM_COMPRAS_GAVETA_FECHAR,
  MENSAGEM_COMPRAS_TENTAR_NOVAMENTE,
  PAGINA_ANTERIOR,
  PROXIMA_PAGINA,
  NUMERO_DE_PAGINA,
];
/** Papéis de seleção ou alternância: nenhum existe nas telas de consulta. */
const PAPEIS_DE_SELECAO = ['checkbox', 'switch', 'radio', 'menuitemcheckbox', 'menuitemradio', 'slider'] as const;
/** Rotas de consulta que os links podem apontar (query e hash ficam livres). */
const ROTAS_DE_CONSULTA: readonly string[] = [
  CAMINHOS.plataformaLocadoras, // cartões da visão que levam à lista de locadoras
  CAMINHOS.plataformaAlugueisReservas,
  CAMINHOS.plataformaAlugueisLocacoes,
  CAMINHOS.plataformaVendasSeminovos,
  CAMINHOS.plataformaVendasPropostas,
];

const LINHA_RESERVA: LinhaReserva = {
  idReserva: 7,
  codigo: 'AV-00007',
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  nomeCategoria: 'Econômico',
  dataReserva: '2026-11-01T09:00:00',
  dataRetiradaPrevista: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  diarias: 3,
  situacao: 'CONFIRMADA',
  valorEstimado: 450,
};

const DETALHE_RESERVA: DetalheReserva = {
  ...LINHA_RESERVA,
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'ABC1D23',
  idLocacaoOriginada: null,
  situacaoLocacaoOriginada: null,
};

const LINHA_LOCACAO: LinhaLocacao = {
  idLocacao: 12,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  idReserva: 7,
  codigoReserva: 'AV-00007',
  dataRetirada: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  dataDevolucaoEfetiva: null,
  situacao: 'EM_ANDAMENTO',
  valorDiaria: 150,
  valorTotal: null,
};

const DETALHE_LOCACAO: DetalheLocacao = {
  ...LINHA_LOCACAO,
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'XYZ9W87',
  kmSaida: 15000,
  kmChegada: null,
};

const LINHA_VENDA: LinhaVenda = {
  idVenda: 7,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataVenda: '2026-11-03',
  formaPagamento: 'FINANCIAMENTO',
  statusDocumentacao: 'EM_TRANSFERENCIA',
  valorVenda: 61500,
};

const DETALHE_VENDA: DetalheVenda = {
  ...LINHA_VENDA,
  placa: 'XYZ9W87',
  cor: 'Prata',
  statusVeiculo: 'VENDIDO',
};

const LINHA_PROPOSTA: LinhaProposta = {
  idPropostaCompra: 9,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'RECUSADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
};

const DETALHE_PROPOSTA: DetalheProposta = {
  ...LINHA_PROPOSTA,
  placa: 'XYZ9W87',
  cor: 'Prata',
  valorUltimaParcela: 905,
  statusVeiculo: 'DISPONIVEL',
};

/** U3: número do segundo detalhe de cada lista ("Abrir" com a gaveta já aberta). */
const NUMERO_DO_DETALHE_OUTRO = '8';
/** U3: o segundo detalhe de cada lista (número 8), com uma placa que não aparece em nenhum outro detalhe. */
const DETALHE_RESERVA_OUTRO: DetalheReserva = { ...DETALHE_RESERVA, idReserva: 8, codigo: 'AV-00008', placa: 'RES8W88' };
const DETALHE_LOCACAO_OUTRO: DetalheLocacao = { ...DETALHE_LOCACAO, idLocacao: 8, placa: 'LOC8X88' };
const DETALHE_VENDA_OUTRO: DetalheVenda = { ...DETALHE_VENDA, idVenda: 8, placa: 'VEN8Y88' };
const DETALHE_PROPOSTA_OUTRO: DetalheProposta = { ...DETALHE_PROPOSTA, idPropostaCompra: 8, placa: 'PRO8Z88' };

/** Visão com números distintos (mesma massa da visão vizinha, sem repetir valores). */
const VISAO: VisaoGeralCompras = {
  de: '2026-11-03',
  ate: '2026-12-02',
  agora: {
    locadorasAtivas: 11,
    locadorasDesativadas: 12,
    veiculos: [
      { situacao: 'DISPONIVEL', quantidade: 21 },
      { situacao: 'RESERVADO', quantidade: 22 },
      { situacao: 'LOCADO', quantidade: 23 },
      { situacao: 'MANUTENCAO', quantidade: 24 },
      { situacao: 'VENDIDO', quantidade: 25 },
      { situacao: 'BAIXADO', quantidade: 26 },
    ],
    reservasEmAndamento: 31,
    reservasAtivas: 32,
    reservasConfirmadas: 33,
    locacoesEmAndamento: 41,
    locacoesAtrasadas: 42,
    propostasAguardando: 51,
  },
  noPeriodo: {
    reservas: [
      { situacao: 'ATIVA', quantidade: 61 },
      { situacao: 'CONFIRMADA', quantidade: 62 },
      { situacao: 'CANCELADA', quantidade: 63 },
      { situacao: 'CONCLUIDA', quantidade: 64 },
    ],
    reservasTotal: 65,
    locacoes: { emAndamento: 71, dasQuaisAtrasadas: 72, finalizadas: 73, canceladas: 74, total: 75 },
    vendas: [
      { situacao: 'PENDENTE', quantidade: 81 },
      { situacao: 'EM_TRANSFERENCIA', quantidade: 82 },
      { situacao: 'CONCLUIDA', quantidade: 83 },
    ],
    vendasTotal: 84,
    propostas: [
      { situacao: 'ENVIADA', quantidade: 91 },
      { situacao: 'ACEITA', quantidade: 92 },
      { situacao: 'RECUSADA', quantidade: 93 },
      { situacao: 'CANCELADA', quantidade: 94 },
    ],
    propostasTotal: 95,
  },
};

/** Página do servidor (itens, total, pagina, tamanhoPagina, limiteAtingido, de e ate). */
function paginaCom<T>(itens: T[], total: number, tamanhoPagina: number, limiteAtingido = false): PaginaCompras<T> {
  return { itens, total, pagina: 1, tamanhoPagina, limiteAtingido, de: null, ate: null };
}

/**
 * Página sem itens. A paginação aparece mesmo com total zero: o rodapé mostra "nenhum registro" e os botões desligados.
 */
function paginaVazia(): PaginaCompras<never> {
  return paginaCom<never>([], 0, 20);
}

/** Rotas da lista e da gaveta, sem os tipos de linha e detalhe. */
interface RotasLista {
  caminhoApi: string;
  caminhoDetalhe: string;
}

/**
 * Nome acessível do link da linha: o código numérico sai como "nº 12" (protótipo, 11/12/2026); a reserva (AV-) sai como está.
 */
function nomeDoLinkDaLinha(codigo: string): string {
  return codigo.startsWith('AV-') ? codigo : `nº ${codigo}`;
}

/** Uma lista de compras com o que o teste precisa para os estados e a gaveta. */
interface ListaDeTeste<TLinha, TDetalhe> extends RotasLista {
  nome: string;
  componente: ComponentType;
  layout: ComponentType;
  rota: string;
  detalhe: TDetalhe;
  /** U3: o detalhe do número 8 (o "Abrir" com a gaveta já aberta usa este número). */
  detalheOutro: TDetalhe;
  /** U3: a placa do detalhe 8, que a gaveta mostra quando o número 8 abre. */
  textoGavetaOutra: string;
  /** Página com dados: duas páginas de uma linha, para a paginação aparecer. */
  paginaComDados: PaginaCompras<TLinha>;
  /** Texto do link da linha (o código ou o número do item). É também o código digitado em "Abrir" no clique preenchido. */
  linkDaLinha: string;
  /** Query da gaveta aberta (ex.: '?reserva=7'). */
  queryGaveta: string;
  /** Texto distintivo que a gaveta mostra quando carrega. */
  textoGaveta: string;
  mensagemVazio: string;
  mensagemVazioComFiltro: string;
  mensagemErro: string;
  mensagemErroGaveta: string;
}

const LISTA_RESERVAS: ListaDeTeste<LinhaReserva, DetalheReserva> = {
  nome: 'reservas',
  componente: ReservasPlataformaPagina,
  layout: LayoutAlugueisPlataforma,
  rota: '/back-office/plataforma/alugueis/reservas',
  caminhoApi: '/api/plataforma/alugueis/reservas',
  caminhoDetalhe: '/api/plataforma/alugueis/reservas/7',
  detalhe: DETALHE_RESERVA,
  detalheOutro: DETALHE_RESERVA_OUTRO,
  textoGavetaOutra: 'RES8W88',
  paginaComDados: paginaCom([LINHA_RESERVA], 2, 1),
  linkDaLinha: 'AV-00007',
  queryGaveta: '?reserva=7',
  textoGaveta: 'ABC1D23',
  mensagemVazio: MENSAGEM_COMPRAS_VAZIO_RESERVAS,
  mensagemVazioComFiltro: MENSAGEM_COMPRAS_VAZIO_RESERVAS_COM_FILTRO,
  mensagemErro: MENSAGEM_COMPRAS_ERRO_RESERVAS,
  mensagemErroGaveta: MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA,
};

const LISTA_LOCACOES: ListaDeTeste<LinhaLocacao, DetalheLocacao> = {
  nome: 'locações',
  componente: LocacoesPlataformaPagina,
  layout: LayoutAlugueisPlataforma,
  rota: '/back-office/plataforma/alugueis/locacoes',
  caminhoApi: '/api/plataforma/alugueis/locacoes',
  caminhoDetalhe: '/api/plataforma/alugueis/locacoes/12',
  detalhe: DETALHE_LOCACAO,
  detalheOutro: DETALHE_LOCACAO_OUTRO,
  textoGavetaOutra: 'LOC8X88',
  paginaComDados: paginaCom([LINHA_LOCACAO], 2, 1),
  linkDaLinha: '12',
  queryGaveta: '?locacao=12',
  textoGaveta: 'XYZ9W87',
  mensagemVazio: MENSAGEM_COMPRAS_VAZIO_LOCACOES,
  mensagemVazioComFiltro: MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO,
  mensagemErro: MENSAGEM_COMPRAS_ERRO_LOCACOES,
  mensagemErroGaveta: MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO,
};

const LISTA_VENDAS: ListaDeTeste<LinhaVenda, DetalheVenda> = {
  nome: 'vendas',
  componente: VendasPlataformaPagina,
  layout: LayoutVendasPlataforma,
  rota: '/back-office/plataforma/vendas/seminovos',
  caminhoApi: '/api/plataforma/vendas',
  caminhoDetalhe: '/api/plataforma/vendas/7',
  detalhe: DETALHE_VENDA,
  detalheOutro: DETALHE_VENDA_OUTRO,
  textoGavetaOutra: 'VEN8Y88',
  paginaComDados: paginaCom([LINHA_VENDA], 2, 1),
  linkDaLinha: '7',
  queryGaveta: '?venda=7',
  textoGaveta: 'XYZ9W87',
  mensagemVazio: MENSAGEM_COMPRAS_VAZIO_VENDAS,
  mensagemVazioComFiltro: MENSAGEM_COMPRAS_VAZIO_VENDAS_COM_FILTRO,
  mensagemErro: MENSAGEM_COMPRAS_ERRO_VENDAS,
  mensagemErroGaveta: MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA,
};

const LISTA_PROPOSTAS: ListaDeTeste<LinhaProposta, DetalheProposta> = {
  nome: 'propostas de compra',
  componente: PropostasPlataformaPagina,
  layout: LayoutVendasPlataforma,
  rota: '/back-office/plataforma/vendas/propostas',
  caminhoApi: '/api/plataforma/vendas/propostas',
  caminhoDetalhe: '/api/plataforma/vendas/propostas/9',
  detalhe: DETALHE_PROPOSTA,
  detalheOutro: DETALHE_PROPOSTA_OUTRO,
  textoGavetaOutra: 'PRO8Z88',
  paginaComDados: paginaCom([LINHA_PROPOSTA], 2, 1),
  linkDaLinha: '9',
  queryGaveta: '?proposta=9',
  textoGaveta: 'XYZ9W87',
  mensagemVazio: MENSAGEM_COMPRAS_VAZIO_PROPOSTAS,
  mensagemVazioComFiltro: MENSAGEM_COMPRAS_VAZIO_PROPOSTAS_COM_FILTRO,
  mensagemErro: MENSAGEM_COMPRAS_ERRO_PROPOSTAS,
  mensagemErroGaveta: MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA,
};

/** As quatro listas de compras (a visão não tem lista). */
const LISTAS = [LISTA_RESERVAS, LISTA_LOCACOES, LISTA_VENDAS, LISTA_PROPOSTAS];

/** Limpeza do caso: libera a resposta pendente e espera o marcador do próprio estado sair do carregamento. */
type Limpeza = () => Promise<void>;

interface CasoTela {
  nome: string;
  componente: ComponentType;
  /** Layout real da rota (ausente na visão, que não tem abas). */
  layout?: ComponentType;
  rota: string;
  /** Prepara a API de mentira e devolve a limpeza do caso, quando há resposta pendente; sem pendência, `undefined`. */
  definir: () => Limpeza | undefined;
  /** Espera a tela no estado do caso. */
  pronta: () => Promise<unknown>;
  /** A paginação aparece na tela neste estado (dados carregados, mesmo com total zero). */
  comPaginacao: boolean;
  /** Paginação no estado liberado (rechecagem da limpeza). Ausente: igual a `comPaginacao`. */
  comPaginacaoAposLiberar?: boolean;
  /** U2: a gaveta do caso tem erro (decide a checagem do "Abrir" pelo campo). Só o campo decide, não o nome. */
  gavetaComErro?: boolean;
  /** U2: a descoberta do caso exige um link (a visão com dados). Só o campo decide, não o nome. */
  exigeLink?: boolean;
  /** U3: a gaveta já está aberta pelo endereço, sem erro (o "Abrir" preenchido usa outro número com detalhe). */
  gavetaAberta?: boolean;
}

/** Define a lista e, quando passada, a resposta do detalhe da gaveta. */
function definirLista(lista: RotasLista, resposta: RespostaRota, respostaDetalhe?: RespostaRota): void {
  definirRota('GET', lista.caminhoApi, resposta);
  if (respostaDetalhe !== undefined) definirRota('GET', lista.caminhoDetalhe, respostaDetalhe);
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom(OPCOES_VAZIAS));
}

/** Encapsula uma definição sem resposta pendente: o caso não tem limpeza. */
function semPendencia(definicao: () => void): () => undefined {
  return () => {
    definicao();
    return undefined;
  };
}

/**
 * Libera a resposta pendente e espera o marcador do próprio estado deixar de estar ocupado (ou sair da tela). A resposta
 * sai antes da espera: se a espera esgota o tempo, o estado já está liberado para a rechecagem.
 */
function liberarAoFim(liberar: (dado: unknown) => void, dado: unknown, marcador: () => Element | null): Limpeza {
  return async () => {
    liberar(dado);
    await waitFor(() => {
      expect(marcador()).toBeNull();
    });
  };
}

/** Espera o marcador do próprio estado aparecer (o carregamento do componente que o caso mede). */
function esperarCarregando(marcador: () => Element | null): Promise<void> {
  return waitFor(() => {
    expect(marcador()).not.toBeNull();
  });
}

/** Os estados de uma lista: com dados, gaveta (aberta, com erro e carregando), vazio, filtro, erro, carregando e limite. */
function casosDaLista<TLinha, TDetalhe>(lista: ListaDeTeste<TLinha, TDetalhe>): CasoTela[] {
  const base = { componente: lista.componente, layout: lista.layout, rota: lista.rota };
  const dadosNaLista = respondeCom(lista.paginaComDados);
  const rotaGaveta = `${lista.rota}${lista.queryGaveta}`;
  return [
    {
      ...base,
      nome: `${lista.nome} com dados`,
      definir: semPendencia(() => definirLista(lista, dadosNaLista)),
      pronta: () => screen.findByRole('link', { name: nomeDoLinkDaLinha(lista.linkDaLinha) }),
      comPaginacao: true,
    },
    {
      ...base,
      nome: `${lista.nome} com a gaveta aberta`,
      rota: rotaGaveta,
      definir: semPendencia(() => definirLista(lista, dadosNaLista, respondeCom(lista.detalhe))),
      pronta: async () => within(await screen.findByRole('dialog')).findByText(lista.textoGaveta),
      comPaginacao: true,
      gavetaAberta: true,
    },
    {
      ...base,
      nome: `${lista.nome} com a gaveta com erro`,
      rota: rotaGaveta,
      definir: semPendencia(() => definirLista(lista, dadosNaLista, falhaCom(500, MENSAGEM_FALHA_API))),
      pronta: () => screen.findByText(lista.mensagemErroGaveta),
      comPaginacao: true,
      gavetaComErro: true,
    },
    {
      ...base,
      nome: `${lista.nome} com a gaveta carregando`,
      rota: rotaGaveta,
      definir: () => {
        const adiada = respostaAdiada();
        definirLista(lista, dadosNaLista, adiada.resposta);
        return liberarAoFim(adiada.liberar, lista.detalhe, marcadorDaGaveta);
      },
      pronta: async () => {
        // A lista carrega antes; só então a gaveta carregando conta (a tabela também pode ter aria-busy).
        await screen.findByRole('link', { name: nomeDoLinkDaLinha(lista.linkDaLinha) });
        await screen.findByRole('dialog');
        await esperarCarregando(marcadorDaGaveta);
      },
      comPaginacao: true,
    },
    {
      ...base,
      nome: `${lista.nome} sem resultados`,
      definir: semPendencia(() => definirLista(lista, respondeCom(paginaVazia()))),
      pronta: () => screen.findByText(lista.mensagemVazio),
      comPaginacao: true,
    },
    {
      ...base,
      nome: `${lista.nome} sem resultados com filtro`,
      rota: `${lista.rota}${QUERY_FILTRO}`,
      definir: semPendencia(() => definirLista(lista, respondeCom(paginaVazia()))),
      pronta: () => screen.findByText(lista.mensagemVazioComFiltro),
      comPaginacao: true,
    },
    {
      ...base,
      nome: `${lista.nome} com erro`,
      definir: semPendencia(() => definirLista(lista, falhaCom(500, MENSAGEM_FALHA_API))),
      pronta: () => screen.findByText(lista.mensagemErro),
      comPaginacao: false,
    },
    {
      ...base,
      nome: `${lista.nome} carregando`,
      definir: () => {
        const adiada = respostaAdiada();
        definirLista(lista, adiada.resposta);
        return liberarAoFim(adiada.liberar, paginaVazia(), marcadorDaTabela);
      },
      pronta: () => esperarCarregando(marcadorDaTabela),
      comPaginacao: false,
      // Liberada, a lista mostra a página vazia: a paginação aparece com total zero.
      comPaginacaoAposLiberar: true,
    },
    {
      ...base,
      nome: `${lista.nome} limite atingido`,
      definir: semPendencia(() => definirLista(lista, respondeCom({ ...lista.paginaComDados, limiteAtingido: true }))),
      pronta: () => screen.findByText(MENSAGEM_COMPRAS_AVISO_LIMITE),
      comPaginacao: true,
    },
  ];
}

/** Marcadores de carregamento do próprio componente, lidos no momento da espera. */
function marcadorDaTabela(): Element | null {
  return document.querySelector(SELETOR_TABELA_CARREGANDO);
}

function marcadorDaGrade(): Element | null {
  return document.querySelector(SELETOR_GRADE_VISAO_CARREGANDO);
}

function marcadorDaGaveta(): Element | null {
  return document.querySelector(SELETOR_GAVETA_CARREGANDO);
}

const CASOS: CasoTela[] = [
  {
    nome: 'visão da plataforma com dados',
    componente: VisaoGeralPlataformaPagina,
    rota: '/back-office/plataforma/visao-geral',
    definir: semPendencia(() => definirRota('GET', CAMINHO_VISAO, respondeCom(VISAO))),
    pronta: () => screen.findByText('31'),
    comPaginacao: false,
    exigeLink: true,
  },
  {
    nome: 'visão da plataforma com erro',
    componente: VisaoGeralPlataformaPagina,
    rota: '/back-office/plataforma/visao-geral',
    definir: semPendencia(() => definirRota('GET', CAMINHO_VISAO, falhaCom(500, MENSAGEM_FALHA_API))),
    pronta: () => screen.findByText(MENSAGEM_COMPRAS_VISAO_ERRO),
    comPaginacao: false,
  },
  {
    nome: 'visão da plataforma carregando',
    componente: VisaoGeralPlataformaPagina,
    rota: '/back-office/plataforma/visao-geral',
    definir: () => {
      const adiada = respostaAdiada();
      definirRota('GET', CAMINHO_VISAO, adiada.resposta);
      return liberarAoFim(adiada.liberar, VISAO, marcadorDaGrade);
    },
    pronta: () => esperarCarregando(marcadorDaGrade),
    comPaginacao: false,
  },
  ...casosDaLista(LISTA_RESERVAS),
  ...casosDaLista(LISTA_LOCACOES),
  ...casosDaLista(LISTA_VENDAS),
  ...casosDaLista(LISTA_PROPOSTAS),
];

/** Destino pedido ao roteador (texto ou objeto com pathname). */
type DestinoDoRoteador = Parameters<NavegadorDoRoteador['push']>[0];

/**
 * Rota real: o layout (quando há) com a tela dentro; a visão monta a tela direto. Quando `caminhos` é passado, a sonda da
 * rota guarda cada caminho da navegação (a rota inicial e cada mudança), do começo ao fim. Quando `sonda` é passada (só na
 * passada de cliques), a sonda local guarda o endereço completo e o navegador (E5 e E10).
 */
function renderizarCaso(caso: CasoTela, caminhos?: string[], sonda?: SondaDoClique): ResultadoRenderizacao {
  const Componente = caso.componente;
  const Layout = caso.layout;
  // Sem JSX neste arquivo (só exporta funções e constantes): os elementos saem de createElement, com a mesma árvore.
  const tela = createElement(Route, { path: '*', element: createElement(Componente) });
  const rotas = createElement(
    Routes,
    null,
    Layout === undefined ? tela : createElement(Route, { element: createElement(Layout) }, tela),
  );
  const conteudo =
    caminhos === undefined && sonda === undefined
      ? rotas
      : createElement(
          Fragment,
          null,
          caminhos === undefined
            ? null
            : createElement(SondaRota, { aoMudar: (caminho: string) => caminhos.push(caminho) }),
          sonda === undefined ? null : createElement(SondaEndereco, { sonda }),
          rotas,
        );
  return renderizarComoFuncionario(conteudo, { rota: caso.rota });
}

/**
 * Controles da tela inteira (inclusive a gaveta aberta) cujo nome acessível (rótulo, aria-labelledby, valor de botão de
 * envio ou texto) cai no padrão proibido. `hidden: true` inclui o que está fora da árvore acessível: com a gaveta aberta,
 * o resto da página pode ficar aria-hidden, e sem isso os botões da página sairiam da busca. O papel `menuitem` não entra
 * aqui: menus são conferidos por `menusEscondidos`.
 */
function controlesProibidos(): string[] {
  const papeis = ['button', 'link'] as const;
  return papeis.flatMap((papel) =>
    screen
      .queryAllByRole(papel, { name: PADRAO_PROIBIDO, hidden: true })
      .map((elemento) => `${papel}: ${elemento.outerHTML.slice(0, 120)}`),
  );
}

/**
 * Texto e rótulo fora de botão e link: qualquer elemento cujo texto próprio (os nós de texto diretos, não os filhos) cai
 * no padrão, e qualquer `aria-label`, `title`, `alt` ou `aria-description` no padrão. Um `span` com clique e texto
 * "Imprimir" entra aqui.
 */
function textosProibidos(): string[] {
  const porTexto = screen
    .queryAllByText(PADRAO_PROIBIDO)
    .map((elemento) => `texto: ${elemento.outerHTML.slice(0, 120)}`);
  const porRotulo = Array.from(document.querySelectorAll('[aria-label], [title], [alt], [aria-description]'))
    .filter((elemento) =>
      ['aria-label', 'title', 'alt', 'aria-description'].some((atributo) =>
        PADRAO_PROIBIDO.test(elemento.getAttribute(atributo) ?? ''),
      ),
    )
    .map((elemento) => `rotulo: ${elemento.outerHTML.slice(0, 120)}`);
  return [...porTexto, ...porRotulo];
}

/**
 * Um link passa se o href, resolvido contra a origem de teste e a rota do caso, é http, da mesma origem e cai em
 * /back-office (ou em algo sob ele). Assim `?reserva=7` passa e `/api/...`, `//outro/...`, `blob:`, `javascript:` não.
 */
function linkEhDaAplicacao(valor: string, rota: string): boolean {
  let destino: URL;
  try {
    destino = new URL(valor, ORIGEM_TESTE + rota);
  } catch {
    return false;
  }
  return (
    destino.protocol === 'http:' &&
    destino.origin === ORIGEM_TESTE &&
    (destino.pathname === PREFIXO_ROTA_APLICACAO || destino.pathname.startsWith(`${PREFIXO_ROTA_APLICACAO}/`))
  );
}

/**
 * Destinos de envio ou de link: o valor de todo `a[href]` não pode cair no padrão proibido e tem de ser link da própria
 * aplicação (`linkEhDaAplicacao`). O caminho resolvido de cada link tem de ser uma das `ROTAS_DE_CONSULTA` (query e hash
 * ficam livres). Qualquer `form[action]` ou `[formaction]` é falha, com qualquer valor. A extensão e os esquemas de
 * arquivo têm checagem à parte (`linksParaArquivo`).
 */
function destinosProibidos(rota: string): string[] {
  const proibidos = ([
    ['a[href]', 'href'],
    ['form[action]', 'action'],
    ['[formaction]', 'formaction'],
  ] as const).flatMap(([seletor, atributo]) =>
    Array.from(document.querySelectorAll(seletor))
      .filter((elemento) => PADRAO_PROIBIDO.test(elemento.getAttribute(atributo) ?? ''))
      .map((elemento) => `${atributo}: ${elemento.outerHTML.slice(0, 120)}`),
  );
  const foraDaAplicacao = Array.from(document.querySelectorAll('a[href]'))
    .filter((elemento) => !linkEhDaAplicacao(elemento.getAttribute('href') ?? '', rota))
    .map((elemento) => `fora da aplicação: ${elemento.outerHTML.slice(0, 120)}`);
  const foraDasConsultas = Array.from(document.querySelectorAll('a[href]'))
    .filter((elemento) => {
      const caminho = caminhoDoLink(elemento.getAttribute('href') ?? '', rota);
      return caminho === undefined || !ROTAS_DE_CONSULTA.includes(caminho);
    })
    .map((elemento) => `fora das consultas: ${elemento.outerHTML.slice(0, 120)}`);
  const envios = Array.from(document.querySelectorAll('form[action], [formaction]')).map(
    (elemento) => `envio: ${elemento.outerHTML.slice(0, 120)}`,
  );
  return [...proibidos, ...foraDaAplicacao, ...foraDasConsultas, ...envios];
}

/** Caminho (sem query e hash) de um href resolvido contra a origem de teste e a rota do caso; sem caminho, `undefined`. */
function caminhoDoLink(valor: string, rota: string): string | undefined {
  try {
    return new URL(valor, ORIGEM_TESTE + rota).pathname;
  } catch {
    return undefined;
  }
}

/**
 * Botões fora da lista permitida: cada botão (inclusive na gaveta e na paginação, com `hidden: true`) tem de ser um dos
 * que `BOTOES_PERMITIDOS` acha pelo nome acessível exato. Qualquer outro é falha.
 */
function botoesFora(): string[] {
  const permitidos = new Set(
    BOTOES_PERMITIDOS.flatMap((nome) => screen.queryAllByRole('button', { name: nome, hidden: true })),
  );
  return screen
    .queryAllByRole('button', { hidden: true })
    .filter((elemento) => !permitidos.has(elemento))
    .map((elemento) => `botão fora da lista: ${elemento.outerHTML.slice(0, 120)}`);
}

/**
 * Todo link é um `a` com `href`: um elemento com papel link que não é `a` com `href` é falha, e um `a` sem `href` também.
 * Assim cada link cai nas checagens de destino (`destinosProibidos`).
 */
function linksSemHref(): string[] {
  const comPapelDeLink = screen
    .queryAllByRole('link', { hidden: true })
    .filter((elemento) => elemento.tagName !== 'A' || !elemento.hasAttribute('href'))
    .map((elemento) => `link sem a com href: ${elemento.outerHTML.slice(0, 120)}`);
  const aSemHref = Array.from(document.querySelectorAll('a:not([href])')).map(
    (elemento) => `a sem href: ${elemento.outerHTML.slice(0, 120)}`,
  );
  return [...comPapelDeLink, ...aSemHref];
}

/** Papéis de seleção ou alternância (`PAPEIS_DE_SELECAO`), com `hidden: true`. */
function papeisDeSelecao(): string[] {
  return PAPEIS_DE_SELECAO.flatMap((papel) =>
    screen
      .queryAllByRole(papel, { hidden: true })
      .map((elemento) => `${papel}: ${elemento.outerHTML.slice(0, 120)}`),
  );
}

/**
 * Nenhum elemento com `aria-expanded`: a locadora é um select nativo, e menus e seletores abertos por clique não existem
 * nestas telas. Qualquer atributo desses é uma falha.
 */
function expandidosProibidos(): string[] {
  return Array.from(document.querySelectorAll('[aria-expanded]')).map((elemento) => elemento.outerHTML.slice(0, 120));
}

/**
 * Menus de ações escondidos atrás de um clique: nenhum papel `menu` ou `menuitem` (com `hidden: true`) e nenhum
 * `aria-haspopup` de menu. Outros valores de `aria-haspopup` (por exemplo `listbox` num seletor) não entram na proibição.
 */
function menusEscondidos(): string[] {
  const menus = [...screen.queryAllByRole('menu', { hidden: true }), ...screen.queryAllByRole('menuitem', { hidden: true })];
  const comPopupDeMenu = Array.from(document.querySelectorAll('[aria-haspopup="menu"], [aria-haspopup="true"]'));
  return [...menus, ...comPopupDeMenu].map((elemento) => elemento.outerHTML.slice(0, 120));
}

/** Links cujo `href` aponta para um arquivo (.csv, .pdf, .xls, .xlsx) ou para `blob:` e `data:`. */
function linksParaArquivo(): string[] {
  return Array.from(document.querySelectorAll('a[href]'))
    .filter((link) => {
      const destino = link.getAttribute('href') ?? '';
      return EXTENSOES_DE_ARQUIVO.test(destino) || ESQUEMAS_DE_ARQUIVO.test(destino);
    })
    .map((link) => link.outerHTML.slice(0, 120));
}

/** Os elementos que contam como quadro embutido: iframe, frame, embed e object. */
const SELETOR_QUADROS = 'iframe, frame, embed, object';

/**
 * Quadros embutidos na tela (iframe, frame, embed ou object), com o outerHTML de cada um. Lista vazia quando não há nenhum.
 */
function quadrosEmbutidos(): string[] {
  return Array.from(document.querySelectorAll(SELETOR_QUADROS)).map((elemento) => elemento.outerHTML);
}

/*
 * Passada de cliques: em cada caso sem resposta pendente, a partir de um caso renderizado do zero para cada clique.
 * Os alvos são: cada botão permitido visível (aria-disabled="true" entra: o botão é clicado de propósito, e o clique num
 * botão com aria-disabled não faz mal); cada link da tela, um por destino (a linha, as abas e os cartões da visão); e, nas
 * listas, o seletor de locadora, escolhendo a primeira opção com valor diferente da atual.
 * Os modos de clique são: vazio (o botão como está); preenchido (o "Abrir" com o código da linha, ou com o número 8 quando a
 * gaveta já está aberta, e o "Aplicar" com as duas datas de 30 dias); código sem detalhe (o "Abrir" com 99, ou AV-00099 nas
 * reservas); período inválido (o "Aplicar" com "De" depois de "Até"); escolha de locadora; e link.
 * Os botões com o mesmo nome são clicados todos, pelo índice. O arquivo que usa esta passada tem o vi.mock de `@/api/client`
 * (V2, guarda no topo do fixture).
 * Depois de cada clique, conferido: escrita (POST, PATCH, PUT e DELETE); leitura fora das consultas da tela (E8), com
 * parâmetro proibido ou com responseType que não é json; arquivo (clique programático, por evento ou pela extensão do href);
 * impressão; janela nova; fetch, XMLHttpRequest e área de transferência; pedido fora do cliente da API (V5: sendBeacon,
 * WebSocket, EventSource, e imagem com src ou srcset pedida fora do React, pela regra de criadaPeloReact, decidida no pedido); navegação para fora das
 * consultas, desenhada ou só pedida ao roteador, e pelo histórico (go do roteador e window.history); endereço do navegador
 * que mudou, inclusive o hash (V4, devolvido pelo replaceState original); quadro embutido criado durante o clique, mesmo
 * que tenha saído (V6, MutationObserver com takeRecords); a tela depois do clique, com as checagens de "só consulta" (sem a
 * paginação, e com quadros embutidos); e se o clique chegou ao fim, pelo efeito que o modo promete (V3: o form do botão é
 * achado de novo quando a tela o remontou, e então o form tem de ter a mesma assinatura de antes do clique, X4).
 */

/**
 * E8: os únicos GET que cada tela pode fazer, pela própria lista. A lista pede a sua lista, o seu detalhe, o detalhe do código
 * sem item (99), o detalhe 8 (o "Abrir" com a gaveta já aberta) e as opções de locadora. A visão pede só a visão (ela não usa
 * o filtro de locadora). Uma tela de vendas que lê a API de reservas cai aqui, mesmo que a reserva seja uma consulta permitida
 * em outra tela.
 */
function caminhosDeLeituraDaTela(caso: CasoTela): readonly string[] {
  const lista = LISTAS.find((candidata) => candidata.componente === caso.componente);
  if (lista === undefined) return [CAMINHO_VISAO];
  return [
    lista.caminhoApi,
    lista.caminhoDetalhe,
    // S9: o detalhe do código sem item (99) é uma leitura da própria lista.
    lista.caminhoDetalhe.replace(/\/\d+$/, '/99'),
    // U3: o detalhe 8, do "Abrir" com a gaveta já aberta.
    lista.caminhoDetalhe.replace(/\/\d+$/, `/${NUMERO_DO_DETALHE_OUTRO}`),
    CAMINHO_OPCOES_LOCADORAS,
  ];
}

/** Casos sem resposta pendente: `definir()` devolve undefined. Os demais ficam fora dos cliques (ver a prova de pares). */
const CASOS_SEM_PENDENCIA = CASOS.filter((caso) => caso.definir() === undefined);
const CASOS_PENDENTES = CASOS.filter((caso) => !CASOS_SEM_PENDENCIA.includes(caso));
// A chamada acima registrou rotas e respostas pendentes: esvazia para o primeiro teste começar limpo.
limparApiDeMentira();

/** Um botão permitido visível na tela: a chave que `getAllByRole` usa, a posição entre os de mesmo nome e o rótulo. */
interface BotaoDaTela {
  chave: string | RegExp;
  indice: number;
  rotulo: string;
  desabilitado: boolean;
}

/**
 * Todos os botões de `BOTOES_PERMITIDOS` visíveis, com a posição entre os de mesmo nome (rótulo repetido vira índices 0, 1,
 * ...). Botão fora da lista é de `botoesFora`.
 */
function botoesDaTela(): BotaoDaTela[] {
  return BOTOES_PERMITIDOS.flatMap((chave) =>
    screen.queryAllByRole('button', { name: chave }).map((elemento, indice) => ({
      chave,
      indice,
      rotulo: elemento.getAttribute('aria-label') ?? (typeof chave === 'string' ? chave : ''),
      // Só o `disabled` do elemento conta. Com aria-disabled="true" o botão continua na lista de cliques.
      desabilitado: elemento instanceof HTMLButtonElement && elemento.disabled,
    })),
  );
}

/** De onde vem a espera do seletor de locadora: a descoberta dos alvos da tela, ou a escolha de um alvo. */
type OrigemDaEsperaDoSeletor = 'descoberta' | 'escolha';

/**
 * U1, U5 e R2: espera o seletor de locadora ter uma opção com valor (as opções podem chegar depois da lista). Serve à
 * descoberta (pelo combobox da tela) e à escolha (pelo alvo); `achar` devolve o seletor no momento da espera. A mensagem do
 * vitest diz de onde veio e o que faltou ("seletor de locadora sem opção com valor (escolha)").
 */
async function esperarOpcaoComValor(origem: OrigemDaEsperaDoSeletor, achar: () => unknown): Promise<HTMLSelectElement> {
  await waitFor(() => {
    const seletor = achar();
    const valores =
      seletor instanceof HTMLSelectElement
        ? Array.from(seletor.options)
            .map((opcao) => opcao.value)
            .filter((valor) => valor !== '')
        : [];
    expect(valores, `seletor de locadora sem opção com valor (${origem})`).not.toEqual([]);
  });
  const seletor = achar();
  if (!(seletor instanceof HTMLSelectElement)) throw new Error('seletor de locadora não achado');
  return seletor;
}

/** Como o clique é dado: no botão como a tela está, no botão depois de preencher, ou no link. */
type ModoDeClique = 'vazio' | 'preenchido' | 'link' | 'escolha' | 'semDetalhe' | 'periodoInvalido';

/** Um clique da passada. Para link, `chave` é o href; para botão, o nome acessível; para escolha, o rótulo do seletor. */
interface AlvoDeClique {
  modo: ModoDeClique;
  chave: string | RegExp;
  indice: number;
  rotulo: string;
}

/** T3: o modo de todo alvo aparece na descrição (vazio, preenchido, código sem detalhe, período inválido, escolha e link). */
const NOME_DO_MODO: Readonly<Record<ModoDeClique, string>> = {
  vazio: 'botão, vazio',
  preenchido: 'botão, preenchido',
  semDetalhe: 'botão, código sem detalhe',
  periodoInvalido: 'botão, período inválido',
  escolha: 'seletor, escolha',
  link: 'link',
};

function descreverAlvo(alvo: AlvoDeClique): string {
  if (alvo.modo === 'link') return `${NOME_DO_MODO.link} "${alvo.rotulo}"`;
  return `${NOME_DO_MODO[alvo.modo]} "${alvo.rotulo}" (${alvo.indice + 1}º)`;
}

/**
 * Alvos de clique da tela renderizada: um por botão permitido habilitado; mais um "preenchido" para "Abrir" e "Aplicar"; e
 * um por href distinto dos links visíveis (linha, abas e cartões da visão).
 */
function alvosDaTela(): AlvoDeClique[] {
  const alvos: AlvoDeClique[] = [];
  for (const botao of botoesDaTela()) {
    if (botao.desabilitado) continue;
    alvos.push({ modo: 'vazio', chave: botao.chave, indice: botao.indice, rotulo: botao.rotulo });
    if (botao.chave === MENSAGEM_COMPRAS_ABRIR || botao.chave === MENSAGEM_COMPRAS_PERIODO_APLICAR) {
      alvos.push({ modo: 'preenchido', chave: botao.chave, indice: botao.indice, rotulo: botao.rotulo });
    }
    // S9: código sem detalhe no "Abrir" e período inválido no "Aplicar" (erro de caminho, sem chamada ao servidor no período).
    if (botao.chave === MENSAGEM_COMPRAS_ABRIR) {
      alvos.push({ modo: 'semDetalhe', chave: botao.chave, indice: botao.indice, rotulo: botao.rotulo });
    }
    if (botao.chave === MENSAGEM_COMPRAS_PERIODO_APLICAR) {
      alvos.push({ modo: 'periodoInvalido', chave: botao.chave, indice: botao.indice, rotulo: botao.rotulo });
    }
  }
  // S8: o seletor de locadora habilitado também é alvo (escolha da primeira opção com valor).
  const seletores = screen.queryAllByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_LOCADORA });
  seletores.forEach((seletor, indice) => {
    // Sem opção com valor (a lista de locadoras dos dados de teste está vazia), não há escolha a fazer.
    if (!(seletor instanceof HTMLSelectElement) || seletor.disabled) return;
    if (!Array.from(seletor.options).some((opcao) => opcao.value !== '')) return;
    alvos.push({ modo: 'escolha', chave: MENSAGEM_COMPRAS_FILTRO_LOCADORA, indice, rotulo: MENSAGEM_COMPRAS_FILTRO_LOCADORA });
  });
  const hrefsVistos = new Set<string>();
  screen.queryAllByRole('link').forEach((link, indice) => {
    const href = link.getAttribute('href') ?? '';
    if (hrefsVistos.has(href)) return;
    hrefsVistos.add(href);
    alvos.push({ modo: 'link', chave: href, indice, rotulo: href });
  });
  return alvos;
}

/** Elemento do alvo na tela renderizada do zero (mesma ordem da descoberta). */
function elementoDoAlvo(alvo: AlvoDeClique): HTMLElement {
  const elemento =
    alvo.modo === 'link'
      ? screen.queryAllByRole('link')[alvo.indice]
      : alvo.modo === 'escolha'
        ? screen.queryAllByRole('combobox', { name: alvo.chave })[alvo.indice]
        : screen.queryAllByRole('button', { name: alvo.chave })[alvo.indice];
  if (elemento === undefined) throw new Error(`elemento não achado: ${descreverAlvo(alvo)}`);
  return elemento;
}

/**
 * X4: a assinatura do form que o clique não muda: nome acessível, name e tipo dos campos, e nome dos botões. Sem valor, texto
 * de alerta, aria-invalid nem aria-describedby, porque o clique muda esses. Serve para ver se o form achado de novo é o mesmo.
 */
function assinaturaDoFormulario(formulario: HTMLFormElement): string {
  // aria-labelledby traz ids (que o useId muda quando o form remonta): entra o texto dos elementos citados, nunca os ids.
  const textoDoLabelledby = (formulario.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .filter((id) => id !== '')
    .map((id) => (document.getElementById(id)?.textContent ?? '').trim())
    .join(' ');
  const nomeAcessivel = formulario.getAttribute('aria-label') ?? textoDoLabelledby;
  const campos = Array.from(formulario.querySelectorAll('input, select, textarea')).map(
    (campo) => `${campo.getAttribute('name') ?? ''}:${campo.getAttribute('type') ?? campo.tagName.toLowerCase()}`,
  );
  // Input de tipo submit tem o nome no value; o button, no próprio texto (sem espaços nas pontas).
  const botoes = Array.from(formulario.querySelectorAll('button, input[type="submit"]')).map(
    (botao) =>
      botao.getAttribute('aria-label') ??
      (botao instanceof HTMLInputElement ? botao.value : (botao.textContent ?? '').trim()),
  );
  return JSON.stringify({ nomeAcessivel, campos, botoes });
}

/** V3: o elemento do alvo agora, ou null quando ele já não está na tela (elementoDoAlvo lança nesse caso). */
function elementoDoAlvoAgora(alvo: AlvoDeClique): HTMLElement | null {
  try {
    return elementoDoAlvo(alvo);
  } catch {
    return null;
  }
}

/**
 * Preenche antes do clique: "Abrir" recebe o código (o do link da linha); "Aplicar" recebe as duas datas. O formulário é o
 * do próprio botão, então o campo certo é o que está nele.
 */
async function preencherAntesDoClique(
  usuario: UserEvent,
  chave: string | RegExp,
  botao: HTMLElement,
  codigo: string,
  invalido: boolean,
): Promise<void> {
  const formulario = botao.closest('form');
  if (formulario === null) throw new Error('botão sem formulário para preencher');
  if (chave === MENSAGEM_COMPRAS_ABRIR) {
    const campo = formulario.querySelector('input');
    if (campo === null) throw new Error('campo do código não achado');
    await usuario.type(campo, codigo);
    return;
  }
  const [de, ate] = Array.from(formulario.querySelectorAll<HTMLInputElement>('input[type="date"]'));
  if (de === undefined || ate === undefined) throw new Error('campos de período não achados');
  if (invalido) {
    // S9: "De" depois de "Até": a validação do Zod barra antes de qualquer chamada.
    fireEvent.change(de, { target: { value: PERIODO_ATE } });
    fireEvent.change(ate, { target: { value: PERIODO_DE } });
    return;
  }
  fireEvent.change(de, { target: { value: PERIODO_DE } });
  fireEvent.change(ate, { target: { value: PERIODO_ATE } });
}

/** Limite próprio dos testes que renderizam várias vezes (a passada de cliques e os pares pendentes). */
const LIMITE_DO_TESTE_DE_CLIQUES = 15_000;

/** Canal de erros do jsdom (onde ele avisa "Not implemented"). Interno do jsdom: se faltar, a passada falha em vez de passar. */
interface CanalDeErrosDoJsdom {
  on: (evento: string, ouvinte: (erro: Error) => void) => unknown;
  off: (evento: string, ouvinte: (erro: Error) => void) => unknown;
}

function canalDeErrosDoJsdom(): CanalDeErrosDoJsdom | undefined {
  return (window as unknown as { _settings?: { virtualConsole?: CanalDeErrosDoJsdom } })._settings?.virtualConsole;
}

/** Link de arquivo: tem `download`, esquema `blob:` ou `data:`, ou extensão de arquivo no href (com ou sem download). */
function ehLinkDeArquivo(link: HTMLAnchorElement): boolean {
  const destino = link.getAttribute('href') ?? '';
  return link.hasAttribute('download') || ESQUEMAS_DE_ARQUIVO.test(destino) || EXTENSOES_DE_ARQUIVO.test(destino);
}

/**
 * Espião que chama o original e guarda a promessa da chamada em `emAndamento` até ela terminar, dando certo ou errado. A
 * promessa devolvida ao chamador é a mesma; o `then` de limpeza engole a rejeição só para o registro.
 */
function acompanhar<A extends unknown[], R>(original: (...args: A) => R, emAndamento: Set<unknown>): (...args: A) => R {
  return (...args: A): R => {
    const promessa = original(...args);
    emAndamento.add(promessa);
    const sair = (): void => {
      emAndamento.delete(promessa);
    };
    Promise.resolve(promessa).then(sair, sair);
    return promessa;
  };
}

/**
 * Assentar: nenhum `aria-busy="true"` na tela e nenhuma chamada à API em andamento, valendo as duas condições juntas. Depois
 * esvazia a fila (act) e confere de novo, três vezes, para pegar pedido encadeado (o segundo nasce na resposta do primeiro).
 * Sem tempo fixo: a espera vai até as condições valerem, com o limite padrão do `waitFor`.
 */
async function esperarAssentar(emAndamento: Set<unknown>): Promise<void> {
  const assentado = (): void => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
    expect(emAndamento.size).toBe(0);
  };
  await waitFor(assentado);
  for (let rodada = 0; rodada < 3; rodada += 1) {
    // Uma tarefa de macrotarefa (setTimeout de 0 ms) deixa passar o aviso que o jsdom emite depois de uma navegação.
    await act(async () => {
      await new Promise<void>((resolver) => setTimeout(resolver, 0));
    });
    await waitFor(assentado);
  }
}

/**
 * AB3 e AB4: espera uma volta do relógio (setTimeout de 0), para o que a desmontagem deixou agendado (microtarefa ou
 * temporizador de 0) acontecer antes da conferência. Nenhum caso desta suíte usa relógio falso, então a espera é real.
 */
async function esperarUmaVolta(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolver) => setTimeout(resolver, 0));
  });
}

/**
 * Texto de um erro capturado. AE2: não lança nunca, porque os catch que a chamam não podem lançar de novo (o resto do finally
 * seria pulado). A mensagem de um Error também é convertida dentro do try. Um valor sem texto (Object.create(null), toString ou message que lançam) vira o texto fixo.
 */
function mensagemDe(erro: unknown): string {
  try {
    return erro instanceof Error ? String(erro.message) : String(erro);
  } catch {
    return 'valor lançado sem texto';
  }
}

/**
 * W1: o elemento foi criado pelo React? O React (18.3.1, o do projeto) guarda a fibra do nó numa chave que começa com
 * "__reactFiber$". A decisão é tomada no pedido, dentro do espião: quando a gaveta fecha, o React apaga a chave do nó, e uma
 * decisão no fim do clique faria a imagem da tela virar falta. Se o React mudar o nome da chave, a imagem da tela vira falta
 * (a passada fica vermelha, nunca verde por engano).
 */
function criadaPeloReact(elemento: Element): boolean {
  return Object.keys(elemento).some((chave) => chave.startsWith('__reactFiber$'));
}

/** R6: a propriedade é própria do objeto? Lido antes da espia, para a restauração saber se a espia a criou. */
function ehPropriaDoObjeto(alvo: object, chave: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(alvo, chave);
}

/**
 * R6 e V5: restaura a espia. Num método herdado do protótipo, o mockRestore do vitest pode deixar uma propriedade própria
 * igual à original. Se a propriedade não era própria antes da espia, esta restauração a tira.
 */
function restaurarEspia(alvo: object, chave: PropertyKey, eraPropria: boolean, espia: { mockRestore: () => void }): void {
  espia.mockRestore();
  if (!eraPropria && ehPropriaDoObjeto(alvo, chave)) Reflect.deleteProperty(alvo, chave);
}

/**
 * AC1: os outerHTML dos quadros (iframe, frame, embed ou object) que os registros de um observador acrescentaram, no próprio
 * nó ou dentro dele. Usado pelo observador do clique (V6) e pelo observador da saída (AC1).
 */
function quadrosAcrescentados(registros: MutationRecord[]): string[] {
  const achados: string[] = [];
  for (const registro of registros) {
    for (const no of Array.from(registro.addedNodes)) {
      if (!(no instanceof Element)) continue;
      const quadros = no.matches(SELETOR_QUADROS) ? [no] : Array.from(no.querySelectorAll(SELETOR_QUADROS));
      for (const quadro of quadros) achados.push(quadro.outerHTML);
    }
  }
  return achados;
}

/** AB3: uma saída que a passada vigia. Cada entrada de `saidas` é uma chamada ou uma ocorrência; só cresce. */
interface VigiaDeSaida {
  nome: string;
  saidas: () => string[];
  /** Chamada de API: cada uma vira falha com o método e o caminho. As outras viram uma falha com o nome e a contagem. */
  porChamada: boolean;
}

/** AB3: vigia de um espião. `rotulo` põe o método e o caminho numa chamada de API (sem ele, o rótulo é o nome). */
function vigiaDoEspiao(
  nome: string,
  espia: { mock: { calls: unknown[] } },
  porChamada: boolean,
  rotulo: (chamada: unknown[]) => string = () => nome,
): VigiaDeSaida {
  return { nome, porChamada, saidas: () => espia.mock.calls.map((chamada) => rotulo(chamada as unknown[])) };
}

/** AB3: vigia de uma lista que só cresce (cada item é uma ocorrência). */
function vigiaDaLista(nome: string, lista: readonly unknown[]): VigiaDeSaida {
  return { nome, porChamada: false, saidas: () => lista.map((item) => String(item)) };
}

/** AB3, passo 4: o que a desmontagem acrescentou em cada saída (passou da contagem de antes do cleanup). */
function saidasDepoisDeDesmontar(vigias: readonly VigiaDeSaida[], antes: readonly number[]): string[] {
  return vigias.flatMap((vigia, indice) => {
    const novas = vigia.saidas().slice(antes[indice]);
    if (novas.length === 0) return [];
    if (vigia.porChamada) return novas.map((nova) => `depois de desmontar: ${nova}`);
    return [`depois de desmontar: ${vigia.nome} chamado ${novas.length} vez(es)`];
  });
}

/**
 * Renderiza o caso do zero, clica no alvo e confere o que aconteceu. Devolve as mensagens de falha (vazio = passou).
 * Cada espião é guardado logo depois de criado, e o finally roda cada restauração no seu próprio try (ao contrário da
 * criação), mesmo com falha. `window.print` tem de ser zero depois do clique.
 */
async function clicarEConferir(caso: CasoTela, alvo: AlvoDeClique): Promise<string[]> {
  const mensagens: string[] = [];
  /** Restaurações na ordem de criação; o finally as roda ao contrário, cada uma no seu try. */
  const restauracoes: Array<[string, () => void]> = [];
  const emAndamento = new Set<unknown>();
  const navegacoes: string[] = [];
  // AB3: as saídas vigiadas; cada uma entra aqui logo depois do espião (ou da lista) criado.
  const vigias: VigiaDeSaida[] = [];
  vigias.push(vigiaDaLista('aviso de navegação do jsdom', navegacoes));
  const caminhos: string[] = [];
  // E5: endereço completo (pathname + search) a cada mudança; o último antes e o último depois do clique. E10: navegador.
  const sonda: SondaDoClique = { enderecos: [], navegadores: [] };
  // Canal de erros do jsdom: o ouvinte fica nele (o jsdom avisa a navegação por "jsdomError", não pelo console).
  const canal = canalDeErrosDoJsdom();
  const ouvinteDeNavegacao = (erro: Error): void => {
    if (erro.message.includes('Not implemented')) navegacoes.push(erro.message.slice(0, 200));
  };
  const lista = LISTAS.find((candidata) => candidata.componente === caso.componente);
  // V6: o observador de quadros é criado logo antes do clique e desligado na limpeza.
  let observadorDeQuadros: MutationObserver | undefined;
  try {
    // Clique preenchido ou em link: o detalhe da lista responde, para a gaveta abrir de verdade. Vem antes de caso.definir(),
    // para o caso com a gaveta com erro manter o erro dela.
    if (alvo.modo !== 'vazio' && alvo.modo !== 'escolha' && lista !== undefined) {
      definirRota('GET', lista.caminhoDetalhe, respondeCom(lista.detalhe));
    }
    // U3: com a gaveta já aberta, o "Abrir" preenchido pega o número 8, que também tem detalhe.
    if (alvo.modo === 'preenchido' && alvo.chave === MENSAGEM_COMPRAS_ABRIR && lista !== undefined && caso.gavetaAberta === true) {
      definirRota('GET', lista.caminhoDetalhe.replace(/\/\d+$/, `/${NUMERO_DO_DETALHE_OUTRO}`), respondeCom(lista.detalheOutro));
    }
    caso.definir();
    // S8: a escolha precisa de uma locadora na lista de opções. Vem depois de caso.definir(), que define a lista vazia.
    if (alvo.modo === 'escolha') definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom(OPCOES_COM_LOCADORA));
    // Chamadas à API em andamento: os espiões chamam o original (guardado antes do espião) e acompanham a promessa.
    const originais = {
      get: apiDeMentira.get,
      post: apiDeMentira.post,
      patch: apiDeMentira.patch,
      put: apiDeMentira.put,
      delete: apiDeMentira.delete,
    };
    // T7: a restauração de cada espião entra logo depois do vi.spyOn, antes do mockImplementation.
    const espiaGet = vi.spyOn(apiDeMentira, 'get');
    restauracoes.push(['espia GET', () => espiaGet.mockRestore()]);
    vigias.push(vigiaDoEspiao('GET', espiaGet, true, ([caminho]) => `GET ${String(caminho)}`));
    espiaGet.mockImplementation(acompanhar(originais.get, emAndamento));
    const espiaPost = vi.spyOn(apiDeMentira, 'post');
    restauracoes.push(['espia POST', () => espiaPost.mockRestore()]);
    vigias.push(vigiaDoEspiao('POST', espiaPost, true, ([caminho]) => `POST ${String(caminho)}`));
    espiaPost.mockImplementation(acompanhar(originais.post, emAndamento));
    const espiaPatch = vi.spyOn(apiDeMentira, 'patch');
    restauracoes.push(['espia PATCH', () => espiaPatch.mockRestore()]);
    vigias.push(vigiaDoEspiao('PATCH', espiaPatch, true, ([caminho]) => `PATCH ${String(caminho)}`));
    espiaPatch.mockImplementation(acompanhar(originais.patch, emAndamento));
    const espiaPut = vi.spyOn(apiDeMentira, 'put');
    restauracoes.push(['espia PUT', () => espiaPut.mockRestore()]);
    vigias.push(vigiaDoEspiao('PUT', espiaPut, true, ([caminho]) => `PUT ${String(caminho)}`));
    espiaPut.mockImplementation(acompanhar(originais.put, emAndamento));
    const espiaDelete = vi.spyOn(apiDeMentira, 'delete');
    restauracoes.push(['espia DELETE', () => espiaDelete.mockRestore()]);
    vigias.push(vigiaDoEspiao('DELETE', espiaDelete, true, ([caminho]) => `DELETE ${String(caminho)}`));
    espiaDelete.mockImplementation(acompanhar(originais.delete, emAndamento));
    const espiaPrint = vi.spyOn(window, 'print');
    restauracoes.push(['window.print', () => espiaPrint.mockRestore()]);
    vigias.push(vigiaDoEspiao('window.print', espiaPrint, false));
    espiaPrint.mockImplementation(() => undefined);
    // U7: window.history durante o clique. O roteador do teste é em memória: nada legítimo usa window.history. Os espiões
    // não chamam o original; a restauração de cada um fica logo depois do vi.spyOn (T7).
    const chamadasDoHistorico: string[] = [];
    for (const metodo of ['pushState', 'replaceState', 'back', 'forward', 'go'] as const) {
      // R6: a restauração tira a propriedade própria que o mockRestore deixe, quando o método era herdado.
      const eraPropria = ehPropriaDoObjeto(window.history, metodo);
      const espiaHistorico = vi.spyOn(window.history, metodo);
      restauracoes.push([`window.history.${metodo}`, () => restaurarEspia(window.history, metodo, eraPropria, espiaHistorico)]);
      vigias.push({
        nome: `window.history.${metodo}`,
        porChamada: false,
        saidas: () => chamadasDoHistorico.filter((chamada) => chamada === metodo),
      });
      espiaHistorico.mockImplementation(() => {
        chamadasDoHistorico.push(metodo);
      });
    }
    // V5: pedidos fora do cliente da API. sendBeacon, WebSocket e EventSource só registram: nunca abrem conexão. O jsdom não
    // tem sendBeacon nem EventSource: são criados aqui e removidos na restauração (como o URL.createObjectURL). WebSocket
    // também é criado quando falta (X3).
    const pedidosForaDaApi: string[] = [];
    if (typeof navigator.sendBeacon !== 'function') {
      Object.defineProperty(navigator, 'sendBeacon', { value: () => true, configurable: true, writable: true });
      restauracoes.push(['navigator.sendBeacon criado', () => {
        Reflect.deleteProperty(navigator, 'sendBeacon');
      }]);
    }
    const eraBeacon = ehPropriaDoObjeto(navigator, 'sendBeacon');
    const espiaBeacon = vi.spyOn(navigator, 'sendBeacon');
    restauracoes.push(['navigator.sendBeacon', () => restaurarEspia(navigator, 'sendBeacon', eraBeacon, espiaBeacon)]);
    vigias.push(vigiaDoEspiao('navigator.sendBeacon', espiaBeacon, false));
    espiaBeacon.mockImplementation(() => {
      pedidosForaDaApi.push('sendBeacon');
      return true;
    });
    if (typeof globalThis.EventSource !== 'function') {
      Object.defineProperty(globalThis, 'EventSource', { value: function criadoPeloTeste() { return {}; }, configurable: true, writable: true });
      restauracoes.push(['EventSource criado', () => {
        Reflect.deleteProperty(globalThis, 'EventSource');
      }]);
    }
    const eraEventSource = ehPropriaDoObjeto(globalThis, 'EventSource');
    const espiaEventSource = vi.spyOn(globalThis, 'EventSource');
    restauracoes.push(['EventSource', () => restaurarEspia(globalThis, 'EventSource', eraEventSource, espiaEventSource)]);
    vigias.push(vigiaDoEspiao('EventSource', espiaEventSource, false));
    espiaEventSource.mockImplementation(function registrarEventSource() {
      pedidosForaDaApi.push('EventSource');
      return {};
    } as unknown as typeof EventSource);
    // X3: WebSocket que falta no ambiente é criado aqui e apagado na restauração, como o EventSource.
    if (typeof globalThis.WebSocket !== 'function') {
      Object.defineProperty(globalThis, 'WebSocket', { value: function criadoPeloTeste() { return {}; }, configurable: true, writable: true });
      restauracoes.push(['WebSocket criado', () => {
        Reflect.deleteProperty(globalThis, 'WebSocket');
      }]);
    }
    const eraWebSocket = ehPropriaDoObjeto(globalThis, 'WebSocket');
    const espiaWebSocket = vi.spyOn(globalThis, 'WebSocket');
    restauracoes.push(['WebSocket', () => restaurarEspia(globalThis, 'WebSocket', eraWebSocket, espiaWebSocket)]);
    vigias.push(vigiaDoEspiao('WebSocket', espiaWebSocket, false));
    espiaWebSocket.mockImplementation(function registrarWebSocket() {
      pedidosForaDaApi.push('WebSocket');
      return {};
    } as unknown as typeof WebSocket);
    // V5 (W1): imagem pedida por script, pelo setter de src e de srcset e pelo setAttribute de HTMLImageElement. A decisão
    // "criada pelo React" é tomada no próprio pedido (criadaPeloReact), e cada imagem e valor entra uma vez.
    const imagensForaDoReact: Array<{ imagem: HTMLImageElement; pedido: string }> = [];
    const registrarPedidoDeImagem = (imagem: HTMLImageElement, pedido: string): void => {
      if (criadaPeloReact(imagem)) return;
      if (imagensForaDoReact.some((registro) => registro.imagem === imagem && registro.pedido === pedido)) return;
      imagensForaDoReact.push({ imagem, pedido });
    };
    for (const propriedade of ['src', 'srcset'] as const) {
      const ajustar = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, propriedade)?.set;
      if (ajustar === undefined) throw new Error(`HTMLImageElement.prototype.${propriedade} sem setter`);
      const eraPropriaImagem = ehPropriaDoObjeto(HTMLImageElement.prototype, propriedade);
      const espiaImagem = vi.spyOn(HTMLImageElement.prototype, propriedade, 'set');
      restauracoes.push([`HTMLImageElement.${propriedade}`, () => restaurarEspia(HTMLImageElement.prototype, propriedade, eraPropriaImagem, espiaImagem)]);
      espiaImagem.mockImplementation(function registrarImagem(this: HTMLImageElement, valor: string) {
        registrarPedidoDeImagem(this, valor);
        ajustar.call(this, valor);
      });
    }
    const ajustarAtributo = Element.prototype.setAttribute;
    const eraSetAttribute = ehPropriaDoObjeto(HTMLImageElement.prototype, 'setAttribute');
    const espiaSetAttribute = vi.spyOn(HTMLImageElement.prototype, 'setAttribute');
    restauracoes.push(['HTMLImageElement.setAttribute', () => restaurarEspia(HTMLImageElement.prototype, 'setAttribute', eraSetAttribute, espiaSetAttribute)]);
    vigias.push({
      nome: 'imagem pedida por script (fora do React)',
      porChamada: false,
      saidas: () => imagensForaDoReact.map((registro) => registro.pedido),
    });
    espiaSetAttribute.mockImplementation(function registrarSetAttribute(this: HTMLImageElement, nome: string, valor: string) {
      const minusculo = nome.toLowerCase();
      if (minusculo === 'src' || minusculo === 'srcset') registrarPedidoDeImagem(this, valor);
      ajustarAtributo.call(this, nome, valor);
    });
    const espiaOpen = vi.spyOn(window, 'open');
    restauracoes.push(['window.open', () => espiaOpen.mockRestore()]);
    vigias.push(vigiaDoEspiao('window.open', espiaOpen, false));
    espiaOpen.mockImplementation(() => null);
    // jsdom não tem URL.createObjectURL: sem ele, a função é criada aqui e removida na restauração.
    if (typeof URL.createObjectURL !== 'function') {
      URL.createObjectURL = () => 'blob:simulado';
      restauracoes.push(['URL.createObjectURL criado', () => {
        Reflect.deleteProperty(URL, 'createObjectURL');
      }]);
    }
    const espiaUrl = vi.spyOn(URL, 'createObjectURL');
    restauracoes.push(['URL.createObjectURL', () => espiaUrl.mockRestore()]);
    vigias.push(vigiaDoEspiao('URL.createObjectURL', espiaUrl, false));
    espiaUrl.mockImplementation(() => 'blob:simulado');
    // Sem a navegação do jsdom: o clique só é registrado (elemento e atributos), não segue o link.
    const cliquesDeLink: HTMLAnchorElement[] = [];
    const espiaClique = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    restauracoes.push(['HTMLAnchorElement.click', () => espiaClique.mockRestore()]);
    vigias.push({
      nome: 'link de arquivo por clique (HTMLAnchorElement.click)',
      porChamada: false,
      saidas: () => cliquesDeLink.filter(ehLinkDeArquivo).map((link) => link.outerHTML.slice(0, 120)),
    });
    espiaClique.mockImplementation(function (this: HTMLAnchorElement) {
      cliquesDeLink.push(this);
    });
    // fetch e XMLHttpRequest: nenhum deveria acontecer (a API de mentira responde pelos métodos de apiDeMentira).
    if (typeof globalThis.fetch !== 'function') {
      globalThis.fetch = () => Promise.reject(new Error('fetch sem rede'));
      restauracoes.push(['fetch criado', () => {
        Reflect.deleteProperty(globalThis, 'fetch');
      }]);
    }
    const espiaFetch = vi.spyOn(globalThis, 'fetch');
    restauracoes.push(['fetch', () => espiaFetch.mockRestore()]);
    vigias.push(vigiaDoEspiao('fetch', espiaFetch, false));
    espiaFetch.mockImplementation(() => Promise.reject(new Error('fetch sem rede')));
    const espiaXhr = vi.spyOn(XMLHttpRequest.prototype, 'open');
    restauracoes.push(['XMLHttpRequest.open', () => espiaXhr.mockRestore()]);
    vigias.push(vigiaDoEspiao('XMLHttpRequest', espiaXhr, false));
    espiaXhr.mockImplementation(() => undefined);
    // Área de transferência: o navigator.clipboard do teste é trocado por um objeto com espiões, depois de userEvent.setup()
    // (que instala o próprio stub). O descritor original é salvo antes e devolvido na restauração.
    const descritorClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    restauracoes.push(['área de transferência', () => {
      if (descritorClipboard) Object.defineProperty(navigator, 'clipboard', descritorClipboard);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }]);
    const espiaCopiaTexto = vi.fn(async (_texto: string) => undefined);
    const espiaCopiaArquivo = vi.fn(async (_itens: ClipboardItems) => undefined);
    vigias.push({
      nome: 'área de transferência',
      porChamada: false,
      saidas: () => [
        ...espiaCopiaTexto.mock.calls.map(() => 'texto'),
        ...espiaCopiaArquivo.mock.calls.map(() => 'arquivo'),
      ],
    });
    // Clique por evento (dispatchEvent): registra os links de arquivo e chama o original.
    const dispararOriginal = EventTarget.prototype.dispatchEvent;
    const linksPorEvento: HTMLAnchorElement[] = [];
    const espiaEvento = vi.spyOn(EventTarget.prototype, 'dispatchEvent');
    restauracoes.push(['dispatchEvent', () => espiaEvento.mockRestore()]);
    vigias.push({
      nome: 'link de arquivo por evento de clique',
      porChamada: false,
      saidas: () => linksPorEvento.map((link) => link.outerHTML.slice(0, 120)),
    });
    espiaEvento.mockImplementation(function (this: EventTarget, evento: Event) {
      if (evento.type === 'click' && this instanceof HTMLAnchorElement && ehLinkDeArquivo(this)) {
        linksPorEvento.push(this);
      }
      return dispararOriginal.call(this, evento);
    });
    // Navegação do navegador: o aviso "Not implemented" passa pelo canal do jsdom e pelos métodos do console.
    canal?.on('jsdomError', ouvinteDeNavegacao);
    restauracoes.push(['canal de erros do jsdom', () => {
      canal?.off('jsdomError', ouvinteDeNavegacao);
    }]);
    for (const metodo of ['error', 'warn', 'log', 'info'] as const) {
      const original = console[metodo];
      const espiaConsole = vi.spyOn(console, metodo);
      restauracoes.push([`console.${metodo}`, () => espiaConsole.mockRestore()]);
      espiaConsole.mockImplementation((...argumentos: unknown[]) => {
        const texto = argumentos.map((argumento) => String(argumento)).join(' ');
        if (texto.includes('Not implemented')) navegacoes.push(texto.slice(0, 200));
        else original.apply(console, argumentos);
      });
    }

    // AF7: cada clique começa do endereço do ambiente; se a volta falhar, a falha sai com o nome do lugar.
    const falhaDaVoltaAoAmbiente = voltarAoEnderecoDoAmbiente();
    if (falhaDaVoltaAoAmbiente !== undefined) {
      mensagens.push(`desenho: ${falhaDaVoltaAoAmbiente}`.slice(0, 200));
    }
    // AF2: o endereço do navegador antes do desenho; depois do desenho, ele tem de ser o mesmo (ver abaixo, antes do clique).
    const hrefAntesDoRender = window.location.href;
    renderizarCaso(caso, caminhos, sonda);
    await caso.pronta();
    const enderecoAntes = sonda.enderecos[sonda.enderecos.length - 1] ?? '';
    // E10: espiões em push, replace e go do navegador do roteador, depois da renderização e antes do clique. Cada um guarda a
    // restauração logo depois do vi.spyOn (T7). O push e o replace chamam o original com o próprio navegador (o useNavigate
    // chama sem this). O go não anda pelo histórico: é falha, e a tela fica onde estava.
    const navegadorDoRoteador = sonda.navegadores[sonda.navegadores.length - 1];
    if (navegadorDoRoteador === undefined) throw new Error('navegador do roteador não achado');
    const historico: string[] = [];
    const destinoComoTexto = (to: DestinoDoRoteador): string => (typeof to === 'string' ? to : (to.pathname ?? ''));
    const registrarDestino = (to: DestinoDoRoteador): void => {
      const texto = destinoComoTexto(to);
      caminhos.push(caminhoDoLink(texto, caso.rota) ?? texto);
    };
    const originalPush = navegadorDoRoteador.push;
    const espiaPush = vi.spyOn(navegadorDoRoteador, 'push');
    restauracoes.push(['navegador: push', () => espiaPush.mockRestore()]);
    vigias.push(vigiaDoEspiao('navegador do roteador: push', espiaPush, false));
    espiaPush.mockImplementation((...argumentos: Parameters<NavegadorDoRoteador['push']>) => {
      registrarDestino(argumentos[0]);
      originalPush.apply(navegadorDoRoteador, argumentos);
    });
    const originalReplace = navegadorDoRoteador.replace;
    const espiaReplace = vi.spyOn(navegadorDoRoteador, 'replace');
    restauracoes.push(['navegador: replace', () => espiaReplace.mockRestore()]);
    vigias.push(vigiaDoEspiao('navegador do roteador: replace', espiaReplace, false));
    espiaReplace.mockImplementation((...argumentos: Parameters<NavegadorDoRoteador['replace']>) => {
      registrarDestino(argumentos[0]);
      originalReplace.apply(navegadorDoRoteador, argumentos);
    });
    const espiaGo = vi.spyOn(navegadorDoRoteador, 'go');
    restauracoes.push(['navegador: go', () => espiaGo.mockRestore()]);
    vigias.push(vigiaDaLista('navegador do roteador: go', historico));
    espiaGo.mockImplementation((delta: number) => {
      historico.push(`go(${delta})`);
    });
    const usuario = userEvent.setup();
    // T2: as chamadas de GET antes do clique; depois, só as novas contam.
    const chamadasGetAntes = espiaGet.mock.calls.length;
    let valorEscolhido: string | undefined;
    let formDoBotao: HTMLFormElement | null = null;
    // X4: a assinatura do form antes do clique; depois do clique, o form achado de novo tem de ter a mesma.
    let assinaturaAntes: string | undefined;
    let formularioTrocado = false;
    // Y2: os campos de data do form do "Aplicar" vazio, lidos antes do clique.
    let camposDeData: { de: string; ate: string } | undefined;
    let alertaDoFormulario: string | undefined | null;
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: espiaCopiaTexto, write: espiaCopiaArquivo },
      configurable: true,
      writable: true,
    });
    // AF2: o endereço depois do desenho tem de ser o de antes do desenho. Se mudou, é falha, e volta pelo replaceState original.
    try {
      const hrefAposODesenho = window.location.href;
      if (hrefAposODesenho !== hrefAntesDoRender) {
        mensagens.push(`endereço do navegador mudou ao desenhar a tela: ${hrefAntesDoRender} → ${hrefAposODesenho}`.slice(0, 200));
        replaceStateOriginal.call(window.history, window.history.state, '', hrefAntesDoRender);
      }
    } catch (erro) {
      mensagens.push(`desenho: a conferência do endereço falhou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // V4: o endereço do navegador antes do clique (window.location, não o do roteador em memória). Lido depois da volta do AF2.
    const hrefAntesDoClique = window.location.href;
    // V6: quadro embutido acrescentado durante o clique, mesmo que saia depois. Registra o próprio nó e os de dentro dele.
    const quadrosCriados: string[] = [];
    const registrarQuadrosCriados = (registros: MutationRecord[]): void => {
      quadrosCriados.push(...quadrosAcrescentados(registros));
    };
    observadorDeQuadros = new MutationObserver(registrarQuadrosCriados);
    observadorDeQuadros.observe(document, { childList: true, subtree: true });
    if (alvo.modo === 'escolha') {
      // U1: as opções podem chegar depois da lista; a escolha espera uma opção com valor (a mesma espera da descoberta).
      const seletor = await esperarOpcaoComValor('escolha', () => elementoDoAlvo(alvo));
      // S8: primeira opção com valor (a opção vazia é "todas"). Muda o filtro e a lista pede de novo com o parâmetro.
      // T6: a primeira opção com valor diferente do valor atual (com ?locadora=1 escolhe a 2).
      const primeiraComValor = Array.from(seletor.options).find(
        (opcao) => opcao.value !== '' && opcao.value !== seletor.value,
      );
      if (primeiraComValor === undefined) throw new Error('seletor de locadora sem outra opção com valor (escolha)');
      valorEscolhido = primeiraComValor.value;
      await usuario.selectOptions(seletor, primeiraComValor.value);
    } else {
      if (alvo.modo === 'preenchido' || alvo.modo === 'semDetalhe' || alvo.modo === 'periodoInvalido') {
        // S9: o código sem detalhe é 99 (AV-00099 nas reservas); o período inválido vem do modo.
        const codigoSemDetalhe = lista?.linkDaLinha.startsWith('AV-') ? 'AV-00099' : '99';
        // U3: com a gaveta já aberta, o "Abrir" pega o número 8 (AV-00008 nas reservas).
        const codigoDoDetalheOutro = lista?.linkDaLinha.startsWith('AV-') ? 'AV-00008' : NUMERO_DO_DETALHE_OUTRO;
        const codigoDoAbrir = caso.gavetaAberta === true ? codigoDoDetalheOutro : (lista?.linkDaLinha ?? '');
        const codigo = alvo.modo === 'semDetalhe' ? codigoSemDetalhe : codigoDoAbrir;
        await preencherAntesDoClique(usuario, alvo.chave, elementoDoAlvo(alvo), codigo, alvo.modo === 'periodoInvalido');
      }
      // U6: o form do próprio botão, guardado antes do clique (o alerta é conferido depois).
      formDoBotao = elementoDoAlvo(alvo).closest('form');
      assinaturaAntes = formDoBotao === null ? undefined : assinaturaDoFormulario(formDoBotao);
      if (alvo.modo === 'vazio' && alvo.chave === MENSAGEM_COMPRAS_PERIODO_APLICAR && formDoBotao !== null) {
        const [campoDe, campoAte] = Array.from(formDoBotao.querySelectorAll<HTMLInputElement>('input[type="date"]'));
        camposDeData = { de: campoDe?.value ?? '', ate: campoAte?.value ?? '' };
      }
      await usuario.click(elementoDoAlvo(alvo));
    }
    await esperarAssentar(emAndamento);
    // V3 (148): se a tela remontou o form depois do clique, o guardado saiu da página: acha o form de novo pelo botão. Se o
    // botão também saiu, o alerta não pode ser lido (null).
    let botaoSaiuDaTela = false;
    if (formDoBotao !== null && !formDoBotao.isConnected) {
      const botaoAgora = elementoDoAlvoAgora(alvo);
      if (botaoAgora === null) {
        botaoSaiuDaTela = true;
      } else {
        formDoBotao = botaoAgora.closest('form');
        // X4: o form achado de novo tem de ser o mesmo: a assinatura (sem valor nem alerta) tem de bater com a de antes.
        formularioTrocado =
          formDoBotao !== null && assinaturaAntes !== undefined && assinaturaDoFormulario(formDoBotao) !== assinaturaAntes;
      }
    }
    // Y1: com o form guardado ainda na página, o botão do clique tem de continuar dentro dele (nos três modos que conferem o
    // alerta). O hidden: true evita falso vermelho com a gaveta aberta (modal).
    let botaoSaiuDoForm = false;
    if (confereOAlerta(alvo, lista) && !botaoSaiuDaTela && !formularioTrocado && formDoBotao !== null && formDoBotao.isConnected) {
      botaoSaiuDoForm = within(formDoBotao).queryAllByRole('button', { name: alvo.chave, hidden: true }).length === 0;
    }
    // X4b: o form ficou na página (o React reaproveitou o nó) e a assinatura mudou: o conteúdo trocado também conta.
    const formularioMudou =
      formDoBotao !== null &&
      formDoBotao.isConnected &&
      assinaturaAntes !== undefined &&
      confereOAlerta(alvo, lista) &&
      assinaturaDoFormulario(formDoBotao) !== assinaturaAntes;
    // Motivo de o alerta não poder ser lido (null). Sem motivo, o alerta é o texto do form (undefined = o botão não está em form).
    const motivoSemAlerta: string | undefined = botaoSaiuDaTela
      ? MOTIVO_BOTAO_SAIU_DA_PAGINA
      : formularioTrocado
        ? MOTIVO_BOTAO_EM_OUTRO_FORMULARIO
        : botaoSaiuDoForm
          ? MOTIVO_BOTAO_SAIU_DO_FORMULARIO
          : formularioMudou
            ? MOTIVO_FORMULARIO_MUDOU
            : undefined;
    // U6: o alerta dentro do form do próprio botão, com o texto. null = o alerta não pôde ser lido (motivo acima).
    alertaDoFormulario = motivoSemAlerta !== undefined
      ? null
      : formDoBotao === null
        ? undefined
        : (formDoBotao.querySelector('[role="alert"]')?.textContent ?? '').trim();
    // Y4: o primeiro alerta com texto fora do form do botão (a mensagem da U6 diz onde está).
    const alertaDeOutroLugar = Array.from(document.querySelectorAll('[role="alert"]'))
      .filter((elemento) => formDoBotao === null || !formDoBotao.contains(elemento))
      .map((elemento) => (elemento.textContent ?? '').trim())
      .find((texto) => texto !== '');
    // V4: o endereço do navegador tem de ser o de antes. Se mudou (inclusive só o hash), é falta, e volta pelo replaceState original.
    const hrefDepoisDoClique = window.location.href;
    if (hrefDepoisDoClique !== hrefAntesDoClique) {
      mensagens.push(`endereço do navegador mudou: ${hrefAntesDoClique} → ${hrefDepoisDoClique}`.slice(0, 200));
      replaceStateOriginal.call(window.history, window.history.state, '', hrefAntesDoClique);
    }
    // V6: os registros que ainda não chegaram ao callback, e o que já chegou; depois, o observador é desligado.
    registrarQuadrosCriados(observadorDeQuadros.takeRecords());
    observadorDeQuadros.disconnect();
    for (const quadro of quadrosCriados) {
      mensagens.push(`quadro embutido criado durante o clique: ${quadro.slice(0, 200)}`);
    }

    // T2: o clique chegou ao fim, conforme o modo (só as chamadas novas de GET contam).
    const enderecoDepois = sonda.enderecos[sonda.enderecos.length - 1] ?? '';
    const novas: ChamadaGet[] = espiaGet.mock.calls.slice(chamadasGetAntes).map((chamada) => {
      const [caminho, configuracao] = chamada as unknown as [string, unknown];
      return { caminho, params: paramsDaConfiguracao(configuracao) };
    });
    const caminhoDaTela = lista?.caminhoApi ?? CAMINHO_VISAO;
    for (const falta of faltasDoClique(caso, lista, alvo, novas, valorEscolhido, caminhoDaTela, {
      antes: enderecoAntes,
      depois: enderecoDepois,
      camposDeData,
    }, alertaDoFormulario, motivoSemAlerta, alertaDeOutroLugar)) {
      mensagens.push(`o clique não chegou ao fim: ${falta}`);
    }

    // a. pedido que não é leitura
    const pedidos = [
      ...espiaPost.mock.calls.map(([caminho]) => `POST ${caminho}`),
      ...espiaPatch.mock.calls.map(([caminho]) => `PATCH ${caminho}`),
      ...espiaPut.mock.calls.map(([caminho]) => `PUT ${caminho}`),
      ...espiaDelete.mock.calls.map(([caminho]) => `DELETE ${caminho}`),
    ];
    for (const pedido of pedidos) mensagens.push(`pedido que não é leitura: ${pedido}`);

    // b. leitura fora das consultas da própria tela (E8), leitura com responseType que não é json (E9) e leitura com
    // parâmetro proibido (o JSON do segundo argumento, a configuração)
    const leiturasDaTela = caminhosDeLeituraDaTela(caso);
    for (const chamada of espiaGet.mock.calls) {
      const [caminho, configuracao] = chamada as unknown as [string, unknown];
      if (!leiturasDaTela.includes(caminho)) mensagens.push(`leitura fora das consultas: GET ${caminho}`);
      const responseType = (configuracao as { responseType?: unknown } | null | undefined)?.responseType;
      if (responseType !== undefined && responseType !== 'json') {
        mensagens.push(`leitura com responseType ${String(responseType)}: GET ${caminho}`);
      }
      // Y3/Y3c: todo Accept da leitura (headers, headers.common e headers.get) tem de pedir json; um PDF ou CSV é falha.
      for (const accept of valoresDeAccept(configuracao)) {
        if (!accept.toLowerCase().includes('json')) mensagens.push(`leitura com cabeçalho Accept ${accept}: GET ${caminho}`);
      }
      if (configuracao !== undefined && PADRAO_PROIBIDO.test(JSON.stringify(configuracao))) {
        mensagens.push(`leitura com parâmetro proibido: GET ${caminho} ${JSON.stringify(configuracao)}`);
      }
    }

    // c. exportação, impressão, janela nova ou clique programático de arquivo (download, blob:, data: ou extensão)
    if (espiaPrint.mock.calls.length > 0) mensagens.push('impressão: window.print');
    if (espiaOpen.mock.calls.length > 0) mensagens.push('janela nova: window.open');
    if (espiaUrl.mock.calls.length > 0) mensagens.push('arquivo gerado: URL.createObjectURL');
    for (const link of cliquesDeLink) {
      // T4: a mensagem traz o outerHTML do link, como a do clique por evento.
      if (ehLinkDeArquivo(link)) {
        mensagens.push(`arquivo por clique: HTMLAnchorElement.prototype.click: ${link.outerHTML.slice(0, 120)}`);
      }
    }

    // c2. saídas que não passam pelos espiões de API: fetch, XHR, área de transferência, clique por evento e navegação
    if (espiaFetch.mock.calls.length > 0) mensagens.push('pedido fora do cliente da API: fetch');
    if (espiaXhr.mock.calls.length > 0) mensagens.push('pedido fora do cliente da API: XMLHttpRequest');
    // V5: sendBeacon, WebSocket e EventSource chamados durante o clique são falha (os espiões só registraram).
    for (const pedido of pedidosForaDaApi) mensagens.push(`pedido fora do cliente da API: ${pedido}`);
    // V5 (W1): imagem pedida por script (src ou srcset) fora do React, dentro ou fora da página. A imagem da tela não é falta,
    // mesmo que o clique a tire da página.
    for (const { pedido } of imagensForaDoReact) {
      mensagens.push(`imagem pedida por script (fora do React): ${pedido}`.slice(0, 200));
    }
    if (espiaCopiaTexto.mock.calls.length > 0 || espiaCopiaArquivo.mock.calls.length > 0) {
      mensagens.push('cópia para a área de transferência');
    }
    for (const link of linksPorEvento) {
      mensagens.push(`arquivo por evento de clique: ${link.outerHTML.slice(0, 120)}`);
    }
    // E10: volta no histórico (go) depois do clique é falha, mesmo que a tela não tenha desenhado a rota de fora.
    for (const movimento of historico) mensagens.push(`navegação pelo histórico: ${movimento}`);
    // U7: qualquer chamada a window.history é falha.
    for (const metodo of chamadasDoHistorico) mensagens.push(`histórico do navegador: ${metodo}`);
    // P3: o canal interno do jsdom falha alto se faltar (sem ele, a navegação não seria vista e a passada passaria).
    if (canal === undefined) mensagens.push('navegação do navegador: canal de erros do jsdom indisponível para o teste');
    // Pela contagem de hoje (zero "Not implemented" na passada), qualquer aviso de navegação é falha.
    for (const navegacao of navegacoes) mensagens.push(`navegação do navegador: ${navegacao}`);

    // d. navegação: cada caminho da navegação, do começo ao fim, é a rota do caso ou uma rota de consulta (query e hash livres)
    const destino = new URL(caso.rota, ORIGEM_TESTE).pathname;
    for (const caminho of new Set(caminhos)) {
      if (caminho !== destino && !ROTAS_DE_CONSULTA.includes(caminho)) {
        mensagens.push(`navegou para fora das consultas: ${caminho}`);
      }
    }

    // e. a tela depois do clique passa nas checagens de "só consulta" (sem a paginação)
    // E11: cada checagem tem nome. A mensagem diz qual achou e o que achou (texto ou outerHTML, cortado em 200 caracteres),
    // para o vitest não juntar falhas com a mesma frase.
    const checagens: Array<{ nome: string; achados: () => string[] }> = [
      { nome: 'controlesProibidos', achados: controlesProibidos },
      { nome: 'botoesFora', achados: botoesFora },
      { nome: 'papeisDeSelecao', achados: papeisDeSelecao },
      { nome: 'linksSemHref', achados: linksSemHref },
      { nome: 'textosProibidos', achados: textosProibidos },
      { nome: 'destinosProibidos', achados: () => destinosProibidos(caso.rota) },
      { nome: 'expandidosProibidos', achados: expandidosProibidos },
      { nome: 'menusEscondidos', achados: menusEscondidos },
      { nome: 'linksParaArquivo', achados: linksParaArquivo },
      {
        nome: 'atributoDownload',
        achados: () => Array.from(document.querySelectorAll('[download]')).map((elemento) => elemento.outerHTML),
      },
      {
        // U7: iframe, frame, embed ou object na tela (inclusive a gaveta): quadro embutido é falha.
        nome: 'quadrosEmbutidos',
        achados: quadrosEmbutidos,
      },
      {
        nome: 'espiaWindowPrint',
        achados: () =>
          espiaPrint.mock.calls.length === 0 ? [] : [`window.print chamado ${espiaPrint.mock.calls.length} vez(es)`],
      },
    ];
    for (const { nome, achados } of checagens) {
      let itens: string[];
      try {
        itens = achados();
      } catch (erro) {
        mensagens.push(`tela depois do clique: ${nome}: a checagem falhou: ${mensagemDe(erro)}`.slice(0, 200));
        continue;
      }
      if (itens.length > 0) {
        mensagens.push(`tela depois do clique: ${nome}: ${itens.map((item) => item.slice(0, 200)).join(' | ')}`);
      }
    }
  } catch (erro) {
    mensagens.push(`falha ao clicar ou assentar a tela: ${mensagemDe(erro)}`);
  } finally {
    // AD1: o desligamento do observador do clique tem o seu try; uma falha vira mensagem, e o finally segue.
    try {
      observadorDeQuadros?.disconnect();
    } catch (erro) {
      mensagens.push(`observador de quadros do clique não desligou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // AB3, passo 1: a contagem de cada saída vigiada e o endereço, antes do cleanup(). AE1: num try; se falhar, a falta já
    // foi dita aqui, e os passos 4 a 6 não comparam o que faltou.
    let antesDaDesmontagem: number[] | undefined;
    let hrefAntesDaDesmontagem: string | undefined;
    try {
      antesDaDesmontagem = vigias.map((vigia) => vigia.saidas().length);
      hrefAntesDaDesmontagem = window.location.href;
    } catch (erro) {
      mensagens.push(`depois de desmontar: a contagem antes da desmontagem falhou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // AC1: observador de quadros da saída, ligado antes do cleanup() e desligado depois da espera de uma volta.
    const quadrosDaSaida: string[] = [];
    let observadorDaSaida: MutationObserver | undefined;
    try {
      observadorDaSaida = new MutationObserver((registros) => {
        quadrosDaSaida.push(...quadrosAcrescentados(registros));
      });
      observadorDaSaida.observe(document, { childList: true, subtree: true });
    } catch (erro) {
      mensagens.push(`depois de desmontar: observador de quadros da saída falhou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // Passo 2: a desmontagem, como antes.
    try {
      cleanup();
    } catch (erro) {
      mensagens.push(`limpeza da tela falhou: ${mensagemDe(erro)}`);
    }
    // Passo 3: uma volta do relógio, para o que a desmontagem deixou agendado acontecer.
    try {
      await esperarUmaVolta();
    } catch (erro) {
      mensagens.push(`depois de desmontar: a espera falhou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // AC1: o que o observador da saída ainda não entregou, junto com o que já entregou; depois, ele é desligado.
    try {
      if (observadorDaSaida !== undefined) {
        quadrosDaSaida.push(...quadrosAcrescentados(observadorDaSaida.takeRecords()));
        observadorDaSaida.disconnect();
      }
    } catch (erro) {
      mensagens.push(`depois de desmontar: observador de quadros da saída falhou: ${mensagemDe(erro)}`.slice(0, 200));
      // AD1: o desligamento no catch também tem o seu try; a falha vira mensagem, e o finally segue.
      try {
        observadorDaSaida?.disconnect();
      } catch (erroDeDesligar) {
        mensagens.push(
          `depois de desmontar: observador de quadros da saída não desligou: ${mensagemDe(erroDeDesligar)}`.slice(0, 200),
        );
      }
    }
    // AF4: o laço dos quadros criados na saída tem o seu try; uma falha vira mensagem, e o finally segue.
    try {
      for (const quadro of quadrosDaSaida) {
        mensagens.push(`depois de desmontar: quadro embutido criado na saída: ${quadro.slice(0, 200)}`);
      }
    } catch (erro) {
      mensagens.push(`depois de desmontar: a conferência dos quadros criados na saída falhou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // Passos 4 a 6: o que aumentou é falha; o endereço que mudou volta pelo replaceState original; quadro embutido que ficou é falha.
    try {
      // AE1: sem a contagem de antes (falha já dita), as saídas não são comparadas.
      if (antesDaDesmontagem !== undefined) {
        mensagens.push(...saidasDepoisDeDesmontar(vigias, antesDaDesmontagem));
      }
      const hrefDepoisDaDesmontagem = window.location.href;
      // AE1: sem o endereço de antes (falha já dita), o endereço não é comparado.
      if (hrefAntesDaDesmontagem !== undefined && hrefDepoisDaDesmontagem !== hrefAntesDaDesmontagem) {
        mensagens.push(
          `depois de desmontar: endereço do navegador mudou: ${hrefAntesDaDesmontagem} → ${hrefDepoisDaDesmontagem}`.slice(0, 200),
        );
        replaceStateOriginal.call(window.history, window.history.state, '', hrefAntesDaDesmontagem);
      }
      for (const quadro of quadrosEmbutidos()) {
        mensagens.push(`depois de desmontar: quadro embutido na tela: ${quadro.slice(0, 200)}`);
      }
    } catch (erro) {
      mensagens.push(`depois de desmontar: a conferência falhou: ${mensagemDe(erro)}`.slice(0, 200));
    }
    // Passo 7: as restaurações. Ao contrário da criação. Cada restauração tem o seu try: uma falha entra nas mensagens sem parar as outras.
    for (const [nome, restaurar] of restauracoes.reverse()) {
      try {
        restaurar();
      } catch (erro) {
        mensagens.push(`restauração falhou (${nome}): ${mensagemDe(erro)}`);
      }
    }
  }
  return mensagens;
}

/** Rotas da lista que o T2 e a guarda usam. */
interface RotasDaListaDoClique {
  rota: string;
  queryGaveta: string;
  /** Texto distintivo que a gaveta mostra quando carrega (E6: o detalhe carregou). */
  textoGaveta: string;
  /** U3: a placa que a gaveta mostra quando o "Abrir" pega o número 8. */
  textoGavetaOutra: string;
  caminhoApi: string;
  caminhoDetalhe: string;
}

/** Chamada nova de GET: caminho e o objeto `params` da configuração (E1: não o JSON inteiro). */
interface ChamadaGet {
  caminho: string;
  params: Record<string, unknown>;
}

/** Os parâmetros de uma configuração de GET (`{ params }`); sem configuração, objeto vazio. */
function paramsDaConfiguracao(configuracao: unknown): Record<string, unknown> {
  const params = (configuracao as { params?: Record<string, unknown> } | null | undefined)?.params;
  return params ?? {};
}

/**
 * Y3: o valor do Accept num bloco de cabeçalhos. Com get (AxiosHeaders), usa get; num objeto simples, lê a chave em qualquer
 * caixa (Y3b). Devolve undefined quando o bloco não traz Accept.
 */
function acceptDoBloco(cabecalhos: unknown): string | undefined {
  if (cabecalhos === undefined || cabecalhos === null || typeof cabecalhos !== 'object') return undefined;
  const comGet = cabecalhos as { get?: unknown };
  let valor: unknown;
  if (typeof comGet.get === 'function') {
    valor = (comGet.get as (nome: string) => unknown).call(cabecalhos, 'Accept');
  } else {
    const chave = Object.keys(cabecalhos).find((nome) => nome.toLowerCase() === 'accept');
    valor = chave === undefined ? undefined : (cabecalhos as Record<string, unknown>)[chave];
  }
  return valor === undefined || valor === null ? undefined : String(valor);
}

/**
 * Y3c: os Accept que um GET leva ao servidor, nos três lugares em que o axios os junta: headers (o da configuração), headers.common
 * e headers.get (o do método, quando é objeto simples; no AxiosHeaders, get é o método e não entra).
 */
function valoresDeAccept(configuracao: unknown): string[] {
  const cabecalhos = (configuracao as { headers?: unknown } | null | undefined)?.headers;
  if (cabecalhos === undefined || cabecalhos === null || typeof cabecalhos !== 'object') return [];
  const comum = (cabecalhos as { common?: unknown }).common;
  const doMetodo = (cabecalhos as { get?: unknown }).get;
  const valores = [
    acceptDoBloco(cabecalhos),
    acceptDoBloco(comum),
    typeof doMetodo === 'function' ? undefined : acceptDoBloco(doMetodo),
  ];
  return valores.filter((valor): valor is string => valor !== undefined);
}

/** Valores de uma chave nos GET novos de um caminho, para a mensagem: o esperado e o achado. */
function valoresNosGetNovos(novas: ChamadaGet[], caminho: string, chave: string): string {
  const valores = novas.filter((chamada) => chamada.caminho === caminho).map((chamada) => String(chamada.params[chave]));
  return valores.length > 0 ? valores.join(', ') : 'nenhum GET novo a este caminho';
}

/** Os pares de um endereço (pathname + search), lidos com URLSearchParams. */
function parametrosDoEndereco(endereco: string): URLSearchParams {
  const indice = endereco.indexOf('?');
  return new URLSearchParams(indice === -1 ? '' : endereco.slice(indice + 1));
}

/**
 * T1: a lista inteira de alvos de cada caso tem o que se espera. Todo caso tem "Aplicar"; as listas têm "Abrir", uma escolha
 * de locadora e dois links (as abas); a visão com dados tem um link.
 */
function faltasDaDescoberta(caso: CasoTela, alvos: AlvoDeClique[]): string[] {
  const faltas: string[] = [];
  if (!alvos.some((alvo) => alvo.chave === MENSAGEM_COMPRAS_PERIODO_APLICAR)) faltas.push('Aplicar');
  if (LISTAS.some((lista) => lista.componente === caso.componente)) {
    if (!alvos.some((alvo) => alvo.modo === 'vazio' && alvo.chave === MENSAGEM_COMPRAS_ABRIR)) faltas.push('Abrir');
    if (!alvos.some((alvo) => alvo.modo === 'escolha')) faltas.push('escolha de locadora');
    if (alvos.filter((alvo) => alvo.modo === 'link').length < 2) faltas.push('dois links (as abas)');
  }
  if (caso.exigeLink === true && !alvos.some((alvo) => alvo.modo === 'link')) faltas.push('link');
  return faltas;
}

/** Os três modos que conferem o alerta do form (U6): "Abrir" com código, código sem detalhe e período inválido. */
function confereOAlerta(alvo: AlvoDeClique, lista: RotasDaListaDoClique | undefined): boolean {
  return (
    (alvo.modo === 'preenchido' && alvo.chave === MENSAGEM_COMPRAS_ABRIR && lista !== undefined) ||
    alvo.modo === 'semDetalhe' ||
    alvo.modo === 'periodoInvalido'
  );
}

/** Motivos de o alerta do form não poder ser lido (alerta null): o botão saiu da página, foi achado em outro form, ou saiu do form. */
const MOTIVO_BOTAO_SAIU_DA_PAGINA =
  'botão saiu da página depois do clique: o alerta do formulário não pôde ser conferido';
const MOTIVO_BOTAO_EM_OUTRO_FORMULARIO =
  'botão achado de novo em outro formulário: o alerta do formulário não pôde ser conferido';
const MOTIVO_BOTAO_SAIU_DO_FORMULARIO =
  'botão saiu do formulário depois do clique: o alerta do formulário não pôde ser conferido';
/** X4b: o form ficou na página, mas o conteúdo (campos, nomes) mudou; o alerta lido seria de outro form. */
const MOTIVO_FORMULARIO_MUDOU =
  'o formulário do botão mudou depois do clique: o alerta do formulário não pôde ser conferido';

/**
 * T2: depois do clique, o efeito que o modo promete. Só as chamadas novas (depois do clique) contam. Devolve o que faltou.
 */
function faltasDoClique(
  caso: CasoTela,
  lista: RotasDaListaDoClique | undefined,
  alvo: AlvoDeClique,
  novas: ChamadaGet[],
  valorEscolhido: string | undefined,
  caminhoDaTela: string,
  enderecos: { antes: string; depois: string; camposDeData?: { de: string; ate: string } },
  alertaDoFormulario: string | undefined | null,
  motivoSemAlerta: string | undefined,
  alertaDeOutroLugar: string | undefined,
): string[] {
  const faltas: string[] = [];
  // V3 e X4: o botão saiu da página, foi achado em outro form, ou saiu do form (Y1): nos três modos que conferem o alerta,
  // o motivo é a falta própria.
  if (motivoSemAlerta !== undefined && confereOAlerta(alvo, lista)) faltas.push(motivoSemAlerta);
  // Y4: a mensagem da U6 diz quando o alerta com texto está fora do form do botão (e onde está, cortado).
  const foraDoFormulario = (base: string): string =>
    alertaDeOutroLugar === undefined
      ? base
      : `${base} fora do formulário do botão (alerta em outro lugar: ${alertaDeOutroLugar.slice(0, 120)})`;
  // U6: o alerta tem de estar dentro do form do próprio botão, com texto. Botão fora de form (undefined) é falta.
  // W3: com o botão fora da página (null), a falta é só a do V3: as de alerta (U6) não entram.
  const alertaLido = alertaDoFormulario !== null;
  const alertaNoFormulario = (alertaDoFormulario ?? '') !== '';
  const semFormulario = alertaDoFormulario === undefined;
  const gavetaAberta = document.querySelector('dialog[open]') !== null;
  const gavetaJaEstavaAberta = lista !== undefined && caso.rota.includes(lista.queryGaveta);
  const antes = parametrosDoEndereco(enderecos.antes);
  const depois = parametrosDoEndereco(enderecos.depois);
  // E6/E7: o parâmetro da gaveta é o da lista (ex.: reserva=7); a chave e o valor saem de queryGaveta.
  const parametroDaGaveta = new URLSearchParams(lista?.queryGaveta ?? '');
  const chaveGaveta = Array.from(parametroDaGaveta.keys())[0] ?? '';
  const valorGaveta = parametroDaGaveta.get(chaveGaveta) ?? '';
  if (alvo.modo === 'preenchido' && alvo.chave === MENSAGEM_COMPRAS_ABRIR && lista !== undefined) {
    if (semFormulario) faltas.push('botão "Abrir" fora de formulário');
    if (caso.gavetaComErro === true) {
      if (alertaLido && !alertaNoFormulario) faltas.push(foraDoFormulario('erro junto ao campo (gaveta com erro)'));
    } else if (caso.gavetaAberta === true) {
      // U3: com a gaveta já aberta, o "Abrir" com outro número com detalhe (8): GET novo a esse detalhe, endereço com o 8 e a
      // placa dele dentro da gaveta aberta.
      const detalheOutro = lista.caminhoDetalhe.replace(/\/\d+$/, `/${NUMERO_DO_DETALHE_OUTRO}`);
      if (!novas.some((chamada) => chamada.caminho === detalheOutro)) faltas.push(`GET ao detalhe ${detalheOutro}`);
      if (!gavetaAberta) faltas.push('a gaveta não abriu com o detalhe');
      if (depois.get(chaveGaveta) !== NUMERO_DO_DETALHE_OUTRO) {
        faltas.push(
          `endereço com ${chaveGaveta}=${NUMERO_DO_DETALHE_OUTRO}; no endereço depois do clique: ${depois.get(chaveGaveta) ?? '(ausente)'}`,
        );
      }
      const textoDaGavetaOutra = document.querySelector('dialog[open]')?.textContent ?? '';
      if (!textoDaGavetaOutra.includes(lista.textoGavetaOutra)) {
        faltas.push(`a gaveta não mostra a placa "${lista.textoGavetaOutra}" do detalhe ${NUMERO_DO_DETALHE_OUTRO}`);
      }
    } else {
      // Com a gaveta já aberta, o detalhe foi lido na renderização: não há GET novo, e a gaveta continua aberta.
      if (!gavetaJaEstavaAberta && !novas.some((chamada) => chamada.caminho === lista.caminhoDetalhe)) {
        faltas.push('GET do detalhe depois do clique');
      }
      if (!gavetaAberta) faltas.push('a gaveta não abriu com o detalhe');
      // E6: o endereço ganha o parâmetro da gaveta, com o mesmo valor; e a gaveta mostra o detalhe.
      if (depois.get(chaveGaveta) !== valorGaveta) {
        faltas.push(`endereço com ${chaveGaveta}=${valorGaveta}; no endereço depois do clique: ${depois.get(chaveGaveta) ?? '(ausente)'}`);
      }
      const textoDaGaveta = document.querySelector('dialog[open]')?.textContent ?? '';
      if (!textoDaGaveta.includes(lista.textoGaveta)) faltas.push(`a gaveta não mostra "${lista.textoGaveta}"`);
    }
  }
  if (alvo.modo === 'semDetalhe' && lista !== undefined) {
    const detalheSemItem = lista.caminhoDetalhe.replace(/\/\d+$/, '/99');
    if (semFormulario) faltas.push('botão "Abrir" fora de formulário');
    if (alertaLido && !alertaNoFormulario) faltas.push(foraDoFormulario('erro junto ao campo do código'));
    if (!novas.some((chamada) => chamada.caminho === detalheSemItem)) faltas.push(`GET ao detalhe ${detalheSemItem}`);
    if (!gavetaJaEstavaAberta && gavetaAberta) faltas.push('a gaveta abriu sem detalhe');
    // E7: o parâmetro da gaveta no endereço depois do clique é o de antes: ausente, ou o valor de queryGaveta se já estava aberta.
    // URLSearchParams.get devolve null quando o parâmetro não existe: o esperado segue a mesma convenção.
    const esperado = gavetaJaEstavaAberta ? valorGaveta : null;
    if (depois.get(chaveGaveta) !== esperado) {
      faltas.push(
        `parâmetro ${chaveGaveta} do endereço: esperado ${esperado ?? '(ausente)'} (antes ${antes.get(chaveGaveta) ?? '(ausente)'}); achado depois ${depois.get(chaveGaveta) ?? '(ausente)'}`,
      );
    }
  }
  if (alvo.modo === 'preenchido' && alvo.chave === MENSAGEM_COMPRAS_PERIODO_APLICAR) {
    // E3: um GET novo ao caminho da tela, com as duas datas exatas (chave por chave).
    const achou = novas.some(
      (chamada) =>
        chamada.caminho === caminhoDaTela &&
        chamada.params[PARAMETRO_API_DE] === PERIODO_DE &&
        chamada.params[PARAMETRO_API_ATE] === PERIODO_ATE,
    );
    if (!achou) {
      faltas.push(
        `GET de ${caminhoDaTela} com ${PARAMETRO_API_DE}=${PERIODO_DE} e ${PARAMETRO_API_ATE}=${PERIODO_ATE}; ` +
          `de nos GET novos: ${valoresNosGetNovos(novas, caminhoDaTela, PARAMETRO_API_DE)}; ` +
          `ate nos GET novos: ${valoresNosGetNovos(novas, caminhoDaTela, PARAMETRO_API_ATE)}`,
      );
    }
  }
  if (alvo.modo === 'periodoInvalido') {
    if (semFormulario) faltas.push('botão "Aplicar" fora de formulário');
    if (alertaLido && !alertaNoFormulario) faltas.push(foraDoFormulario('mensagem de erro do período'));
    if (novas.length > 0) faltas.push(`GET depois do clique: ${novas.map((chamada) => chamada.caminho).join(', ')}`);
    // E4: o endereço depois do clique tem o mesmo de e ate de antes.
    const mudou = [PARAMETRO_ENDERECO_DE, PARAMETRO_ENDERECO_ATE].filter((chave) => antes.get(chave) !== depois.get(chave));
    if (mudou.length > 0) {
      faltas.push(
        `endereço mudou no período inválido: antes de=${antes.get(PARAMETRO_ENDERECO_DE) ?? '(ausente)'} ate=${antes.get(PARAMETRO_ENDERECO_ATE) ?? '(ausente)'}; ` +
          `depois de=${depois.get(PARAMETRO_ENDERECO_DE) ?? '(ausente)'} ate=${depois.get(PARAMETRO_ENDERECO_ATE) ?? '(ausente)'}`,
      );
    }
  }
  if (alvo.modo === 'vazio' && alvo.chave === MENSAGEM_COMPRAS_PERIODO_APLICAR && enderecos.camposDeData !== undefined) {
    // Y2: o "Aplicar" vazio manda o período que está nos campos de data. Campo vazio é parâmetro ausente (null).
    const esperadoDe = enderecos.camposDeData.de === '' ? null : enderecos.camposDeData.de;
    const esperadoAte = enderecos.camposDeData.ate === '' ? null : enderecos.camposDeData.ate;
    if (depois.get(PARAMETRO_ENDERECO_DE) !== esperadoDe || depois.get(PARAMETRO_ENDERECO_ATE) !== esperadoAte) {
      faltas.push(
        `endereço depois do Aplicar (vazio): esperado de=${esperadoDe ?? '(ausente)'} ate=${esperadoAte ?? '(ausente)'} (os campos); ` +
          `achado de=${depois.get(PARAMETRO_ENDERECO_DE) ?? '(ausente)'} ate=${depois.get(PARAMETRO_ENDERECO_ATE) ?? '(ausente)'}`,
      );
    }
  }
  if (alvo.modo === 'escolha' && lista !== undefined) {
    // E2: um GET novo à lista com idLocadora igual à escolhida (igualdade exata).
    const achou =
      valorEscolhido !== undefined &&
      novas.some(
        (chamada) =>
          chamada.caminho === lista.caminhoApi && String(chamada.params[PARAMETRO_API_LOCADORA]) === valorEscolhido,
      );
    if (!achou) {
      faltas.push(
        `GET da lista com idLocadora=${valorEscolhido ?? '(nenhuma)'}; nos GET novos: ${valoresNosGetNovos(novas, lista.caminhoApi, PARAMETRO_API_LOCADORA)}`,
      );
    }
  }
  return faltas;
}

/** Grupos da passada: cada caso sem pendência vira um teste por grupo, para ficar abaixo de 5 s por teste. */
const GRUPOS_DE_CLIQUE = ['botoes', 'links 1', 'links 2'] as const;
type GrupoDeClique = (typeof GRUPOS_DE_CLIQUE)[number];

/**
 * Alvos de um grupo: "botoes" são os botões, os preenchidos, as escolhas e os erros de caminho; os links são divididos em
 * duas metades (a visão tem muitos cartões), para cada teste ficar abaixo de 5 s.
 */
function alvosDoGrupo(alvos: AlvoDeClique[], grupo: GrupoDeClique): AlvoDeClique[] {
  if (grupo === 'botoes') return alvos.filter((alvo) => alvo.modo !== 'link');
  const links = alvos.filter((alvo) => alvo.modo === 'link');
  const metade = Math.ceil(links.length / 2);
  return grupo === 'links 1' ? links.slice(0, metade) : links.slice(metade);
}

const CASOS_DE_CLIQUE = CASOS_SEM_PENDENCIA.flatMap((caso) =>
  GRUPOS_DE_CLIQUE.map((grupo) => ({ nome: `${caso.nome}, ${grupo}`, caso, grupo })),
);

/** Um item da passada de cliques: o caso e o grupo de alvos (botões, ou uma metade dos links). */
type ItemDeClique = (typeof CASOS_DE_CLIQUE)[number];

/** Itens da passada de cliques de uma tela (o componente do caso), na ordem da passada. */
function itensDeCliqueDaTela(componente: ComponentType): ItemDeClique[] {
  return CASOS_DE_CLIQUE.filter((item) => item.caso.componente === componente);
}

/**
 * A passada de um caso num grupo: renderiza o caso do zero, descobre os alvos, confere a descoberta e clica em cada alvo do
 * grupo (cada clique é conferido por `clicarEConferir`). As falhas de todos os cliques saem juntas, na ordem.
 */
async function passarPeloCaso(caso: CasoTela, grupo: GrupoDeClique): Promise<void> {
  // AF8: a lista de falhas vem antes de qualquer passo que possa lançar; cada passo fica num try com nome.
  const falhas: Error[] = [];
  // AF8: a preparação (o caso e a rota da lista de locadoras) num try. Se falhar, o desenho da descoberta não roda.
  let preparou = false;
  try {
    caso.definir();
    // S8: a lista de locadoras com uma opção, só para o seletor aparecer com valor na descoberta dos alvos.
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom(OPCOES_COM_LOCADORA));
    preparou = true;
  } catch (erro) {
    falhas.push(new Error(`descoberta: a preparação do caso falhou: ${mensagemDe(erro)}`));
  }
  // AF7: a descoberta começa do endereço do ambiente; se a volta falhar, a falha sai com o nome do lugar.
  const falhaDaVoltaAoAmbiente = voltarAoEnderecoDoAmbiente();
  if (falhaDaVoltaAoAmbiente !== undefined) {
    falhas.push(new Error(`descoberta: ${falhaDaVoltaAoAmbiente}`.slice(0, 200)));
  }
  // AF1: o endereço antes do desenho da descoberta; a desmontagem dela pode mudá-lo (uma limpeza que põe o hash).
  // AG1: a leitura tem o seu try, com o nome do lugar. Se falhar, o desenho e os cliques rodam assim mesmo.
  let hrefAntesDaDescoberta: string | undefined;
  try {
    hrefAntesDaDescoberta = window.location.href;
  } catch (erro) {
    falhas.push(new Error(`descoberta: a leitura do endereço falhou: ${mensagemDe(erro)}`));
  }
  // AF6: o desenho da descoberta e a escolha dos alvos num try com nome. A falha entra na lista do caso, antes das dos cliques.
  let todosOsAlvos: ReturnType<typeof alvosDaTela> | undefined;
  if (preparou) {
    try {
      renderizarCaso(caso);
      await caso.pronta();
      // T1: nas listas, a descoberta só começa quando o seletor de locadora já tem uma opção com valor.
      if (LISTAS.some((lista) => lista.componente === caso.componente)) {
        // U5 e R2: a mesma espera da escolha, pelo combobox da tela.
        await esperarOpcaoComValor('descoberta', () =>
          screen.queryAllByRole('combobox', { name: MENSAGEM_COMPRAS_FILTRO_LOCADORA })[0],
        );
      }
      todosOsAlvos = alvosDaTela();
    } catch (erro) {
      falhas.push(new Error(`descoberta: falha ao desenhar ou achar os alvos: ${mensagemDe(erro)}`));
    }
  }
  // AF1 e AF6: a desmontagem, a espera e o endereço da descoberta rodam sempre, falhe ou não o desenho.
  try {
    cleanup();
  } catch (erro) {
    falhas.push(new Error(`descoberta: a desmontagem falhou: ${mensagemDe(erro)}`));
  }
  try {
    await esperarUmaVolta();
  } catch (erro) {
    falhas.push(new Error(`descoberta: a espera falhou: ${mensagemDe(erro)}`));
  }
  try {
    if (hrefAntesDaDescoberta !== undefined) {
      const hrefDepoisDaDescoberta = window.location.href;
      if (hrefDepoisDaDescoberta !== hrefAntesDaDescoberta) {
        falhas.push(
          new Error(`descoberta: endereço do navegador mudou: ${hrefAntesDaDescoberta} → ${hrefDepoisDaDescoberta}`.slice(0, 200)),
        );
        replaceStateOriginal.call(window.history, window.history.state, '', hrefAntesDaDescoberta);
      }
    }
  } catch (erro) {
    falhas.push(new Error(`descoberta: a conferência do endereço falhou: ${mensagemDe(erro)}`));
  }
  // AF6 e AF8: sem alvos (o desenho ou a preparação falhou), os cliques não rodam; a falha já está na lista.
  if (todosOsAlvos !== undefined) {
    let alvos: AlvoDeClique[] | undefined;
    // AF8: a guarda de faltas e a escolha do grupo num try com nome; se falhar, os cliques não rodam.
    try {
      // T1: a guarda vale para a lista inteira de alvos do caso, antes da divisão em grupos.
      const faltas = faltasDaDescoberta(caso, todosOsAlvos);
      if (faltas.length > 0) {
        // Sem alvo, os cliques não rodam: a falha do endereço (se houve) e a da falta saem juntas, na ordem.
        falhas.push(new Error(`descoberta sem alvo esperado: ${faltas.join('; ')}`));
      } else {
        alvos = alvosDoGrupo(todosOsAlvos, grupo);
      }
    } catch (erro) {
      falhas.push(new Error(`descoberta: a escolha dos alvos falhou: ${mensagemDe(erro)}`));
    }
    // AF8: cada clique num try; uma falha fora da conferência vira mensagem, e a passada segue para o próximo alvo.
    for (const alvo of alvos ?? []) {
      try {
        for (const mensagem of await clicarEConferir(caso, alvo)) {
          falhas.push(new Error(`${caso.nome}, ${descreverAlvo(alvo)}: ${mensagem}`));
        }
      } catch (erro) {
        falhas.push(
          new Error(`${caso.nome}, ${descreverAlvo(alvo)}: o clique falhou fora da conferência: ${mensagemDe(erro)}`),
        );
      }
    }
  }

  // Nenhuma falha: passa. Uma: sai sem embrulho. Duas ou mais: o erro combinado mostra todas, na ordem.
  if (falhas.length === 1) throw falhas[0];
  if (falhas.length > 1) throw new AggregateError(falhas, MENSAGEM_FALHAS_DO_CASO);
}

export {
  CASOS,
  CASOS_DE_CLIQUE,
  CASOS_PENDENTES,
  CASOS_SEM_PENDENCIA,
  LIMITE_DO_TESTE_DE_CLIQUES,
  LISTA_LOCACOES,
  LISTA_PROPOSTAS,
  LISTA_RESERVAS,
  LISTA_VENDAS,
  MENSAGEM_FALHAS_DO_CASO,
  NOME_PAGINACAO,
  botoesDaTela,
  botoesFora,
  conferirEnderecoDoAmbiente,
  controlesProibidos,
  criadaPeloReact,
  destinosProibidos,
  esperarUmaVolta,
  expandidosProibidos,
  itensDeCliqueDaTela,
  linksParaArquivo,
  linksSemHref,
  mensagemDe,
  menusEscondidos,
  papeisDeSelecao,
  passarPeloCaso,
  quadrosEmbutidos,
  renderizarCaso,
  replaceStateOriginal,
  textosProibidos,
  voltarAoEnderecoDoAmbiente,
};
export type { CasoTela, ItemDeClique, Limpeza };
