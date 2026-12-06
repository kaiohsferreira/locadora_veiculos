import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Botao, EstadoErro, EstadoVazio, Icone, Paginacao, useAviso } from '@/components/ui';
import { TrilhaBackOffice } from '@/components/TrilhaBackOffice';
import { montarFiltroLocadora } from '@/features/consulta-plataforma/montarFiltroLocadora';
import { PARAMETRO_LOCADORA_CONSULTA, useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { CLASSES_ERRO } from '@/components/ui/estilosCampo';
import { CartoesResumoVendas } from '@/features/vendas/gestao/CartoesResumoVendas';
import { ConfirmarConclusaoTransferencia } from '@/features/vendas/gestao/ConfirmarConclusaoTransferencia';
import { JanelaDetalheNegociacao } from '@/features/vendas/gestao/JanelaDetalheNegociacao';
import { JanelaEfetivarVenda } from '@/features/vendas/gestao/JanelaEfetivarVenda';
import {
  ETAPAS,
  escreverFiltroNegociacoes,
  exigeConfirmacao,
  lerFiltroNegociacoes,
  negociacaoDaLista,
  OPCOES_LINHAS_POR_PAGINA,
  trimestreDoAno,
  type ChaveItemMenuNegociacao,
} from '@/features/vendas/gestao/regrasGestaoVendas';
import { TabelaNegociacoes } from '@/features/vendas/gestao/TabelaNegociacoes';
import {
  useAlterarDocumentacaoVenda,
  useEfetivarVenda,
  useNegociacoes,
  useResumoNegociacoes,
} from '@/features/vendas/hooks/useGestaoVendas';
import { podeCadastrarEditarVeiculo } from '@/features/frota/permissoes';
import { podeOperarVendas } from '@/features/vendas/permissoes';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  GESTAO_VENDAS_ERRO_LISTA,
  GESTAO_VENDAS_FILTRO_ETAPA,
  GESTAO_VENDAS_FILTRO_TODAS,
  GESTAO_VENDAS_LINHAS_POR_PAGINA,
  GESTAO_VENDAS_RODAPE_ITENS,
  GESTAO_VENDAS_SUBTITULO,
  GESTAO_VENDAS_SUCESSO_DOCUMENTACAO,
  GESTAO_VENDAS_SUCESSO_EFETIVAR,
  GESTAO_VENDAS_TITULO,
  GESTAO_VENDAS_TITULO_DOCUMENTO,
  GESTAO_VENDAS_TRILHA,
  GESTAO_VENDAS_VAZIO_FILTRO_TITULO,
  GESTAO_VENDAS_VAZIO_TEXTO,
  GESTAO_VENDAS_VAZIO_TITULO,
  GESTAO_VENDAS_VER_TODAS,
  ROTULO_ETAPA,
  rotuloEstoqueComercial,
  textoEstoqueComercial,
  textoSeloOperacional,
} from '@/lib/mensagensGestaoVendas';
import { caminhoEditarVeiculo } from '@/routes/caminhos';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { EfetivacaoVendaRequisicao, EtapaNegociacao, FiltroNegociacoes, Negociacao, StatusDocumentacaoVenda } from '@/types/gestaoVendas';

/** Id do aviso de erro do filtro "Locadora" (o select aponta para ele quando as opções falham). */
const ID_ERRO_FILTRO_LOCADORA = 'vendas-filtro-locadora-erro';

/** Seletor "Linhas por página" do rodapé. */
function LinhasPorPagina({ valor, aoMudar }: { valor: number; aoMudar: (linhas: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-corpo-denso text-texto-apoio">
      {GESTAO_VENDAS_LINHAS_POR_PAGINA}
      <select
        value={valor}
        onChange={(evento) => aoMudar(Number(evento.target.value))}
        className="h-8 rounded bg-branco px-2 text-corpo-denso text-texto-desenho focus:outline-none focus:ring-2 focus:ring-orange"
      >
        {OPCOES_LINHAS_POR_PAGINA.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Pílula "Status {locadora}: N unidades em estoque comercial", no meio do rodapé da tabela (N5). Só aparece em telas
 * largas (`xl`), como no desenho. O número vem do servidor: a página não mostra zero nem número de exemplo no lugar dele.
 */
function PilulaEstoque({ quantidade, nomeLocadora }: { quantidade: number; nomeLocadora: string | undefined }) {
  return (
    <div className="hidden items-center gap-1 rounded bg-steel-suave px-4 py-1 text-texto-desenho xl:flex">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-orange-acao" />
      <span className="text-corpo-denso font-medium">{rotuloEstoqueComercial(nomeLocadora)}</span>
      <span className="text-corpo-denso tabular-nums text-texto-apoio">{textoEstoqueComercial(quantidade)}</span>
    </div>
  );
}

/**
 * P6-FE-03 · Gestão de vendas e negociações (RF-29), no back office, desenho 17_back_office_vendas_e_negocia_es. Trilha,
 * título com o selo do trimestre, cartões em linha, filtro de etapa, tabela paginada no servidor com "Linhas por página" e
 * o estoque comercial no rodapé, efetivação da venda a partir da proposta (P6-BE-03) e avanço do estágio da documentação
 * (P6-BE-04). Cada linha tem o menu de três pontos (ver os detalhes, abrir o cadastro do veículo). Quem vê a tela: VENDEDOR,
 * ADMINISTRADOR e FINANCEIRO; quem efetiva, avança e abre o menu: VENDEDOR e ADMINISTRADOR (decisão M1, em
 * `features/vendas/permissoes.ts`).
 *
 * Fora do desenho por decisão do dono (M5), não por falta de dado: busca e filtros de vendedor, pagamento e mês; exportar
 * relatório; "Nova Venda / Proposta" (a venda nasce da proposta do cliente); cartão "Crédito Aprovado" e a meta do mês;
 * equipe do vendedor, WhatsApp e banco do financiamento.
 */
export default function GestaoVendasPagina() {
  useTituloDocumento(GESTAO_VENDAS_TITULO_DOCUMENTO);
  const aviso = useAviso();
  const navegar = useNavigate();
  const { usuario } = useAutenticacao();
  const { cargo, somenteConsulta } = usePermissoes();
  // A equipe da plataforma só lê: sem ações de gravação (o servidor também recusa), com "Ver detalhe" no lugar delas.
  const podeOperar = podeOperarVendas(cargo, somenteConsulta);
  /** Filtro "Locadora" da equipe da plataforma (`?locadora=ID`). Fora dela, `ativo` é falso e nada muda. */
  const consultaLocadora = useConsultaPlataforma();
  const filtroLocadora = montarFiltroLocadora(consultaLocadora);
  /** Locadora que vai para a API: só na visão da equipe (nulo = "Todas"); fora dela, `undefined` e a chamada é a de sempre. */
  const idLocadoraConsulta = consultaLocadora.ativo ? consultaLocadora.idLocadora : undefined;
  /**
   * Item "Veículo" do menu: quem edita abre o cadastro (Z8); os demais abrem o mesmo cadastro em modo leitura (lote 4).
   * O servidor confere as escritas de novo.
   */
  const podeEditarVeiculo = podeCadastrarEditarVeiculo(cargo);
  /** Trimestre pela data do navegador, lido uma vez ao abrir a tela: "Q4 Operacional" em 30/11/2026 (N3). */
  const [seloOperacional] = useState(() => textoSeloOperacional(trimestreDoAno(new Date())));
  const [parametros, setParametros] = useSearchParams();
  const chaveEndereco = parametros.toString();
  const filtro = useMemo(() => lerFiltroNegociacoes(new URLSearchParams(chaveEndereco)), [chaveEndereco]);

  const consulta = useNegociacoes(filtro, idLocadoraConsulta);
  const resumo = useResumoNegociacoes(idLocadoraConsulta);
  const efetivacao = useEfetivarVenda();
  const documentacao = useAlterarDocumentacaoVenda();

  const [emEfetivacao, setEmEfetivacao] = useState<Negociacao | null>(null);
  const [emConclusao, setEmConclusao] = useState<Negociacao | null>(null);
  /** Só o id da linha aberta na janela: a linha mostrada é sempre a da lista atual (AJ3). */
  const [idEmDetalhe, setIdEmDetalhe] = useState<number | null>(null);
  const [avancandoVenda, setAvancandoVenda] = useState<number | null>(null);
  // Os callbacks de erro são de quando o envio começou: a referência diz, no momento do erro, se a janela ainda está aberta.
  const janelaEfetivacaoAberta = useRef(false);
  const janelaConclusaoAberta = useRef(false);

  function irPara(novo: FiltroNegociacoes) {
    const busca = escreverFiltroNegociacoes(novo);
    // Na visão da equipe, a locadora escolhida segue no endereço ao mudar a etapa ou a página (nulo = "Todas", fora da conta).
    if (consultaLocadora.idLocadora !== null) busca.set(PARAMETRO_LOCADORA_CONSULTA, String(consultaLocadora.idLocadora));
    setParametros(busca);
  }

  function mudarEtapa(valor: string) {
    const etapa = valor === '' ? undefined : (valor as EtapaNegociacao);
    irPara({ pagina: 1, tamanhoPagina: filtro.tamanhoPagina, etapa });
  }

  function abrirEfetivacao(negociacao: Negociacao) {
    efetivacao.reset();
    janelaEfetivacaoAberta.current = true;
    setEmEfetivacao(negociacao);
  }

  function fecharEfetivacao() {
    janelaEfetivacaoAberta.current = false;
    setEmEfetivacao(null);
  }

  function confirmarEfetivacao(requisicao: EfetivacaoVendaRequisicao) {
    efetivacao.mutate(requisicao, {
      onSuccess: () => {
        fecharEfetivacao();
        aviso.sucesso(GESTAO_VENDAS_SUCESSO_EFETIVAR);
      },
      onError: (erro) => {
        if (!janelaEfetivacaoAberta.current) aviso.erro(obterMensagemErro(erro));
      },
    });
  }

  function fecharConclusao() {
    janelaConclusaoAberta.current = false;
    setEmConclusao(null);
  }

  function confirmarConclusao() {
    const venda = emConclusao;
    if (venda === null || venda.idVenda === null) return;
    documentacao.mutate(
      { idVenda: venda.idVenda, statusDocumentacao: 'CONCLUIDA' },
      {
        onSuccess: () => {
          fecharConclusao();
          aviso.sucesso(GESTAO_VENDAS_SUCESSO_DOCUMENTACAO);
        },
        onError: (erro) => {
          if (!janelaConclusaoAberta.current) aviso.erro(obterMensagemErro(erro));
        },
      },
    );
  }

  /** Avança um passo da documentação. Concluir pede confirmação antes (M6): a gravação sai só depois dela. */
  function avancarDocumentacao(negociacao: Negociacao, proximo: Exclude<StatusDocumentacaoVenda, 'PENDENTE'>) {
    if (negociacao.idVenda === null) return;
    if (exigeConfirmacao(proximo)) {
      documentacao.reset();
      janelaConclusaoAberta.current = true;
      setEmConclusao(negociacao);
      return;
    }
    const idVenda = negociacao.idVenda;
    setAvancandoVenda(idVenda);
    documentacao.mutate(
      { idVenda, statusDocumentacao: proximo },
      {
        onSuccess: () => aviso.sucesso(GESTAO_VENDAS_SUCESSO_DOCUMENTACAO),
        onError: (erro) => {
          aviso.erro(obterMensagemErro(erro));
        },
        onSettled: () => setAvancandoVenda(null),
      },
    );
  }

  /** Item do menu de três pontos: os detalhes abrem a janela de leitura; o veículo vai ao cadastro dele na frota (N2). */
  function escolherItemMenu(negociacao: Negociacao, chave: ChaveItemMenuNegociacao) {
    if (chave === 'detalhes') {
      setIdEmDetalhe(negociacao.idPropostaCompra);
      return;
    }
    navegar(caminhoEditarVeiculo(negociacao.idVeiculo));
  }

  const dados = consulta.data;
  // A janela segue a linha da lista atual; se ela saiu (página, filtro, atualização), a janela fecha e o id zera (AJ3).
  const emDetalhe = negociacaoDaLista(dados?.itens ?? [], idEmDetalhe);
  if (idEmDetalhe !== null && emDetalhe === null) setIdEmDetalhe(null);
  // O estoque do rodapé segue o número do servidor, como os cartões seguem o resumo: sem número, o bloco não existe (AJ7).
  const veiculosAVenda = resumo.data?.veiculosAVenda;
  // Na equipe, o rodapé mostra a locadora escolhida (ou nenhuma, em "Todas"), nunca o nome da operadora da sessão.
  const nomeEstoque = consultaLocadora.ativo
    ? consultaLocadora.opcoes.data?.itens.find((item) => item.idLocadora === consultaLocadora.idLocadora)?.nomeFantasia
    : usuario?.empresaNomeFantasia;
  const vazio =
    filtro.etapa === undefined ? (
      <EstadoVazio icone="sell" titulo={GESTAO_VENDAS_VAZIO_TITULO} descricao={GESTAO_VENDAS_VAZIO_TEXTO} />
    ) : (
      <EstadoVazio
        icone="search_off"
        titulo={GESTAO_VENDAS_VAZIO_FILTRO_TITULO}
        acao={
          <Botao variante="contorno" onClick={() => mudarEtapa('')}>
            {GESTAO_VENDAS_VER_TODAS}
          </Botao>
        }
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <TrilhaBackOffice itens={GESTAO_VENDAS_TRILHA} tom="acao" />
        <div className="flex items-baseline gap-2">
          <h1 className="text-titulo-documentos text-texto-desenho">{GESTAO_VENDAS_TITULO}</h1>
          <span className="rounded bg-steel-suave px-1 py-0.5 text-rotulo text-venda-selo-operacional">{seloOperacional}</span>
        </div>
        <p className="max-w-2xl text-corpo-denso text-texto-apoio">{GESTAO_VENDAS_SUBTITULO}</p>
      </header>

      <CartoesResumoVendas resumo={resumo.data} carregando={resumo.isPending} erro={resumo.isError && resumo.data === undefined} />

      <section className="flex flex-wrap items-start gap-4 rounded-cartao bg-branco p-4 shadow-cartao">
        <div className="relative w-full sm:w-72">
          <select
            aria-label={GESTAO_VENDAS_FILTRO_ETAPA}
            value={filtro.etapa ?? ''}
            onChange={(evento) => mudarEtapa(evento.target.value)}
            className="h-10 w-full cursor-pointer appearance-none rounded-lg bg-steel-fundo pl-4 pr-9 text-corpo-denso text-texto-desenho focus:outline-none focus:ring-2 focus:ring-orange"
          >
            <option value="">{GESTAO_VENDAS_FILTRO_TODAS}</option>
            {ETAPAS.map((etapa) => (
              <option key={etapa} value={etapa}>
                {ROTULO_ETAPA[etapa]}
              </option>
            ))}
          </select>
          <Icone nome="expand_more" tamanho={20} className="pointer-events-none absolute right-2.5 top-2.5 text-texto-apoio" />
        </div>
        {filtroLocadora.visivel && (
          <div className="relative w-full sm:w-72">
            <select
              aria-label={filtroLocadora.rotulo}
              value={filtroLocadora.valor}
              onChange={(evento) => filtroLocadora.aoMudar(evento.target.value)}
              aria-describedby={filtroLocadora.erro ? ID_ERRO_FILTRO_LOCADORA : undefined}
              className="h-10 w-full cursor-pointer appearance-none rounded-lg bg-steel-fundo pl-4 pr-9 text-corpo-denso text-texto-desenho focus:outline-none focus:ring-2 focus:ring-orange"
            >
              <option value="">{filtroLocadora.opcaoTodas}</option>
              {filtroLocadora.opcoes.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>
                  {opcao.rotulo}
                </option>
              ))}
            </select>
            <Icone nome="expand_more" tamanho={20} className="pointer-events-none absolute right-2.5 top-2.5 text-texto-apoio" />
            {filtroLocadora.erro && (
              <p id={ID_ERRO_FILTRO_LOCADORA} role="alert" className={CLASSES_ERRO}>
                <Icone nome="error" tamanho={14} />
                {filtroLocadora.erro}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-cartao bg-branco shadow-cartao">
        {consulta.isError && !dados ? (
          <EstadoErro
            titulo={GESTAO_VENDAS_ERRO_LISTA}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <>
            <div className={consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <TabelaNegociacoes
                itens={dados?.itens ?? []}
                carregando={consulta.isPending}
                vazio={vazio}
                avancandoVenda={avancandoVenda}
                podeOperar={podeOperar}
                podeEditarVeiculo={podeEditarVeiculo}
                aoEfetivar={abrirEfetivacao}
                aoAvancarDocumentacao={avancarDocumentacao}
                aoEscolherItemMenu={escolherItemMenu}
                somenteConsulta={somenteConsulta}
                consultaLocadora={consultaLocadora}
              />
            </div>
            {dados && dados.total > 0 && (
              <div className="border-t border-borda bg-steel-fundo">
                <Paginacao
                  pagina={dados.pagina}
                  tamanhoPagina={dados.tamanhoPagina}
                  total={dados.total}
                  aoMudarPagina={(pagina) => irPara({ ...filtro, pagina })}
                  desabilitada={consulta.isFetching}
                  rotuloItens={GESTAO_VENDAS_RODAPE_ITENS}
                  centro={
                    veiculosAVenda === undefined ? undefined : (
                      <PilulaEstoque quantidade={veiculosAVenda} nomeLocadora={nomeEstoque} />
                    )
                  }
                  complemento={
                    <LinhasPorPagina valor={filtro.tamanhoPagina} aoMudar={(linhas) => irPara({ ...filtro, pagina: 1, tamanhoPagina: linhas })} />
                  }
                />
              </div>
            )}
          </>
        )}
      </section>

      <JanelaEfetivarVenda
        negociacao={emEfetivacao}
        enviando={efetivacao.isPending}
        erro={efetivacao.error}
        aoFechar={fecharEfetivacao}
        aoConfirmar={confirmarEfetivacao}
      />
      <JanelaDetalheNegociacao negociacao={emDetalhe} aoFechar={() => setIdEmDetalhe(null)} consultaLocadora={consultaLocadora} />
      <ConfirmarConclusaoTransferencia
        negociacao={emConclusao}
        enviando={documentacao.isPending}
        erro={documentacao.error}
        aoConfirmar={confirmarConclusao}
        aoFechar={fecharConclusao}
      />
    </div>
  );
}
