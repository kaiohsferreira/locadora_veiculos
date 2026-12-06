import { useState, type ReactNode } from 'react';
import { Botao, Esqueleto, Icone, Tabela, type ColunaTabela } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import type { ConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { MenuOperacionalVeiculo } from '@/features/frota/componentes/MenuOperacionalVeiculo';
import { FotoCapaVeiculoVenda } from '@/features/vendas/componentes/FotoCapaVeiculoVenda';
import { textoAnos } from '@/features/vendas/proposta/textosProposta';
import { formatarData, formatarHora, formatarPlaca } from '@/lib/formatters';
import {
  GESTAO_VENDAS_BOTAO_EFETIVAR,
  GESTAO_VENDAS_COLUNA_ACOES,
  GESTAO_VENDAS_COLUNA_CLIENTE,
  GESTAO_VENDAS_COLUNA_DATA,
  GESTAO_VENDAS_COLUNA_ETAPA,
  GESTAO_VENDAS_COLUNA_PAGAMENTO,
  GESTAO_VENDAS_COLUNA_VALOR,
  GESTAO_VENDAS_COLUNA_VEICULO,
  GESTAO_VENDAS_COLUNA_VENDEDOR,
  GESTAO_VENDAS_LEGENDA_TABELA,
  GESTAO_VENDAS_MENU_DICA,
  GESTAO_VENDAS_ROTULO_CPF,
  GESTAO_VENDAS_SEM_VENDEDOR,
  ROTULO_AVANCAR_DOCUMENTACAO,
  ROTULO_FORMA_PAGAMENTO,
  textoBotaoAvancarLinha,
  textoBotaoEfetivarLinha,
  textoBotaoMenuLinha,
  textoEntrada,
  textoMenuLinha,
  textoParcelas,
} from '@/lib/mensagensGestaoVendas';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import type { Negociacao, StatusDocumentacaoVenda } from '@/types/gestaoVendas';
import { IndicadorEtapas } from './IndicadorEtapas';
import {
  CLASSE_ICONE_FORMA_PAGAMENTO,
  ICONE_FORMA_PAGAMENTO,
  chaveMenuNegociacao,
  itensMenuNegociacao,
  locadoraDaNegociacao,
  menuAbertoNaLista,
  proximaDocumentacao,
  type ChaveItemMenuNegociacao,
  type ItemMenuNegociacao,
  type ListaNegociacoes,
} from './regrasGestaoVendas';

export interface TabelaNegociacoesProps {
  itens: readonly Negociacao[];
  carregando: boolean;
  vazio: ReactNode;
  /** Id da venda cuja documentação está sendo avançada (desliga o botão dela). */
  avancandoVenda: number | null;
  /** Só VENDEDOR e ADMINISTRADOR veem os botões de ação e o menu de três pontos (decisão M1). */
  podeOperar: boolean;
  /** Quem edita veículo (GESTOR_FROTA e ADMINISTRADOR) vê "Abrir cadastro do veículo" no menu (Z8); os demais veem "Ver cadastro do veículo" (modo leitura). */
  podeEditarVeiculo: boolean;
  /**
   * Equipe da plataforma (só consulta): sem as ações de gravação e sem o menu; cada linha ganha "Ver detalhe", que abre a
   * janela de leitura. Padrão falso.
   */
  somenteConsulta?: boolean;
  /** Filtro e coluna "Locadora" da equipe (entram só com `ativo`). Fora dela, a tabela é a de sempre. */
  consultaLocadora?: ConsultaPlataforma;
  aoEfetivar: (negociacao: Negociacao) => void;
  aoAvancarDocumentacao: (negociacao: Negociacao, proximo: Exclude<StatusDocumentacaoVenda, 'PENDENTE'>) => void;
  /** Item escolhido no menu de três pontos de uma linha: ver os detalhes, ou abrir o cadastro do veículo (N2). */
  aoEscolherItemMenu: (negociacao: Negociacao, chave: ChaveItemMenuNegociacao) => void;
}

type PropsAcao = Pick<TabelaNegociacoesProps, 'podeOperar' | 'avancandoVenda' | 'aoEfetivar' | 'aoAvancarDocumentacao'>;

/** Id da célula do veículo, que descreve o botão "Ver detalhe" da mesma linha (uma por lista: tabela e cartões). */
function idCelulaVeiculo(lista: ListaNegociacoes, idPropostaCompra: number): string {
  return `venda-veiculo-${lista}-${idPropostaCompra}`;
}

function Veiculo({ negociacao, id }: { negociacao: Negociacao; id?: string }) {
  const nome = `${negociacao.marca} ${negociacao.modelo}`;
  const detalhes = [textoAnos(negociacao.anoFabricacao, negociacao.anoModelo), negociacao.cor].filter(Boolean).join(' • ');
  return (
    <span id={id} className="flex items-center gap-4">
      {/* Miniatura decorativa: o nome do veículo está ao lado, então a foto não repete o texto (alt vazio). */}
      <FotoCapaVeiculoVenda veiculo={negociacao} compacta alt="" className="h-12 w-16 shrink-0 rounded-lg shadow-cartao" tamanhoIcone={24} />
      <span className="flex min-w-0 flex-col">
        <span className="max-w-60 truncate text-corpo-denso font-semibold text-texto-desenho" title={nome}>
          {nome}
        </span>
        <span className="mt-0.5 flex items-center gap-2 whitespace-nowrap text-legenda text-texto-apoio">
          <span className="rounded bg-navy px-1.5 py-0.5 text-chip-frota uppercase tracking-widest text-branco">{formatarPlaca(negociacao.placaVeiculo)}</span>
          {detalhes}
        </span>
        {negociacao.erroFotoCapa && (
          <span className="mt-1 flex items-center gap-1 text-legenda text-status-pendente">
            <Icone nome="image_not_supported" tamanho={14} />
            {negociacao.erroFotoCapa}
          </span>
        )}
      </span>
    </span>
  );
}

function Cliente({ negociacao }: { negociacao: Negociacao }) {
  return (
    <span className="flex flex-col">
      <span className="text-corpo-denso font-medium text-texto-desenho">{negociacao.nomeCliente}</span>
      <span className="text-legenda tabular-nums text-texto-apoio">
        {GESTAO_VENDAS_ROTULO_CPF} {negociacao.cpfClienteMascarado}
      </span>
    </span>
  );
}

function Vendedor({ negociacao }: { negociacao: Negociacao }) {
  return negociacao.nomeVendedor ? (
    <span className="text-corpo-denso font-medium text-texto-desenho">{negociacao.nomeVendedor}</span>
  ) : (
    <span className="text-legenda text-texto-apoio">{GESTAO_VENDAS_SEM_VENDEDOR}</span>
  );
}

function Valor({ negociacao }: { negociacao: Negociacao }) {
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap text-valor-destaque font-semibold text-texto-desenho tabular-nums">{negociacao.valorVendaStr}</span>
      {negociacao.valorEntrada > 0 && <span className="text-legenda text-texto-apoio">{textoEntrada(negociacao.valorEntradaStr)}</span>}
    </span>
  );
}

/** Data Proposta (desenho 17): a data em cima e a hora embaixo, pelos formatadores, a partir do instante ISO do servidor. */
function DataHora({ dataIso }: { dataIso: string }) {
  return (
    <span className="flex flex-col whitespace-nowrap tabular-nums">
      <span className="text-legenda text-texto-desenho">{formatarData(dataIso)}</span>
      <span className="text-legenda text-texto-apoio">{formatarHora(dataIso)}</span>
    </span>
  );
}

/** Pagamento: a forma da venda, com o ícone dela (cor por forma, como no desenho); antes da venda, as parcelas da proposta. */
function Pagamento({ negociacao }: { negociacao: Negociacao }) {
  const forma = negociacao.formaPagamento;
  const texto = forma ? ROTULO_FORMA_PAGAMENTO[forma] : textoParcelas(negociacao.numeroParcelas, negociacao.valorParcelaStr);
  const icone = forma ? ICONE_FORMA_PAGAMENTO[forma] : 'payments';
  const corIcone = forma ? CLASSE_ICONE_FORMA_PAGAMENTO[forma] : 'text-orange-acao';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-steel-suave px-2 py-1 text-legenda font-medium text-texto-desenho">
      <Icone nome={icone} tamanho={16} className={corIcone} />
      <span>{texto}</span>
    </span>
  );
}

/** Botões da linha: efetivar (proposta) ou o próximo passo da documentação (venda). Sem permissão, nada. */
function Acao({ negociacao, podeOperar, avancandoVenda, aoEfetivar, aoAvancarDocumentacao }: PropsAcao & { negociacao: Negociacao }) {
  if (!podeOperar) return null;
  if (negociacao.idVenda === null) {
    return (
      <Botao
        tamanho="pequeno"
        icone="sell"
        onClick={() => aoEfetivar(negociacao)}
        aria-label={textoBotaoEfetivarLinha(negociacao.marca, negociacao.modelo, negociacao.nomeCliente)}
      >
        {GESTAO_VENDAS_BOTAO_EFETIVAR}
      </Botao>
    );
  }
  const proximo = negociacao.statusDocumentacao ? proximaDocumentacao(negociacao.statusDocumentacao) : null;
  if (proximo === null) return null;
  const idVenda = negociacao.idVenda;
  return (
    <Botao
      tamanho="pequeno"
      variante="contorno"
      icone="arrow_forward"
      carregando={avancandoVenda === idVenda}
      disabled={avancandoVenda !== null}
      aria-label={textoBotaoAvancarLinha(ROTULO_AVANCAR_DOCUMENTACAO[proximo], negociacao.marca, negociacao.modelo, negociacao.nomeCliente)}
      onClick={() => aoAvancarDocumentacao(negociacao, proximo)}
    >
      {ROTULO_AVANCAR_DOCUMENTACAO[proximo]}
    </Botao>
  );
}

/** "Ver detalhe" da equipe no lugar das ações de gravação: abre a janela de leitura; a célula do veículo descreve o botão. */
function VerDetalhe({ idDescricao, aoVer }: { idDescricao: string; aoVer: () => void }) {
  return (
    <Botao tamanho="pequeno" variante="contorno" icone="visibility" aria-describedby={idDescricao} onClick={aoVer}>
      {SINISTROS_VER_DETALHE}
    </Botao>
  );
}

/**
 * Negociações da página (desenho 17): tabela no computador e cartões no celular, com as mesmas informações. A etapa é o
 * indicador de 4 passos; a foto é a miniatura da capa; cada linha tem o menu de três pontos (N2) para quem opera. Fora do
 * desenho por decisão (M5): banco do financiamento, equipe do vendedor e o ícone de mensagem ao cliente.
 *
 * Na equipe da plataforma (só consulta), a coluna "Locadora" entra logo depois do veículo, e cada linha tem "Ver detalhe"
 * no lugar das ações e do menu.
 */
export function TabelaNegociacoes(props: TabelaNegociacoesProps) {
  const { itens, carregando, vazio, podeOperar, podeEditarVeiculo, aoEscolherItemMenu, somenteConsulta = false, consultaLocadora } = props;
  /** Um menu aberto por vez. A chave inclui a lista (tabela ou cartões), porque a mesma linha aparece nas duas. */
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  // Só segue aberto enquanto a linha dele está na lista atual (AJ2): se a linha sai (página, filtro, atualização), o estado
  // zera e o menu não reabre sozinho quando ela volta.
  const menuAbertoAgora = menuAbertoNaLista(menuAberto, itens);
  if (menuAbertoAgora !== menuAberto) setMenuAberto(menuAbertoAgora);
  const itensMenu = itensMenuNegociacao(podeOperar, podeEditarVeiculo);
  const mostraLocadora = consultaLocadora?.ativo === true;
  const opcoesLocadora = consultaLocadora?.ativo ? consultaLocadora.opcoes.data?.itens : undefined;

  /** Menu de três pontos de uma linha, na lista indicada. */
  function menuDaLinha(negociacao: Negociacao, lista: ListaNegociacoes) {
    const chave = chaveMenuNegociacao(lista, negociacao.idPropostaCompra);
    return (
      <MenuOperacionalVeiculo<ItemMenuNegociacao>
        placa={negociacao.placaVeiculo}
        rotuloBotao={textoBotaoMenuLinha(negociacao.marca, negociacao.modelo, negociacao.nomeCliente)}
        tituloMenu={textoMenuLinha(negociacao.marca, negociacao.modelo)}
        dica={GESTAO_VENDAS_MENU_DICA}
        tamanhoIcone={20}
        tamanhoBotao="compacto"
        menu={{ itens: itensMenu, frase: null }}
        aberto={menuAbertoAgora === chave}
        desabilitado={false}
        aoAlternar={() => setMenuAberto((atual) => (atual === chave ? null : chave))}
        aoFechar={() => setMenuAberto((atual) => (atual === chave ? null : atual))}
        aoEscolher={(item) => aoEscolherItemMenu(negociacao, item.chave)}
      />
    );
  }

  const colunasLocadora: ColunaTabela<Negociacao>[] = mostraLocadora
    ? [colunaLocadora<Negociacao>(locadoraDaNegociacao, opcoesLocadora)]
    : [];

  const colunas: readonly ColunaTabela<Negociacao>[] = [
    {
      chave: 'veiculo',
      titulo: GESTAO_VENDAS_COLUNA_VEICULO,
      renderizar: (n) => <Veiculo negociacao={n} id={somenteConsulta ? idCelulaVeiculo('tabela', n.idPropostaCompra) : undefined} />,
    },
    ...colunasLocadora,
    { chave: 'cliente', titulo: GESTAO_VENDAS_COLUNA_CLIENTE, renderizar: (n) => <Cliente negociacao={n} /> },
    { chave: 'vendedor', titulo: GESTAO_VENDAS_COLUNA_VENDEDOR, renderizar: (n) => <Vendedor negociacao={n} /> },
    { chave: 'valor', titulo: GESTAO_VENDAS_COLUNA_VALOR, renderizar: (n) => <Valor negociacao={n} /> },
    { chave: 'pagamento', titulo: GESTAO_VENDAS_COLUNA_PAGAMENTO, renderizar: (n) => <Pagamento negociacao={n} /> },
    {
      chave: 'etapa',
      titulo: GESTAO_VENDAS_COLUNA_ETAPA,
      classe: 'min-w-60',
      renderizar: (n) => <IndicadorEtapas etapa={n.etapa} />,
    },
    {
      chave: 'data',
      titulo: GESTAO_VENDAS_COLUNA_DATA,
      renderizar: (n) => <DataHora dataIso={n.dataProposta} />,
    },
    // Quem só lê (FINANCEIRO) não tem a coluna de ações: nem cabeçalho nem célula (M1). A equipe da plataforma tem a
    // coluna só para o "Ver detalhe".
    ...(podeOperar || somenteConsulta
      ? [
          {
            chave: 'acoes',
            titulo: GESTAO_VENDAS_COLUNA_ACOES,
            alinhamento: 'direita' as const,
            classe: 'relative',
            renderizar: (n: Negociacao) => (
              <span className="flex items-center justify-end gap-1">
                <Acao negociacao={n} {...props} />
                {somenteConsulta && (
                  <VerDetalhe idDescricao={idCelulaVeiculo('tabela', n.idPropostaCompra)} aoVer={() => aoEscolherItemMenu(n, 'detalhes')} />
                )}
                {podeOperar && menuDaLinha(n, 'tabela')}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <div className="hidden md:block [&_tbody_td]:text-texto-desenho [&_thead]:bg-steel-fundo [&_thead_th]:text-texto-apoio">
        <Tabela<Negociacao>
          colunas={colunas}
          dados={itens}
          obterChave={(n) => n.idPropostaCompra}
          legenda={GESTAO_VENDAS_LEGENDA_TABELA}
          carregando={carregando}
          vazio={vazio}
        />
      </div>
      <div className="md:hidden">
        {carregando ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <Esqueleto className="h-32 w-full" />
            <Esqueleto className="h-32 w-full" />
          </div>
        ) : itens.length === 0 ? (
          vazio
        ) : (
          <ul className="divide-y divide-borda" aria-label={GESTAO_VENDAS_LEGENDA_TABELA}>
            {itens.map((n) => (
              <li key={n.idPropostaCompra} className="flex flex-col gap-2 p-4">
                <Veiculo negociacao={n} id={somenteConsulta ? idCelulaVeiculo('cartoes', n.idPropostaCompra) : undefined} />
                {mostraLocadora && <LinhaLocadoraConsulta crua={locadoraDaNegociacao(n)} opcoes={opcoesLocadora} />}
                <Cliente negociacao={n} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Valor negociacao={n} />
                  <Pagamento negociacao={n} />
                </div>
                <IndicadorEtapas etapa={n.etapa} />
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <span className="flex flex-col gap-0.5">
                    <span className="text-legenda text-texto-apoio">{GESTAO_VENDAS_COLUNA_DATA}</span>
                    <DataHora dataIso={n.dataProposta} />
                  </span>
                  <span className="flex items-center gap-1">
                    <Acao negociacao={n} {...props} />
                    {somenteConsulta && (
                      <VerDetalhe idDescricao={idCelulaVeiculo('cartoes', n.idPropostaCompra)} aoVer={() => aoEscolherItemMenu(n, 'detalhes')} />
                    )}
                    {podeOperar && menuDaLinha(n, 'cartoes')}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
