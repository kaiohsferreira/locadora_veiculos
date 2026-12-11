import { useEffect, useRef, useState } from 'react';
import { Link, generatePath, useParams } from 'react-router-dom';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { Botao, BotaoLink, BarraAcoesFixa, EstadoErro, ListaChaveValor, Paginacao, useAviso } from '@/components/ui';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { podeEmitirContratoLocacao } from '@/features/locacoes/contrato/permissoesContrato';
import { obterMensagemErro } from '@/lib/erros';
import { formatarMoeda, formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_VISTORIA as M } from '@/lib/mensagensVistoria';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import { MENSAGEM_FOTOS_ENVIADA } from '@/lib/mensagensFotosVeiculo';
import { ErroApi } from '@/types/api';
import {
  MENSAGEM_AVARIA_ADICIONAR,
  MENSAGEM_AVARIA_CARREGANDO,
  MENSAGEM_AVARIA_ENVIO_PARCIAL,
  MENSAGEM_AVARIA_ERRO_LISTA,
  MENSAGEM_AVARIA_FOTO_PENDENTE,
  MENSAGEM_AVARIA_TOTAL,
  MENSAGEM_AVARIA_PAGINA_CARREGANDO,
  MENSAGEM_AVARIA_PAGINA_ERRO,
  MENSAGEM_AVARIA_PAGINA_ITENS,
  MENSAGEM_AVARIA_MAPEADAS_SEM_CONTAGEM,
  MENSAGEM_AVARIA_TOTAL_INDISPONIVEL,
  MENSAGEM_VISTORIA_AVANCAR,
  MENSAGEM_VISTORIA_MIGALHA,
  MENSAGEM_VISTORIA_ODOMETRO_TITULO,
  MENSAGEM_VISTORIA_REGISTRAR,
  MENSAGEM_VISTORIA_TITULO,
  MENSAGEM_VISTORIA_VOLTAR,
  mensagemAvariasMapeadas,
  mensagemProgressoAvarias,
  mensagemSubtituloVistoria,
} from '@/lib/mensagensVistoriaAvarias';
import { CAMINHOS } from '@/routes/caminhos';
import { useVistoriaEntrada } from '../hooks/useVistoriaEntrada';
import { lerIdLocacao } from '../vistoria/validacaoVistoria';
import type { CamposAvariaNormalizados } from '../vistoria/validacaoAvaria';
import { linhasDaPaginaAvarias, numerarAvarias, temMarcadorParaRedefinir, totalEstimado, type LinhaAvaria } from '../vistoria/avariasVistoria';
import { DiagramaAvarias, type MarcacaoDiagrama, type MarcadorDiagrama } from '../vistoria/DiagramaAvarias';
import { FormularioAvaria } from '../vistoria/FormularioAvaria';
import { GradeFotosAvarias, ListaAvarias } from '../vistoria/ListaAvarias';
import { modeloLinhaAvaria } from '../vistoria/modeloLinhaAvaria';
import { TrilhaVistoria } from '../vistoria/TrilhaVistoria';
import { FormularioOdometro, LeituraOdometro } from '../vistoria/CartaoOdometroCombustivel';
import { useAvariasPaginadasVistoria, useAvariasVistoria, useEnvioAvarias, useVeiculoDaVistoria } from '../vistoria/useAvariasVistoria';

/** Id do formulário de odômetro: o botão de registrar fica no rodapé fixo, fora do cartão. */
const ID_FORMULARIO_ODOMETRO = 'formulario-entrada-vistoria';

/** Número, nome e valor de cada linha no formato do diagrama (posição vem do servidor ou do clique, por linha). */
function marcadorDaLinha(linha: LinhaAvaria): MarcadorDiagrama {
  const modelo = modeloLinhaAvaria(linha);
  const posX = linha.local !== null ? (linha.local.dados.posX === null ? null : Number(linha.local.dados.posX)) : (linha.avaria?.posX ?? null);
  const posY = linha.local !== null ? (linha.local.dados.posY === null ? null : Number(linha.local.dados.posY)) : (linha.avaria?.posY ?? null);
  return { numero: linha.numero, angulo: modelo.angulo, posX, posY, descricao: modelo.descricao, gravidade: modelo.gravidade };
}

/**
 * Vistoria de entrada com avarias (protótipo BoVistoria.html, P4-FE-02). Sem vistoria, a tela monta o mapa, a lista e o
 * formulário de odômetro; ao registrar, a vistoria é gravada e depois cada avaria com a sua foto. Com a vistoria registrada,
 * a tela vira leitura e mostra as avarias pela rota de listagem.
 */
export default function VistoriaAvariasPagina() {
  const { locacaoId } = useParams<'locacaoId'>();
  const id = lerIdLocacao(locacaoId);
  // A mudança de locação descarta juntos formulário, fotos, marcações, envio e refs da anterior.
  return <ConteudoVistoriaAvarias key={id} id={id} />;
}

interface ConteudoVistoriaAvariasProps {
  id: number | null;
}

function ConteudoVistoriaAvarias({ id }: ConteudoVistoriaAvariasProps) {
  const montada = useRef(false);
  useEffect(() => {
    montada.current = true;
    return () => { montada.current = false; };
  }, []);
  const consulta = useVistoriaEntrada(id);
  const usuario = useAutenticacao().usuario;
  const { cargo, somenteConsulta } = usePermissoes();
  const aviso = useAviso();
  useTituloDocumento(M.titulo);

  const contexto = consulta.data;
  const vistoria = contexto?.vistoria ?? null;
  const idVistoria = vistoria?.idVistoria ?? null;
  // Equipe da plataforma sem vistoria: a área de registro (mapa, avarias, odômetro e fotos) não aparece, só o cabeçalho.
  const areaDeRegistroOculta = somenteConsulta && vistoria === null;
  // Sem entrada registrada, o vistoriador é quem está logado; com a entrada, é quem a registrou (operadorStr). Sem nome, a caixa não aparece.
  // Equipe da plataforma sem vistoria: quem está logado não é o vistoriador, então a caixa não aparece.
  const nomeVistoriador: string | null = vistoria !== null
    ? (vistoria.operadorStr ?? null)
    : (somenteConsulta ? null : (usuario?.nome ?? null));
  const avarias = useAvariasVistoria(idVistoria);
  const avariasPaginadas = useAvariasPaginadasVistoria(idVistoria);
  const snapshotRevalidado = useRef<string | null>(null);
  const veiculo = useVeiculoDaVistoria(contexto?.locacao.idVeiculo ?? null);
  const envio = useEnvioAvarias();
  const [marcacao, setMarcacao] = useState<MarcacaoDiagrama | null>(null);
  const [formularioAberto, setFormularioAberto] = useState(false);
  // Enquanto a vistoria é gravada, o mapa e a adição de avaria ficam travados (nada entra no meio do registro).
  const [registrando, setRegistrando] = useState(false);

  // Erro na lista da vistoria registrada: com lista em cache, mostra a lista e o erro; sem nada carregado, só o erro.
  const erroNaLista = vistoria !== null && avarias.isError;
  const snapshotDisponivel = vistoria === null || avarias.data !== undefined;
  const linhas = numerarAvarias(avarias.data ?? [], envio.locais);
  const pagina = avariasPaginadas.data;
  const linhasVisiveis = vistoria === null ? linhas : linhasDaPaginaAvarias(
    linhas, pagina?.itens ?? [], avariasPaginadas.pagina, avariasPaginadas.tamanhoPagina, pagina?.total ?? avarias.data?.length ?? 0,
  );
  const paginaPronta = vistoria === null || (!avariasPaginadas.isError && !avariasPaginadas.isPending && pagina !== undefined);
  const mostrarLinhas = paginaPronta || linhasVisiveis.length > 0;
  const faltaNoSnapshot = pagina?.itens.some((item) => !avarias.data?.some((gravada) => gravada.idAvaria === item.idAvaria)) ?? false;
  // Cada versão da página pode solicitar só uma revalidação: não fazer loop se o snapshot falhar.
  const versaoPagina = pagina ? JSON.stringify([idVistoria, pagina.pagina, avariasPaginadas.dataUpdatedAt, pagina.itens.map((item) => item.idAvaria)]) : null;
  const buscandoSnapshot = avarias.isFetching;
  const revalidarSnapshot = avarias.refetch;
  useEffect(() => {
    if (faltaNoSnapshot && versaoPagina !== null && snapshotRevalidado.current !== versaoPagina && !buscandoSnapshot) {
      snapshotRevalidado.current = versaoPagina;
      void revalidarSnapshot();
    }
  }, [faltaNoSnapshot, versaoPagina, buscandoSnapshot, revalidarSnapshot]);
  const marcadores = linhas.map(marcadorDaLinha);
  const modelos = linhas.map(modeloLinhaAvaria);
  const total = totalEstimado(modelos.map((modelo) => modelo.valorEstimado));

  function abrirFormulario(nova: MarcacaoDiagrama | null): void {
    setMarcacao(nova === null ? null : { ...nova });
    setFormularioAberto(true);
  }

  function aoAdicionarAvaria(campos: CamposAvariaNormalizados, foto: File): void {
    envio.adicionar({ ...campos, foto });
    setFormularioAberto(false);
    setMarcacao(null);
  }

  /** Chamado pelo formulário depois de a vistoria ser gravada: envia cada avaria local com a sua foto. */
  async function aoRegistrarVistoria(idRegistrado: number): Promise<void> {
    if (!montada.current) return;
    await envio.enviarPendentes(idRegistrado);
  }

  /**
   * Registro recusado com 409: relê a entrada. Se ela já existe, as avarias locais que não foram enviadas viram erro, com
   * "Tentar de novo" e o aviso de envio parcial. Nada é enviado sem o clique do usuário.
   */
  async function aoRegistroRecusado(): Promise<void> {
    if (!montada.current) return;
    const atual = await consulta.refetch();
    if (montada.current && atual.data?.vistoria) envio.marcarNaoEnviadas();
  }

  async function aoTentarDeNovo(chave: number): Promise<void> {
    if (idVistoria === null) return;
    await envio.tentarDeNovo(idVistoria, chave);
  }

  async function aoEnviarFotoGravada(idAvaria: number, arquivo: File): Promise<void> {
    if (idVistoria === null) return;
    try {
      await envio.substituirFotoGravada(idVistoria, idAvaria, arquivo);
      if (!montada.current) return;
      aviso.sucesso(MENSAGEM_FOTOS_ENVIADA);
    } catch (erro: unknown) {
      if (!montada.current) return;
      // 502 do PUT: a avaria continua gravada e falta a foto. O texto aprovado diz isso; o do servidor não aparece.
      const falhaDaFoto = erro instanceof ErroApi && erro.status === 502;
      aviso.erro(falhaDaFoto ? MENSAGEM_AVARIA_FOTO_PENDENTE : obterMensagemErro(erro));
    }
  }

  // Frase de apoio do título: só com os dados que já chegaram (veículo e vistoriador podem vir depois ou não existir).
  const descricaoCabecalho = contexto
    ? mensagemSubtituloVistoria({
      idLocacao: contexto.locacao.idLocacao,
      veiculo: veiculo.data ? `${veiculo.data.marca} ${veiculo.data.modelo}` : null,
      placa: veiculo.data ? formatarPlaca(veiculo.data.placa) : null,
      vistoriador: nomeVistoriador,
    })
    : undefined;

  return (
    <ConteudoBackOffice>
      <nav aria-label={MENSAGENS_RETIRADA.trilhaRotulo} className="flex flex-wrap items-center gap-2 text-corpo-denso text-texto-secundario">
        <Link to={CAMINHOS.locacoes} className="inline-flex min-h-11 items-center hover:text-preto">{MENSAGENS_RETIRADA.trilhaLocacoes}</Link>
        <span aria-hidden="true">/</span>
        <span>{MENSAGENS_RETIRADA.trilhaDespacho}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-semibold text-preto">{MENSAGEM_VISTORIA_MIGALHA}</span>
      </nav>

      <CabecalhoPaginaBackOffice
        titulo={MENSAGEM_VISTORIA_TITULO}
        descricao={descricaoCabecalho}
        acoes={<TrilhaVistoria vistoriaRegistrada={vistoria !== null} />}
      />

      {id === null ? <EstadoErro mensagem={M.idInvalido} />
        : consulta.isPending ? <CarregandoPagina />
        : consulta.isError ? <EstadoErro mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={() => { void consulta.refetch(); }} tentando={consulta.isFetching} />
        : contexto && (
          <>
            {!areaDeRegistroOculta && (
              <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_theme(spacing.coluna-lateral-backoffice)] lg:gap-10">
                <div className="flex min-w-0 flex-col gap-7">
                  {snapshotDisponivel ? <DiagramaAvarias
                    avarias={marcadores}
                    somenteLeitura={vistoria !== null || registrando}
                    aoMarcar={(nova) => abrirFormulario(nova)}
                    aoRedefinir={envio.redefinir}
                    podeRedefinir={temMarcadorParaRedefinir(envio.locais)}
                  /> : erroNaLista ? (
                    <EstadoErro mensagem={MENSAGEM_AVARIA_ERRO_LISTA} aoTentarNovamente={() => { void avarias.refetch(); }} tentando={avarias.isFetching} />
                  ) : <output className="text-corpo-denso text-texto-secundario">{MENSAGEM_AVARIA_CARREGANDO}</output>}

                  <section aria-labelledby="titulo-odometro-vistoria" className="flex flex-col gap-4 border-t border-linha pt-6">
                    {/* Só leitor de tela: o protótipo mostra os campos sem título; a seção continua nomeada. */}
                    <h3 id="titulo-odometro-vistoria" className="sr-only">{MENSAGEM_VISTORIA_ODOMETRO_TITULO}</h3>
                    {vistoria ? (
                      <LeituraOdometro vistoria={vistoria} kmSaida={contexto.locacao.kmSaida} />
                    ) : (
                      <FormularioOdometro
                        idLocacao={id}
                        kmSaida={contexto.locacao.kmSaida}
                        formId={ID_FORMULARIO_ODOMETRO}
                        aoRegistrada={aoRegistrarVistoria}
                        aoRegistroRecusado={aoRegistroRecusado}
                        aoRegistrando={setRegistrando}
                        atualizando={consulta.isFetching}
                      />
                    )}
                  </section>
                </div>

                <div className="flex min-w-0 flex-col gap-7">
                  <section aria-labelledby="titulo-avarias-mapeadas" className="flex flex-col gap-4 rounded-painel border border-linha p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 id="titulo-avarias-mapeadas" className="text-titulo-secao text-preto">
                        {snapshotDisponivel ? mensagemAvariasMapeadas(linhas.length) : MENSAGEM_AVARIA_MAPEADAS_SEM_CONTAGEM}
                      </h2>
                      {vistoria === null && (
                        <Botao type="button" variante="secundario" tamanho="pequeno" icone="add" disabled={registrando} onClick={() => abrirFormulario(null)}>
                          {MENSAGEM_AVARIA_ADICIONAR}
                        </Botao>
                      )}
                    </div>
                    <div className="flex flex-col gap-4">
                      {vistoria === null && formularioAberto && (
                        <FormularioAvaria
                          marcacao={marcacao}
                          aoAdicionar={aoAdicionarAvaria}
                          aoCancelar={() => {
                            setFormularioAberto(false);
                            setMarcacao(null);
                          }}
                        />
                      )}
                      {vistoria !== null && avarias.isPending && <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_AVARIA_CARREGANDO}</p>}
                      {erroNaLista && (
                        <EstadoErro mensagem={MENSAGEM_AVARIA_ERRO_LISTA} aoTentarNovamente={() => { void avarias.refetch(); }} tentando={avarias.isFetching} />
                      )}
                      {vistoria !== null && avariasPaginadas.isPending && (
                        <output className="text-corpo-denso text-texto-secundario">{MENSAGEM_AVARIA_PAGINA_CARREGANDO}</output>
                      )}
                      {vistoria !== null && avariasPaginadas.isError && (
                        <EstadoErro mensagem={MENSAGEM_AVARIA_PAGINA_ERRO} aoTentarNovamente={() => { void avariasPaginadas.refetch(); }} tentando={avariasPaginadas.isFetching} />
                      )}
                      {mostrarLinhas && (
                        <ListaAvarias linhas={linhasVisiveis} somenteLeitura={vistoria !== null} enviando={envio.enviando} aoTentarDeNovo={(chave) => { void aoTentarDeNovo(chave); }} />
                      )}
                      {vistoria !== null && paginaPronta && pagina && (
                        <Paginacao pagina={pagina.pagina} tamanhoPagina={pagina.tamanhoPagina} total={pagina.total}
                          aoMudarPagina={avariasPaginadas.aoMudarPagina} desabilitada={avariasPaginadas.isFetching || envio.enviando} rotuloItens={MENSAGEM_AVARIA_PAGINA_ITENS} />
                      )}
                      {envio.progresso !== null && envio.progresso.total > 0 && (
                        <output className="block text-corpo-denso text-texto-secundario">
                          {mensagemProgressoAvarias(envio.progresso.enviadas, envio.progresso.total)}
                        </output>
                      )}
                      {envio.falhou && <p role="alert" className="text-corpo-denso text-erro-texto">{MENSAGEM_AVARIA_ENVIO_PARCIAL}</p>}
                      <ListaChaveValor
                        itens={[{
                          chave: 'total-avarias',
                          rotulo: MENSAGEM_AVARIA_TOTAL,
                          valor: snapshotDisponivel ? formatarMoeda(total) : MENSAGEM_AVARIA_TOTAL_INDISPONIVEL,
                          total: true,
                        }]}
                      />
                    </div>
                  </section>

                  {mostrarLinhas && <GradeFotosAvarias
                    linhas={linhasVisiveis}
                    enviando={envio.enviando}
                    somenteLeitura={somenteConsulta}
                    aoEnviarFotoGravada={(idAvaria, arquivo) => { void aoEnviarFotoGravada(idAvaria, arquivo); }}
                    aoRecarregarLista={() => { void Promise.all([avarias.refetch(), avariasPaginadas.refetch()]); }}
                  />}
                </div>
              </div>
            )}

            <BarraAcoesFixa
              esquerda={(
                <BotaoLink to={generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(contexto.locacao.idReserva) })} variante="secundario" icone="chevron_left">
                  {MENSAGEM_VISTORIA_VOLTAR}
                </BotaoLink>
              )}
            >
              {vistoria === null ? (
                somenteConsulta ? null : (
                  <Botao
                    type="submit"
                    form={ID_FORMULARIO_ODOMETRO}
                    carregando={consulta.isFetching || envio.enviando || registrando}
                    disabled={consulta.isFetching || envio.enviando || registrando}
                  >
                    {MENSAGEM_VISTORIA_REGISTRAR}
                  </Botao>
                )
              ) : podeEmitirContratoLocacao(cargo) ? (
                // Avança também com avaria local não enviada: o aviso de envio parcial fica no cartão das avarias.
                // Só quem emite o contrato vê o botão (tela 08: ATENDENTE e ADMINISTRADOR); os demais não têm para onde ir.
                <BotaoLink to={generatePath(CAMINHOS.contratoLocacao, { locacaoId: String(id) })}>
                  {MENSAGEM_VISTORIA_AVANCAR}
                </BotaoLink>
              ) : null}
            </BarraAcoesFixa>
          </>
        )}
    </ConteudoBackOffice>
  );
}
