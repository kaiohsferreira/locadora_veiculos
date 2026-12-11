import { useRef, useState, type ReactNode } from 'react';
import { Link, generatePath, Navigate, useParams, useSearchParams, type To } from 'react-router-dom';
import { Botao, BotaoLink, Esqueleto, EstadoErro, Icone, Nota, type ItemChaveValor } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { isoParaDataBr } from '@/lib/datasBr';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_CHECKOUT_RESERVA as texto } from '@/lib/mensagensCheckoutReserva';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import type { PeriodoLocacaoVeiculo } from '@/types/veiculos';
import { avaliarPeriodo, hojeLocal } from '../busca/parametrosBusca';
import { ExtratoLocacaoCheckout } from '../checkout/ExtratoLocacaoCheckout';
import { VeiculoSelecionadoCheckout } from '../checkout/VeiculoSelecionadoCheckout';
import type { EstadoConfirmacaoReserva } from '../confirmacao/regrasConfirmacao';
import { formatarTotalLocacao } from '../formatarTotalLocacao';
import { EtapasReserva } from '../fluxo/EtapasReserva';
import { ehCadastroEmAnalise, ehResultadoIncertoDaReserva, useCriarReserva } from '../hooks/useCriarReserva';
import { useDetalheVeiculo } from '../hooks/useDetalheVeiculo';
import { LIMITE_DIARIAS_RESERVA } from '../limitesReserva';

const MAIOR_ID_VEICULO = 2_147_483_647;
const CARTAO = 'min-w-0 rounded-painel border border-linha bg-branco p-5 sm:p-6';
/** Em celular o botão quebra o texto em vez de cortá-lo; no computador segue a altura do botão. */
const ACAO_CHECKOUT = 'max-sm:h-auto max-sm:whitespace-normal max-sm:py-3';

export default function CheckoutReservaPagina() {
  const { veiculoId = '' } = useParams<'veiculoId'>();
  const [parametros] = useSearchParams();
  const { usuario } = useAutenticacao();
  const [sessao, definirSessao] = useState({ usuario, geracao: 0 });
  const geracao = sessao.usuario === usuario ? sessao.geracao : sessao.geracao + 1;
  // A referência muda com a sessão, inclusive em contas antigas sem idUsuario.
  if (sessao.usuario !== usuario) definirSessao({ usuario, geracao });
  useTituloDocumento(texto.titulo);

  const idVeiculo = Number(veiculoId);
  if (!/^\d+$/.test(veiculoId) || idVeiculo < 1 || idVeiculo > MAIOR_ID_VEICULO) {
    return (
      <EstruturaCheckout voltar={{ pathname: CAMINHOS.resultadosBusca, search: parametros.toString() }} rotuloVoltar={texto.voltar}>
        <EstadoErro titulo={texto.ausente} mensagem={texto.dicaAusente} />
      </EstruturaCheckout>
    );
  }

  const datas: PeriodoLocacaoVeiculo = {
    dataRetirada: parametros.get('dataRetirada') ?? '',
    dataDevolucao: parametros.get('dataDevolucao') ?? '',
  };
  const voltar: To = {
    pathname: generatePath(CAMINHOS.detalheVeiculo, { veiculoId: String(idVeiculo) }),
    search: parametros.toString(),
  };

  return (
    <EstruturaCheckout voltar={voltar} rotuloVoltar={texto.voltarDetalhe} mostrarEtapas>
      <CheckoutVeiculo
        key={JSON.stringify([geracao, idVeiculo, datas.dataRetirada, datas.dataDevolucao])}
        idVeiculo={idVeiculo}
        datas={datas}
        nomeCondutor={usuario?.nome.trim() ?? ''}
      />
    </EstruturaCheckout>
  );
}

interface EstruturaCheckoutProps {
  voltar: To;
  rotuloVoltar: string;
  /** Etapas da reserva (Detalhes, Checkout, Confirmação): só no fluxo normal, não na página de erro. */
  mostrarEtapas?: boolean;
  children: ReactNode;
}

/** Cabeçalho do checkout (voltar, título e etapas) e o conteúdo, no contêiner de 1440 px do protótipo. */
function EstruturaCheckout({ voltar, rotuloVoltar, mostrarEtapas = false, children }: EstruturaCheckoutProps) {
  return (
    <div className="bg-branco">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-[clamp(20px,5vw,72px)] pb-[88px] pt-9">
        <Link
          to={voltar}
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-apoio-leitura font-semibold text-preto hover:underline"
        >
          <Icone nome="chevron_left" tamanho={18} />
          <span>{rotuloVoltar}</span>
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h1 className="largura-125 text-titulo-pagina text-preto">{texto.titulo}</h1>
          {mostrarEtapas && <EtapasReserva atual={1} />}
        </div>
        {children}
      </div>
    </div>
  );
}

interface CheckoutVeiculoProps {
  idVeiculo: number;
  datas: PeriodoLocacaoVeiculo;
  /** Nome do cliente logado (sessão), mostrado como condutor principal. */
  nomeCondutor: string;
}

/** Data do extrato: a mesma formatação de antes, com `<time>` para a data ISO. "—" quando não há data válida. */
function dataDoExtrato(data: string) {
  const formatada = isoParaDataBr(data);
  return formatada ? <time dateTime={data}>{formatada}</time> : '—';
}

function CheckoutVeiculo({ idVeiculo, datas, nomeCondutor }: CheckoutVeiculoProps) {
  const { diarias, erros } = avaliarPeriodo(datas, hojeLocal());
  const periodoValido = diarias >= 1 && diarias <= LIMITE_DIARIAS_RESERVA;
  const consulta = useDetalheVeiculo(idVeiculo, periodoValido ? datas : undefined);
  const criacao = useCriarReserva();
  const envioBloqueado = useRef(false);
  const revalidando = useRef(false);
  const refazerConsulta = () => void consulta.refetch();
  const atualizarFotos = useAoFalharFotoCapa(refazerConsulta);
  const veiculo = consulta.data;
  const respostaIncerta = ehResultadoIncertoDaReserva(criacao.error);
  // Aviso, não falha: a pessoa espera a aprovação do cadastro, então o envio não é oferecido de novo nesta visita.
  const cadastroEmAnalise = ehCadastroEmAnalise(criacao.error);
  const disponivel = periodoValido && consulta.fetchStatus === 'idle'
    && consulta.isSuccess && consulta.isFetchedAfterMount && veiculo?.disponivelNoPeriodo === true;

  function confirmar() {
    if (!disponivel || respostaIncerta || cadastroEmAnalise || envioBloqueado.current || avaliarPeriodo(datas, hojeLocal()).diarias === 0) return;

    envioBloqueado.current = true;
    void criacao.mutateAsync({ idVeiculo, ...datas }).catch((erro: unknown) => {
      if (ehResultadoIncertoDaReserva(erro)) return;
      // Fica bloqueado: o aviso de cadastro em análise não convida a repetir o envio.
      if (ehCadastroEmAnalise(erro)) return;
      if (erro instanceof ErroApi && (erro.status === 409 || erro.status === 404)) refazerConsulta();
      envioBloqueado.current = false;
    });
  }

  async function revalidarDisponibilidade() {
    if (!respostaIncerta || !periodoValido || consulta.fetchStatus !== 'idle' || revalidando.current) return;

    revalidando.current = true;
    const resultado = await consulta.refetch();
    if (resultado.isSuccess && resultado.fetchStatus === 'idle' && resultado.data.disponivelNoPeriodo === true) {
      criacao.reset();
      envioBloqueado.current = false;
    }
    revalidando.current = false;
  }

  if (criacao.data) {
    const destino = generatePath(CAMINHOS.confirmacaoReserva, { reservaId: String(criacao.data.idReserva) });
    const estado: EstadoConfirmacaoReserva = { codigo: criacao.data.codigo };
    return <Navigate to={destino} replace state={estado} />;
  }

  // 404 no envio (veículo inexistente, desativado ou de locadora inativa) ou na consulta: uma mensagem só, a de ausência.
  // Sem ela, o erro do envio e a consulta refeita contariam coisas diferentes.
  const naoEncontrado = consulta.error instanceof ErroApi && consulta.error.status === 404;
  const veiculoNaoEncontradoNoEnvio = criacao.error instanceof ErroApi && criacao.error.status === 404;
  if (naoEncontrado || veiculoNaoEncontradoNoEnvio) return <EstadoErro titulo={texto.ausente} mensagem={texto.dicaAusente} />;

  if (!veiculo) {
    return consulta.isError
      ? <EstadoErro titulo={texto.erro} mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={refazerConsulta} tentando={consulta.fetchStatus !== 'idle'} />
      : <div aria-busy="true" className="space-y-3">
          <output className="block text-corpo-denso text-texto-secundario">
            {consulta.fetchStatus === 'paused' ? texto.aguardandoConexao : texto.carregando}
          </output>
          <Esqueleto className="h-56 w-full" />
        </div>;
  }

  let situacao: string;
  if (diarias > LIMITE_DIARIAS_RESERVA) situacao = texto.limiteDiarias(LIMITE_DIARIAS_RESERVA);
  else if (!datas.dataRetirada && !datas.dataDevolucao) situacao = texto.naoSelecionado;
  else if (!periodoValido) situacao = erros.dataRetirada ?? erros.dataDevolucao ?? texto.naoSelecionado;
  else if (consulta.fetchStatus === 'paused') situacao = texto.aguardandoConexao;
  else if (consulta.fetchStatus === 'fetching') situacao = texto.verificando;
  else if (consulta.isError) situacao = texto.erroPeriodo;
  else situacao = disponivel ? texto.disponivel : texto.indisponivel;

  // Extrato: datas sempre; diárias com a diária e total só quando o veículo está disponível no período.
  const itensExtrato: ItemChaveValor[] = [
    { chave: 'retirada', rotulo: texto.dataRetirada, valor: dataDoExtrato(datas.dataRetirada) },
    { chave: 'devolucao', rotulo: texto.dataDevolucao, valor: dataDoExtrato(datas.dataDevolucao) },
  ];
  if (periodoValido) {
    itensExtrato.push({
      chave: 'diarias',
      rotulo: texto.diariasVezesValor(diarias, veiculo.valorDiariaStr),
      valor: disponivel ? formatarTotalLocacao(veiculo.valorDiaria, diarias) : '—',
    });
  }
  if (disponivel) {
    itensExtrato.push({ chave: 'total', rotulo: texto.total, valor: formatarTotalLocacao(veiculo.valorDiaria, diarias), total: true });
  }

  return (
    <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <div className="flex min-w-0 flex-col gap-5">
        <VeiculoSelecionadoCheckout
          veiculo={veiculo}
          aoFalharFoto={() => {
            if (consulta.fetchStatus === 'idle') atualizarFotos();
          }}
        />
        <section aria-labelledby="titulo-condutor-checkout" className={CARTAO}>
          <h2 id="titulo-condutor-checkout" className="text-titulo-secao text-preto">{texto.condutor}</h2>
          {/* Só o nome da sessão: CPF e CNH pediriam dados que o checkout não tem (decisão do Kaio). */}
          <dl className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-apoio-leitura">
            <dt className="text-texto-secundario">{texto.nomeCompleto}</dt>
            <dd className="min-w-0 break-words text-right font-semibold text-preto">{nomeCondutor || texto.semNome}</dd>
          </dl>
        </section>
        <section aria-labelledby="titulo-pagamento-checkout" className={CARTAO}>
          <h2 id="titulo-pagamento-checkout" className="text-titulo-secao text-preto">{texto.pagamento}</h2>
          {/* Proteções, pagamento imediato (PIX/cartão), descontos e acessórios do protótipo não constam no contrato RF-13. */}
          <Nota className="mt-4">{texto.semCobranca}</Nota>
        </section>
      </div>

      <ExtratoLocacaoCheckout itens={itensExtrato}>
        <output
          className={`block break-words rounded-bloco px-4 py-3 text-apoio-leitura ${disponivel ? 'bg-situacao-disponivel-fundo text-situacao-disponivel-texto' : 'bg-cinza-medio text-preto'}`}
        >
          {situacao}
        </output>
        {consulta.isError && !respostaIncerta && (
          <Botao variante="secundario" icone="refresh" larguraTotal className={ACAO_CHECKOUT} onClick={refazerConsulta} carregando={consulta.fetchStatus !== 'idle'}>
            {texto.tentarNovamente}
          </Botao>
        )}
        {/* Região sempre montada: o leitor de tela anuncia o texto inserido nela. Sem aviso, fica vazia e sem caixa. */}
        <output
          className={cadastroEmAnalise
            ? 'flex items-center gap-2 rounded-bloco bg-situacao-pendente-fundo px-4 py-3 text-apoio-leitura text-situacao-pendente-texto'
            : ''}
        >
          {cadastroEmAnalise && (
            <>
              <Icone nome="schedule" tamanho={18} />
              <span className="min-w-0 break-words">{obterMensagemErro(criacao.error)}</span>
            </>
          )}
        </output>
        {criacao.isError && !cadastroEmAnalise && (
          <div className="space-y-2 break-words rounded-bloco bg-erro-fundo px-4 py-3 text-apoio-leitura text-erro-texto">
            <div role="alert">
              <p>{obterMensagemErro(criacao.error)}</p>
              {respostaIncerta && <p className="mt-1">{texto.verificarAntesDeRepetir}</p>}
            </div>
            {respostaIncerta && (
              <BotaoLink to={CAMINHOS.minhasReservas} variante="secundario" larguraTotal className={ACAO_CHECKOUT}>
                {texto.minhasReservas}
              </BotaoLink>
            )}
          </div>
        )}
        {respostaIncerta && (
          <Botao
            variante="secundario"
            icone="refresh"
            larguraTotal
            className={ACAO_CHECKOUT}
            carregando={consulta.fetchStatus !== 'idle'}
            disabled={!periodoValido}
            onClick={revalidarDisponibilidade}
          >
            {texto.aplicar}
          </Botao>
        )}
        {/* Botão de confirmação do protótipo (Checkout.html, "Confirmar reserva"): 52 px de altura e texto de 17 px = tamanho garagem. */}
        <Botao
          tamanho="garagem"
          larguraTotal
          className={ACAO_CHECKOUT}
          disabled={!disponivel || respostaIncerta || cadastroEmAnalise}
          carregando={criacao.isPending}
          onClick={confirmar}
        >
          {criacao.isPending ? texto.enviando : texto.confirmar}
        </Botao>
      </ExtratoLocacaoCheckout>
    </div>
  );
}
