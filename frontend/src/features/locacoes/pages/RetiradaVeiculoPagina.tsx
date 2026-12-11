import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { generatePath, useNavigate, useParams } from 'react-router-dom';
import { Botao, BotaoLink, Etapas, EstadoErro, useAviso } from '@/components/ui';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import { CAMINHOS } from '@/routes/caminhos';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { ErroApi } from '@/types/api';
import type { ContextoRetirada, DadosCaucaoAbertura } from '@/types/retirada';
import { useMemoriaCartaoRetirada, type MemoriaCartaoRetirada } from '../hooks/useMemoriaCartaoRetirada';
import { identidadeSessaoCartao, type TentativaCartaoRetirada } from '../retirada/memoriaCartaoRetirada';
import { useAbrirLocacao, useRetirada } from '../hooks/useRetirada';
import { CartaoSeguroRetirada, type ControleCartaoSeguro } from '../retirada/componentes/CartaoSeguroRetirada';
import { cargoIniciaComCaucao, repeteToken } from '../retirada/regrasCaucaoRetirada';
import { BarraAcaoRetirada } from '../retirada/componentes/BarraAcaoRetirada';
import { ConferenciaRetirada, type CaucaoConferenciaProps } from '../retirada/componentes/ConferenciaRetirada';
import { ResumoReservaRetirada } from '../retirada/componentes/ResumoReservaRetirada';
import { TrilhaRetirada } from '../retirada/componentes/TrilhaRetirada';
import {
  dadosDaCaucaoParaAbrir,
  estadoCaucaoNaTela,
  memoriaComEscolha,
  memoriaComTentativa,
  memoriaDaRetirada,
  situacaoDaPreAutorizacao,
  statusDoErro,
  tokenDaTentativa,
  type EscolhaSimulacaoCaucao,
  type MemoriaCaucaoRetirada,
  type TentativaCaucao,
} from '../retirada/regrasCaucaoRetirada';
import { botaoLigado, complementoErroAbertura, contarConferidos, prontoParaDespacho, subtituloDaRetirada } from '../retirada/regrasRetirada';
import {
  esquemaConferenciaRetirada,
  itensDaConferencia,
  lerIdReserva,
  retiradaDisponivel,
  SEM_CONFERENCIA,
  type ConferenciaRetirada as ValoresConferencia,
  type ItemConferencia,
} from '../retirada/validacaoRetirada';

export interface ConteudoRetiradaProps {
  memoriaReal?: MemoriaCartaoRetirada;
  contexto: ContextoRetirada;
  /** Consulta atualizando: bloqueia a conferência e o botão. */
  atualizando: boolean;
  /** Estado inicial da conferência (padrão: nada marcado). A tela não passa nada; os testes injetam o estado. */
  valoresIniciais?: ValoresConferencia;
  /**
   * Saída escolhida na simulação da caução (nula até o atendente escolher). Vem da página, que não desmonta: continua
   * marcada depois de um erro, mesmo quando este conteúdo é recriado.
   */
  escolha: EscolhaSimulacaoCaucao | null;
  aoEscolher: (escolha: EscolhaSimulacaoCaucao) => void;
  /**
   * Última tentativa com caução que falhou: decide se a próxima repete o token (só sem resposta definitiva). Vem da página,
   * pelo mesmo motivo da escolha.
   */
  tentativaAnterior: TentativaCaucao | null;
  aoRegistrarTentativa: (tentativa: TentativaCaucao) => void;
  /** Cabeçalho da página (trilha, título, subtítulo, atualizar e etapas), dentro do contêiner da tela. */
  cabecalho?: ReactNode;
}

/**
 * Locação já aberta para esta reserva: o cartão no lugar da conferência, sem barra. Para a equipe da plataforma (só consulta),
 * o link leva à vistoria em leitura e o texto é "Ver detalhe", o que já existe no sistema.
 */
function LocacaoJaIniciada({ idLocacao, somenteConsulta }: { idLocacao: number; somenteConsulta: boolean }) {
  return (
    <section aria-labelledby="titulo-locacao-iniciada" className="flex flex-col gap-4 rounded-painel border border-linha bg-branco p-6">
      <h2 id="titulo-locacao-iniciada" className="text-titulo-secao text-preto">{M.locacaoJaIniciada}</h2>
      <output className="block text-apoio-leitura text-texto-apoio-escuro">{M.existente}</output>
      <div>
        <BotaoLink to={generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(idLocacao) })}>
          {somenteConsulta ? SINISTROS_VER_DETALHE : M.continuarVistoria}
        </BotaoLink>
      </div>
    </section>
  );
}

/**
 * Conteúdo da tela quando os dados chegaram. A conferência fica aqui (e não na página) porque o botão principal, na barra
 * fixa, depende dos itens marcados e, com a caução exigida, da saída da simulação e do cargo da sessão. A página o recria
 * por reserva (key), então a conferência começa desmarcada; a saída escolhida e a última tentativa vêm da página.
 */
export function ConteudoRetirada({
  contexto, atualizando, valoresIniciais = SEM_CONFERENCIA, escolha, aoEscolher, tentativaAnterior, aoRegistrarTentativa, memoriaReal, cabecalho,
}: ConteudoRetiradaProps) {
  const registro = useAbrirLocacao(contexto.idReserva);
  const navegar = useNavigate();
  const aviso = useAviso();
  const usuario = useAutenticacao().usuario;
  // Cargo gravado na sessão no login (nulo sem cargo): com a caução exigida, só ATENDENTE e ADMINISTRADOR iniciam (A1).
  // Equipe da plataforma (somenteConsulta): tela só de leitura, sem conferência, sem caução e sem iniciar a locação.
  const { cargo, somenteConsulta } = usePermissoes();
  const enviando = useRef(false);
  const ativo = useRef(true);
  const memoriaLocal = useMemoriaCartaoRetirada(identidadeSessaoCartao(usuario) + ':' + contexto.idReserva);
  const memoria = memoriaReal ?? memoriaLocal;
  const limparVinculo = memoria.limparVinculo;
  const [controle, setControle] = useState<ControleCartaoSeguro | null>(null);
  const [configId, setConfigId] = useState('');
  const [revisaoCartao, setRevisaoCartao] = useState(0);
  const [tokenizando, setTokenizando] = useState(false);
  const [erroCartao, setErroCartao] = useState<string | null>(null);
  const resetRegistro = registro.reset;
  useEffect(() => { ativo.current = true; return () => { ativo.current = false; resetRegistro?.(); }; }, [resetRegistro]);
  useEffect(() => {
    if (contexto.idLocacaoExistente !== null || !contexto.caucaoExigida || contexto.caucaoModoSimulacao || !cargoIniciaComCaucao(cargo)) limparVinculo();
  }, [contexto.idLocacaoExistente, contexto.caucaoExigida, contexto.caucaoModoSimulacao, cargo, limparVinculo]);
  const [valores, setValores] = useState<ValoresConferencia>(valoresIniciais);
  const disponivel = retiradaDisponivel(contexto);
  const idLocacaoJaAberta = contexto.idLocacaoExistente;
  const itens = itensDaConferencia(contexto.caucaoExigida);
  const caucaoNaTela = estadoCaucaoNaTela(contexto, escolha, cargo, configId !== '' && (memoria.metadados ? memoria.metadados.configuracao === configId : controle !== null));
  const ocupado = atualizando || registro.isPending || tokenizando;
  const ligado = botaoLigado(valores, disponivel, ocupado, caucaoNaTela);
  const pronto = prontoParaDespacho(valores, disponivel, caucaoNaTela);

  function alternar(item: ItemConferencia) {
    setValores((anterior) => ({ ...anterior, [item]: !anterior[item] }));
  }

  async function enviar() {
    if (enviando.current || !ligado || !esquemaConferenciaRetirada(itens).safeParse(valores).success) return;
    enviando.current = true;
    setTokenizando(true); setErroCartao(null);
    const real = contexto.caucaoExigida && !contexto.caucaoModoSimulacao;
    const escolhaEnviada = contexto.caucaoModoSimulacao && caucaoNaTela.exigida ? escolha : null;
    let token: string | null = null;
    let dadosCaucao: DadosCaucaoAbertura | null = null;
    let postIniciado = false;
    let tentativaReal: TentativaCartaoRetirada | null = null;
    try {
      if (real) {
        const anterior = memoria.obter();
        if (anterior && anterior.configuracao !== configId) throw new Error(M.cartaoConfiguracaoMudou);
        dadosCaucao = anterior ? anterior.payload : await controle!.tokenizar();
        if (!ativo.current || !memoria.vigente()) return;
        tentativaReal = anterior ?? memoria.guardar(configId, dadosCaucao);
        if (!tentativaReal) return;
      } else if (escolhaEnviada !== null) {
        token = tokenDaTentativa(escolhaEnviada, tentativaAnterior);
        dadosCaucao = dadosDaCaucaoParaAbrir(token);
      }
      if (!ativo.current) return;
      postIniciado = true;
      const locacao = await registro.mutateAsync(dadosCaucao);
      if (tentativaReal) memoria.limpar(tentativaReal);
      registro.reset?.();
      if (!ativo.current) return;
      aviso.sucesso(M.sucesso);
      navegar(generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(locacao.idLocacao) }));
    } catch (erro: unknown) {
      if (tentativaReal && postIniciado && !repeteToken(statusDoErro(erro))) memoria.limpar(tentativaReal);
      if (!ativo.current) return;
      if (real) {
        const ambiguo = postIniciado && repeteToken(statusDoErro(erro));
        if (!ambiguo) { if (tentativaReal) memoria.limpar(tentativaReal); setControle(null); setRevisaoCartao((n) => n + 1); }
        setErroCartao(ambiguo ? M.cartaoRepetir : postIniciado ? M.cartaoNovaTentativa : M.cartaoErro);
        registro.reset?.();
      }
      // Sem aviso flutuante (ajuste A2 do Kaio, com e sem caução): o erro fica só escrito na tela, na linha com role="alert"
      // embaixo da lista. A tentativa vai para a página, que não desmonta: se a releitura falhar e este conteúdo for
      // recriado, a tentativa seguinte ainda sabe se repete o token.
      if (escolhaEnviada !== null && token !== null) {
        aoRegistrarTentativa({ escolha: escolhaEnviada, token, status: statusDoErro(erro) });
      }
    } finally { enviando.current = false; if (ativo.current) setTokenizando(false); }
  }

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void enviar();
  }

  const complemento = registro.isError ? complementoErroAbertura(statusDoErro(registro.error), contexto.caucaoExigida, disponivel) : null;
  const alertaErro = erroCartao ? <p role="alert" className="text-erro-texto">{erroCartao}</p> : registro.isError ? (
    <div role="alert" className="space-y-1 text-corpo-denso text-erro-texto">
      <p>{obterMensagemErro(registro.error)}</p>
      {complemento && <p>{complemento}</p>}
    </div>
  ) : null;

  const caucaoConferencia: CaucaoConferenciaProps | null = contexto.caucaoExigida
    ? { cartaoReal: !contexto.caucaoModoSimulacao && disponivel && cargoIniciaComCaucao(cargo) && contexto.caucaoDisponivel && idLocacaoJaAberta === null
        ? <CartaoSeguroRetirada key={revisaoCartao} idReserva={contexto.idReserva} bloqueado={ocupado || memoria.metadados !== null}
            aoPronto={setControle} aoConfiguracao={(identidade) => {
              if (memoria.metadados && memoria.metadados.configuracao !== identidade) setErroCartao(M.cartaoConfiguracaoMudou);
              setConfigId(identidade);
            }} /> : contexto.caucaoModoSimulacao ? undefined : <p>{M.caucaoIndisponivelCurto}</p>,
        valorCaucaoStr: contexto.valorCaucaoStr, situacao: situacaoDaPreAutorizacao(caucaoNaTela), escolha, aoEscolher }
    : null;

  // Sem locação e só consulta: o resumo ocupa a tela toda, sem a coluna da conferência.
  const soResumo = somenteConsulta && idLocacaoJaAberta === null;
  // Barra fixa de fora do contêiner: de ponta a ponta da área da página (protótipo BoRetirada, `.ab`).
  const faltam = itens.length - contarConferidos(valores, itens);
  return (
    <>
      <ConteudoBackOffice>
        {cabecalho}
        {soResumo ? (
          <div className="flex max-w-[460px] flex-col">
            <ResumoReservaRetirada contexto={contexto} />
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-8">
            <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
              {idLocacaoJaAberta !== null
                ? <LocacaoJaIniciada idLocacao={idLocacaoJaAberta} somenteConsulta={somenteConsulta} />
                : <ConferenciaRetirada
                    contexto={contexto}
                    valores={valores}
                    itens={itens}
                    caucao={caucaoConferencia}
                    nomeFuncionario={usuario?.nome ?? null}
                    bloqueada={ocupado || !disponivel}
                    ocupada={ocupado}
                    indisponivel={!disponivel}
                    alertaErro={alertaErro}
                    aoAlternar={alternar}
                    aoEnviar={aoEnviar}
                  />}
            </div>
            <div className="flex min-w-0 flex-[1_1_340px] max-w-[460px] flex-col">
              <ResumoReservaRetirada contexto={contexto} />
            </div>
          </div>
        )}
      </ConteudoBackOffice>
      {idLocacaoJaAberta === null && !somenteConsulta && (
        <BarraAcaoRetirada pronto={pronto} ligado={ligado} carregando={registro.isPending || tokenizando} faltam={faltam} />
      )}
    </>
  );
}

interface ErroRetiradaProps {
  mensagem: string;
  /** Sem ele não aparece "Tentar novamente" (id inválido e reserva não encontrada: tentar de novo não resolve). */
  aoTentarNovamente?: () => void;
  tentando?: boolean;
}

/** Estado de erro da tela 16 com o botão de volta à página de entrada, abaixo e centralizado (acerto C de 24/11/2026). */
function ErroRetirada({ mensagem, aoTentarNovamente, tentando = false }: ErroRetiradaProps) {
  return (
    <div>
      <EstadoErro mensagem={mensagem} aoTentarNovamente={aoTentarNovamente} tentando={tentando} />
      <div className="flex justify-center">
        <BotaoLink to={CAMINHOS.retiradas} variante="contorno">{M.voltarRetiradas}</BotaoLink>
      </div>
    </div>
  );
}

export interface RetiradaVeiculoPaginaProps {
  /** Memória inicial da caução (padrão: nenhuma). A rota não passa nada; os testes injetam a memória. */
  memoriaInicial?: MemoriaCaucaoRetirada | null;
}

export default function RetiradaVeiculoPagina({ memoriaInicial = null }: RetiradaVeiculoPaginaProps) {
  const { reservaId } = useParams<'reservaId'>();
  const id = lerIdReserva(reservaId);
  const consulta = useRetirada(id);
  const contexto = consulta.data;
  const usuario = useAutenticacao().usuario;
  const identidade = identidadeSessaoCartao(usuario);
  const vinculo = identidade + ':' + id;
  const memoriaReal = useMemoriaCartaoRetirada(vinculo);
  // Saída escolhida na simulação e última tentativa com caução: ficam aqui, e não no conteúdo, porque esta página não
  // desmonta quando a releitura falha e o conteúdo dá lugar ao estado de erro (locacao.contract.json v4,
  // tela_16_v4.repeticao_e_token). Quando a reserva da rota muda, as duas voltam a nulo (memoriaDaRetirada), no próprio
  // render, antes de a tela mostrar a reserva nova.
  const [memoriaGuardada, setMemoriaGuardada] = useState<MemoriaCaucaoRetirada>(() => memoriaDaRetirada(memoriaInicial, id));
  const memoria = memoriaDaRetirada(memoriaGuardada, id);
  if (memoria !== memoriaGuardada) setMemoriaGuardada(memoria);
  // 404 (reserva inexistente, desativada ou de outra locadora): repetir a consulta não resolve, então só fica o voltar.
  const naoEncontrada = consulta.error instanceof ErroApi && consulta.error.status === 404;
  // Subtítulo com "garantias" só quando os dados estão na tela e a caução é exigida; nos estados sem dados, o de hoje.
  const dadosNaTela = id !== null && !consulta.isPending && !consulta.isError && contexto !== undefined;
  const subtitulo = subtituloDaRetirada(dadosNaTela && contexto.caucaoExigida);
  useTituloDocumento(M.titulo);
  // Etapas do fluxo: a primeira (conferência) fica ativa só com a reserva disponível para retirada e sem locação já aberta
  // (protótipo BoRetirada; com a locação já aberta, nenhuma etapa do fluxo de retirada está em andamento).
  const disponivelNaTela = contexto !== undefined && retiradaDisponivel(contexto) && contexto.idLocacaoExistente === null;
  const etapas = M.passos.map((nome) => ({ chave: nome, rotulo: nome }));
  const cabecalho = (
    <div className="flex flex-col gap-4">
      <TrilhaRetirada />
      <CabecalhoPaginaBackOffice
        titulo={M.titulo}
        descricao={subtitulo}
        acoes={contexto ? (
          <Botao variante="fantasma" icone="refresh" disabled={consulta.isFetching} onClick={() => { void consulta.refetch(); }}>
            {M.atualizarDados}
          </Botao>
        ) : undefined}
      />
      <Etapas
        etapas={etapas}
        atual={disponivelNaTela ? 0 : -1}
        rotuloLista={M.etapasRotulo}
        descricoes={M.descricoesEtapas}
      />
    </div>
  );
  if (dadosNaTela && contexto) {
    return (
      <ConteudoRetirada
        key={vinculo}
        cabecalho={cabecalho}
        memoriaReal={memoriaReal}
        contexto={contexto}
        atualizando={consulta.isFetching}
        escolha={memoria.escolha}
        aoEscolher={(escolha) => setMemoriaGuardada((anterior) => memoriaComEscolha(anterior, id, escolha))}
        tentativaAnterior={memoria.tentativaAnterior}
        aoRegistrarTentativa={(tentativa) => setMemoriaGuardada((anterior) => memoriaComTentativa(anterior, id, tentativa))}
      />
    );
  }
  return (
    <ConteudoBackOffice>
      {cabecalho}
      {id === null ? <ErroRetirada mensagem={M.idInvalido} />
        : consulta.isPending ? <CarregandoPagina />
        : consulta.isError ? (
          <ErroRetirada
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={naoEncontrada ? undefined : () => { void consulta.refetch(); }}
            tentando={consulta.isFetching}
          />
        ) : null}
    </ConteudoBackOffice>
  );
}
