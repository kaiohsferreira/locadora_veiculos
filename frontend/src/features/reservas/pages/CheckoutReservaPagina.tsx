import { useRef, useState, type ReactNode } from 'react';
import { generatePath, Navigate, useParams, useSearchParams, type To } from 'react-router-dom';
import { Botao, BotaoLink, Esqueleto, EstadoErro, Icone } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { AvisoFotosReservas } from '@/features/area-cliente/reservas/componentes/AvisoFotosReservas';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { isoParaDataBr } from '@/lib/datasBr';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_CHECKOUT_RESERVA as texto } from '@/lib/mensagensCheckoutReserva';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import type { PeriodoLocacaoVeiculo, VeiculoLocacao } from '@/types/veiculos';
import { avaliarPeriodo, hojeLocal } from '../busca/parametrosBusca';
import type { EstadoConfirmacaoReserva } from '../confirmacao/regrasConfirmacao';
import { formatarTotalLocacao } from '../formatarTotalLocacao';
import { ehCadastroEmAnalise, ehResultadoIncertoDaReserva, useCriarReserva } from '../hooks/useCriarReserva';
import { useDetalheVeiculo } from '../hooks/useDetalheVeiculo';
import { LIMITE_DIARIAS_RESERVA } from '../limitesReserva';

const MAIOR_ID_VEICULO = 2_147_483_647;
const CARTAO = 'min-w-0 overflow-hidden rounded-cartao border border-borda bg-branco shadow-cartao';
const ACAO_CHECKOUT = 'max-sm:min-h-11 max-sm:h-auto max-sm:whitespace-normal max-sm:py-2';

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
    <EstruturaCheckout voltar={voltar} rotuloVoltar={texto.voltarDetalhe}>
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
  children: ReactNode;
}

function EstruturaCheckout({ voltar, rotuloVoltar, children }: EstruturaCheckoutProps) {
  return (
    <div className="bg-offwhite">
      <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <div className="flex min-w-0 items-center gap-2 sm:block sm:space-y-5">
          <BotaoLink
            to={voltar}
            variante="fantasma"
            icone="arrow_back"
            className="max-sm:!h-11 max-sm:w-11 max-sm:shrink-0 max-sm:!px-0"
          >
            <span className="max-sm:sr-only">{rotuloVoltar}</span>
          </BotaoLink>
          <h1 className="min-w-0 break-words text-titulo text-navy sm:text-titulo-hero">{texto.titulo}</h1>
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
          <output className="block text-corpo-denso text-texto-apoio">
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

  return (
    <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
      <div className="min-w-0 space-y-4 sm:space-y-5">
        <VeiculoSelecionado
          veiculo={veiculo}
          datas={datas}
          aoFalharFoto={() => {
            if (consulta.fetchStatus === 'idle') atualizarFotos();
          }}
        />
        <section aria-labelledby="titulo-condutor-checkout" className={`${CARTAO} space-y-3 p-3 sm:p-6`}>
          <h2 id="titulo-condutor-checkout" className="flex items-center gap-2 text-marca text-navy">
            <Icone nome="badge" className="text-orange-escuro" />
            {texto.condutor}
          </h2>
          {/* Só o nome da sessão: CPF e CNH pediriam dados que o checkout não tem (decisão do Kaio). */}
          <dl className="rounded-md bg-steel-fundo p-3 text-corpo-denso">
            <dt className="text-texto-apoio">{texto.nomeCompleto}</dt>
            <dd className="break-words font-semibold text-navy">{nomeCondutor || texto.semNome}</dd>
          </dl>
        </section>
        <section aria-labelledby="titulo-pagamento-checkout" className={`${CARTAO} space-y-2 p-3 sm:p-6`}>
          <h2 id="titulo-pagamento-checkout" className="flex items-center gap-2 text-marca text-navy">
            <Icone nome="payments" className="text-orange-escuro" />
            {texto.pagamento}
          </h2>
          {/* Proteções, pagamento imediato (PIX/cartão), descontos e acessórios do protótipo não constam no contrato RF-13. */}
          <p className="rounded-md bg-steel-fundo px-3 py-2 text-corpo-denso text-navy">{texto.semCobranca}</p>
        </section>
      </div>

      <section aria-labelledby="titulo-extrato-checkout" className={`${CARTAO} space-y-4 p-3 sm:p-6`}>
        <h2 id="titulo-extrato-checkout" className="text-marca text-navy">{texto.extrato}</h2>
        <dl className="space-y-2 text-corpo-denso">
          <LinhaExtrato rotulo={texto.diaria}>{veiculo.valorDiariaStr}</LinhaExtrato>
          {periodoValido && <LinhaExtrato rotulo={texto.periodo}>{texto.numeroDiarias(diarias)}</LinhaExtrato>}
          {disponivel && (
            <LinhaExtrato rotulo={texto.total} className="border-t border-borda pt-3 max-sm:[&>dd]:text-titulo-md">
              {formatarTotalLocacao(veiculo.valorDiaria, diarias)}
            </LinhaExtrato>
          )}
        </dl>
        <output
          className={`block break-words rounded-md px-3 py-2 text-corpo-denso ${disponivel ? 'bg-status-sucesso-fundo text-status-sucesso' : 'bg-steel-fundo text-navy'}`}
        >
          {situacao}
        </output>
        {consulta.isError && !respostaIncerta && (
          <Botao variante="contorno" icone="refresh" larguraTotal className={ACAO_CHECKOUT} onClick={refazerConsulta} carregando={consulta.fetchStatus !== 'idle'}>
            {texto.tentarNovamente}
          </Botao>
        )}
        {/* Região sempre montada: o leitor de tela anuncia o texto inserido nela. Sem aviso, fica vazia e sem caixa. */}
        <output
          className={cadastroEmAnalise
            ? 'flex items-center gap-2 rounded-md bg-status-pendente-fundo px-3 py-2 text-corpo-denso text-status-pendente'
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
          <div className="space-y-2 break-words rounded-md bg-status-perigo-fundo px-3 py-2 text-corpo-denso text-status-perigo">
            <div role="alert">
              <p>{obterMensagemErro(criacao.error)}</p>
              {respostaIncerta && <p className="mt-1">{texto.verificarAntesDeRepetir}</p>}
            </div>
            {respostaIncerta && (
              <BotaoLink to={CAMINHOS.minhasReservas} variante="contorno" larguraTotal className={ACAO_CHECKOUT}>
                {texto.minhasReservas}
              </BotaoLink>
            )}
          </div>
        )}
        {respostaIncerta && (
          <Botao
            variante="contorno"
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
        <Botao
          larguraTotal
          icone="check_circle"
          className={`${ACAO_CHECKOUT} !text-navy`}
          disabled={!disponivel || respostaIncerta || cadastroEmAnalise}
          carregando={criacao.isPending}
          onClick={confirmar}
        >
          {criacao.isPending ? texto.enviando : texto.confirmar}
        </Botao>
      </section>
    </div>
  );
}

interface VeiculoSelecionadoProps {
  veiculo: VeiculoLocacao;
  datas: PeriodoLocacaoVeiculo;
  aoFalharFoto: () => void;
}

function VeiculoSelecionado({ veiculo, datas, aoFalharFoto }: VeiculoSelecionadoProps) {
  const titulo = `${veiculo.marca} ${veiculo.modelo}`;
  const local = [veiculo.locadoraCidade, veiculo.locadoraUf].filter(Boolean).join(' – ');
  return (
    <section className={CARTAO} aria-labelledby="titulo-veiculo-checkout">
      <h2 id="titulo-veiculo-checkout" className="flex items-center gap-2 border-b border-borda bg-steel-fundo px-3 py-3 text-marca text-navy sm:px-6 sm:py-4">
        <Icone nome="directions_car" className="text-orange-escuro" />
        {texto.selecionado}
      </h2>
      <div className="grid grid-cols-1 items-start gap-3 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:grid-rows-[auto_1fr] sm:gap-x-4 sm:p-6">
        <div className="min-w-0 sm:col-start-2 sm:row-start-1">
          <h3 className="break-words text-marca text-navy">{titulo}</h3>
          <p className="break-words text-corpo-denso text-texto-apoio">
            {[veiculo.categoriaNome, veiculo.anoModelo, veiculo.cor].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="min-w-0 space-y-2 sm:col-start-1 sm:row-span-2 sm:row-start-1">
          <FotoVeiculo fotoCapa={veiculo.fotos[0]} descricao={titulo} aoFalhar={aoFalharFoto} />
          {veiculo.erroFotos && <AvisoFotosReservas mensagem={veiculo.erroFotos} />}
        </div>
        <div className="min-w-0 space-y-3 sm:col-start-2 sm:row-start-2">
          <div className="flex items-start gap-2 text-corpo-denso text-navy">
            <Icone nome="location_on" tamanho={18} />
            <p className="min-w-0 break-words">
              <strong className="block">{veiculo.locadoraNomeFantasia}</strong>
              {local}
            </p>
          </div>
          <dl className="grid grid-cols-1 gap-2 text-corpo-denso min-[375px]:grid-cols-2">
            <DataSelecionada rotulo={texto.retirada} data={datas.dataRetirada} />
            <DataSelecionada rotulo={texto.devolucao} data={datas.dataDevolucao} />
          </dl>
        </div>
      </div>
    </section>
  );
}

function DataSelecionada({ rotulo, data }: { rotulo: string; data: string }) {
  const formatada = isoParaDataBr(data);
  return (
    <div className="min-w-0 break-words rounded-md bg-steel-fundo p-3">
      <dt className="text-texto-apoio">{rotulo}</dt>
      <dd className="font-semibold text-navy">{formatada ? <time dateTime={data}>{formatada}</time> : '—'}</dd>
    </div>
  );
}

function LinhaExtrato({ rotulo, children, className = '' }: { rotulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 ${className}`}>
      <dt className="min-w-0 break-words text-texto-apoio">{rotulo}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-navy">{children}</dd>
    </div>
  );
}
