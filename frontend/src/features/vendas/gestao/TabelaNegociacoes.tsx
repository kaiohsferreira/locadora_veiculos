import { useState, type ReactNode } from 'react';
import { Botao, Esqueleto, Icone, Placa, Tabela, type ColunaTabela } from '@/components/ui';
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
  GESTAO_VENDAS_VER_DETALHE,
  ROTULO_AVANCAR_DOCUMENTACAO,
  ROTULO_FORMA_PAGAMENTO,
  textoBotaoAvancarLinha,
  textoBotaoEfetivarLinha,
  textoBotaoMenuLinha,
  textoEntrada,
  textoMenuLinha,
  textoParcelas,
} from '@/lib/mensagensGestaoVendas';
import type { Negociacao, StatusDocumentacaoVenda } from '@/types/gestaoVendas';
import { IndicadorEtapas } from './IndicadorEtapas';
import {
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

/** Tamanho dos botões da linha: 40 px na tabela (alvo de linha de tabela); 44 px nos cartões do celular (alvo de toque). */
type TamanhoAcao = 'pequeno' | 'medio';

/** Id da célula do veículo, que descreve o botão "Ver detalhe" da mesma linha (uma por lista: tabela e cartões). */
function idCelulaVeiculo(lista: ListaNegociacoes, idPropostaCompra: number): string {
  return `venda-veiculo-${lista}-${idPropostaCompra}`;
}

/** Foto de capa (miniatura decorativa, 72 x 50 do protótipo), placa, nome e ano e cor. */
function Veiculo({ negociacao, id }: { negociacao: Negociacao; id?: string }) {
  const nome = `${negociacao.marca} ${negociacao.modelo}`;
  const detalhes = [textoAnos(negociacao.anoFabricacao, negociacao.anoModelo), negociacao.cor].filter(Boolean).join(', ');
  return (
    <span id={id} className="flex items-center gap-3">
      {/* Miniatura decorativa: o nome do veículo está ao lado, então a foto não repete o texto (alt vazio). */}
      <FotoCapaVeiculoVenda veiculo={negociacao} compacta alt="" className="h-[50px] w-[72px] shrink-0 rounded-controle" tamanhoIcone={24} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="max-w-60 truncate font-semibold text-preto" title={nome}>
          {nome}
        </span>
        <span className="flex flex-wrap items-center gap-2 text-corpo-denso text-texto-secundario">
          <Placa placa={formatarPlaca(negociacao.placaVeiculo)} />
          {detalhes}
        </span>
        {negociacao.erroFotoCapa && (
          <span className="flex items-center gap-1 text-corpo-denso font-semibold text-erro-texto">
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
      <span className="font-medium text-apoio-leitura text-preto">{negociacao.nomeCliente}</span>
      <span className="text-corpo-denso tabular-nums text-texto-secundario">
        {GESTAO_VENDAS_ROTULO_CPF} {negociacao.cpfClienteMascarado}
      </span>
    </span>
  );
}

function Vendedor({ negociacao }: { negociacao: Negociacao }) {
  return negociacao.nomeVendedor ? (
    <span className="text-apoio-leitura text-preto">{negociacao.nomeVendedor}</span>
  ) : (
    <span className="text-apoio-leitura text-texto-secundario">{GESTAO_VENDAS_SEM_VENDEDOR}</span>
  );
}

/** Valor da venda em negrito, e embaixo a entrada quando há. */
function Valor({ negociacao }: { negociacao: Negociacao }) {
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap font-bold tabular-nums text-preto">{negociacao.valorVendaStr}</span>
      {negociacao.valorEntrada > 0 && (
        <span className="whitespace-nowrap text-corpo-denso tabular-nums text-texto-secundario">{textoEntrada(negociacao.valorEntradaStr)}</span>
      )}
    </span>
  );
}

/** Data da proposta: a data em cima e a hora embaixo, pelos formatadores, a partir do instante ISO do servidor. */
function DataHora({ dataIso }: { dataIso: string }) {
  return (
    <span className="flex flex-col whitespace-nowrap tabular-nums">
      <span className="text-corpo-denso text-preto">{formatarData(dataIso)}</span>
      <span className="text-corpo-denso text-texto-secundario">{formatarHora(dataIso)}</span>
    </span>
  );
}

/** Pagamento como texto: a forma da venda ou, antes da venda, as parcelas da proposta. */
function Pagamento({ negociacao }: { negociacao: Negociacao }) {
  const forma = negociacao.formaPagamento;
  const texto = forma ? ROTULO_FORMA_PAGAMENTO[forma] : textoParcelas(negociacao.numeroParcelas, negociacao.valorParcelaStr);
  return <span className="whitespace-nowrap text-apoio-leitura text-preto">{texto}</span>;
}

/** Botões da linha: efetivar (proposta) ou o próximo passo da documentação (venda). Sem permissão, nada. */
function Acao({
  negociacao,
  podeOperar,
  avancandoVenda,
  aoEfetivar,
  aoAvancarDocumentacao,
  tamanho = 'pequeno',
}: PropsAcao & { negociacao: Negociacao; tamanho?: TamanhoAcao }) {
  if (!podeOperar) return null;
  if (negociacao.idVenda === null) {
    return (
      <Botao
        tamanho={tamanho}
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
      tamanho={tamanho}
      variante="contorno"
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
function VerDetalhe({ idDescricao, aoVer, tamanho = 'pequeno' }: { idDescricao: string; aoVer: () => void; tamanho?: TamanhoAcao }) {
  return (
    <Botao tamanho={tamanho} variante="contorno" aria-describedby={idDescricao} onClick={aoVer}>
      {GESTAO_VENDAS_VER_DETALHE}
    </Botao>
  );
}

/**
 * Negociações da página (protótipo BoVendas): tabela no computador e cartões no celular, com as mesmas informações. A etapa
 * é a barra de quatro segmentos com a frase de apoio; a miniatura é a capa do veículo; cada linha tem o menu de três pontos
 * (N2) para quem opera, e a ação principal fica na própria linha. A data da proposta segue como coluna (o protótipo não a
 * desenha). Fora do desenho por decisão (M5): banco do financiamento, equipe do vendedor e o ícone de mensagem ao cliente.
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
    // Tabela: o gatilho do componente da frota no tamanho padrão (40 px, alvo de linha de tabela). Cartões do celular: 44 px
    // (alvo de toque), com uma variante de filho no próprio envoltório, sem editar o componente da frota.
    return (
      <span className={lista === 'cartoes' ? 'inline-flex [&>button]:h-11 [&>button]:w-11' : 'inline-flex'}>
        <MenuOperacionalVeiculo<ItemMenuNegociacao>
          placa={negociacao.placaVeiculo}
          rotuloBotao={textoBotaoMenuLinha(negociacao.marca, negociacao.modelo, negociacao.nomeCliente)}
          tituloMenu={textoMenuLinha(negociacao.marca, negociacao.modelo)}
          dica={GESTAO_VENDAS_MENU_DICA}
          tamanhoIcone={20}
          tamanhoBotao="padrao"
          menu={{ itens: itensMenu, frase: null }}
          aberto={menuAbertoAgora === chave}
          desabilitado={false}
          aoAlternar={() => setMenuAberto((atual) => (atual === chave ? null : chave))}
          aoFechar={() => setMenuAberto((atual) => (atual === chave ? null : atual))}
          aoEscolher={(item) => aoEscolherItemMenu(negociacao, item.chave)}
        />
      </span>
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
            classe: 'relative whitespace-nowrap',
            renderizar: (n: Negociacao) => (
              <span className="flex items-center justify-end gap-2">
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
      <div className="hidden md:block">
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
          <div className="flex flex-col gap-3 py-4" aria-busy="true">
            <Esqueleto className="h-32 w-full" />
            <Esqueleto className="h-32 w-full" />
          </div>
        ) : itens.length === 0 ? (
          vazio
        ) : (
          <ul className="divide-y divide-linha" aria-label={GESTAO_VENDAS_LEGENDA_TABELA}>
            {itens.map((n) => (
              <li key={n.idPropostaCompra} className="flex flex-col gap-3 py-4">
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
                    <span className="text-corpo-denso text-texto-secundario">{GESTAO_VENDAS_COLUNA_DATA}</span>
                    <DataHora dataIso={n.dataProposta} />
                  </span>
                  <span className="flex items-center gap-2">
                    <Acao negociacao={n} {...props} tamanho="medio" />
                    {somenteConsulta && (
                      <VerDetalhe
                        idDescricao={idCelulaVeiculo('cartoes', n.idPropostaCompra)}
                        aoVer={() => aoEscolherItemMenu(n, 'detalhes')}
                        tamanho="medio"
                      />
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
