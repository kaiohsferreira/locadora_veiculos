import { BotaoLink, Esqueleto, EstadoErro, EstadoVazio, Icone, useAviso } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { formatarDiaEMes, formatarHora } from '@/lib/formatters';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR,
  MENSAGEM_RESERVAS_PAINEL_CARREGANDO,
  MENSAGEM_RESERVAS_PAINEL_FILA_ORDEM,
  MENSAGEM_RESERVAS_PAINEL_FILA_TITULO,
  MENSAGEM_RESERVAS_PAINEL_SELO,
  MENSAGEM_RESERVAS_PAINEL_SUBTITULO,
  MENSAGEM_RESERVAS_PAINEL_TITULO,
  MENSAGEM_RESERVAS_PAINEL_TITULO_DOCUMENTO,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS,
  mensagemReservasPainelAbaHoje,
  mensagemReservasPainelPendentes,
} from '@/lib/mensagens';
import { useRetiradasDeHoje } from '@/features/locacoes/hooks/useRetiradasDeHoje';
import { AvisoListaCortada } from '@/features/consulta-plataforma/componentes/AvisoListaCortada';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import { ColunaDevolucoesHoje } from '@/features/reservas/painel/ColunaDevolucoesHoje';
import { CartaoRetiradaHoje } from '@/features/reservas/painel/CartaoRetiradaHoje';
import { ResumoDoDia } from '@/features/reservas/painel/ResumoDoDia';
import {
  chaveDoItem,
  devolucoesDeLocacao,
  resumirPainelReservas,
  retiradasOrdenadas,
} from '@/features/reservas/painel/regrasPainelReservas';
import { CAMINHOS } from '@/routes/caminhos';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { CargoFuncionario } from '@/types/enums';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';

interface ConteudoPainelProps {
  resposta: RespostaPainelOperacionalHoje;
  nomeLocadora: string | undefined;
  cargo: CargoFuncionario | null;
  /** Momento da última consulta bem-sucedida (ms), para "Atualizado às HH:mm". */
  atualizadoEm: number;
  aoAtualizar: () => void;
  atualizando: boolean;
  /** Visão da equipe da plataforma (só consulta): botões viram "Ver detalhe" e aparece a linha "Locadora". */
  somenteConsulta: boolean;
  /** Opções do filtro, para o nome e a cidade da locadora nas linhas (só na visão da equipe). */
  opcoesLocadora: readonly OpcaoLocadoraConsulta[] | undefined;
}

/** Os blocos da tela com os dados da consulta: faixa e cartões, fila de retiradas e devoluções. */
function ConteudoPainel({
  resposta,
  nomeLocadora,
  cargo,
  atualizadoEm,
  aoAtualizar,
  atualizando,
  somenteConsulta,
  opcoesLocadora,
}: ConteudoPainelProps) {
  const retiradas = retiradasOrdenadas(resposta.retiradas);
  const devolucoes = devolucoesDeLocacao(resposta.devolucoes);
  const resumo = resumirPainelReservas(resposta);
  return (
    <>
      <ResumoDoDia
        nomeLocadora={nomeLocadora}
        resumo={resumo}
        dataStr={resposta.dataStr}
        atualizadoAs={formatarHora(atualizadoEm)}
        aoAtualizar={aoAtualizar}
        atualizando={atualizando}
        listasCortadas={resposta.listasCortadas === true}
      />

      <div className="inline-flex w-fit items-center rounded-lg bg-steel-suave p-1">
        <span className="flex h-9 items-center gap-2 rounded bg-branco px-4 text-corpo-denso font-bold text-navy shadow-sm">
          <span className="h-2 w-2 rounded-full bg-orange" aria-hidden="true" />
          {mensagemReservasPainelAbaHoje(formatarDiaEMes(resposta.dataStr))}
        </span>
      </div>

      <AvisoListaCortada cortada={resposta.listasCortadas === true} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="flex flex-col gap-3 xl:col-span-7">
          <div className="flex flex-wrap items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-orange" aria-hidden="true" />
            <h2 className="text-nome-veiculo text-texto-desenho">{MENSAGEM_RESERVAS_PAINEL_FILA_TITULO}</h2>
            {resposta.listasCortadas !== true && (
              <span className="rounded-full bg-steel-alto px-2 py-0.5 text-dado-tabular font-bold tabular-nums text-navy">
                {mensagemReservasPainelPendentes(resumo.pendentes)}
              </span>
            )}
            <span className="ml-auto inline-flex items-center gap-1 text-legenda text-texto-suave">
              <Icone nome="sort" tamanho={16} />
              {MENSAGEM_RESERVAS_PAINEL_FILA_ORDEM}
            </span>
          </div>
          {retiradas.length === 0 ? (
            <EstadoVazio titulo={MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS} icone="key" />
          ) : (
            <ul className="flex flex-col gap-3">
              {retiradas.map((item) => (
                <CartaoRetiradaHoje
                  key={chaveDoItem(item)}
                  item={item}
                  cargo={cargo}
                  somenteConsulta={somenteConsulta}
                  opcoesLocadora={opcoesLocadora}
                />
              ))}
            </ul>
          )}
        </section>

        <div className="xl:col-span-5">
          <ColunaDevolucoesHoje
            devolucoes={devolucoes}
            cargo={cargo}
            somenteConsulta={somenteConsulta}
            opcoesLocadora={opcoesLocadora}
          />
        </div>
      </div>
    </>
  );
}

/** Carregamento da primeira consulta: blocos de esqueleto no lugar da faixa, dos cartões e das listas. */
function EsqueletoPainel() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Esqueleto className="h-24 w-full" />
      <div className="grid gap-4 md:grid-cols-2">
        <Esqueleto className="h-40 w-full" />
        <Esqueleto className="h-40 w-full" />
      </div>
      <Esqueleto className="h-64 w-full" />
    </div>
  );
}

/** P3-FE-06 · Painel de reservas e locações (tela 15): as retiradas e as devoluções previstas para hoje. */
export default function PainelReservasPagina() {
  useTituloDocumento(MENSAGEM_RESERVAS_PAINEL_TITULO_DOCUMENTO);
  // Filtro "Locadora" (só a equipe da plataforma). Fora da equipe, a lista é a de sempre: sem id e com a mesma chave.
  const filtro = useConsultaPlataforma();
  const consulta = useRetiradasDeHoje(filtro.ativo ? filtro.idLocadora : undefined);
  const { usuario } = useAutenticacao();
  const { cargo, somenteConsulta } = usePermissoes();
  const aviso = useAviso();
  const dados = consulta.data;

  /** Atualização pedida pelo clique: a falha aparece no aviso. Os dados que já estão na tela continuam. */
  async function atualizarPeloClique(): Promise<void> {
    const resultado = await consulta.refetch();
    if (resultado.error) aviso.erro(obterMensagemErro(resultado.error));
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1 text-micro font-semibold uppercase tracking-wider text-orange">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange" aria-hidden="true" />
            {MENSAGEM_RESERVAS_PAINEL_SELO}
          </span>
          <h1 className="text-titulo-hero text-texto-desenho">{MENSAGEM_RESERVAS_PAINEL_TITULO}</h1>
          <p className="text-corpo-denso text-texto-apoio">{MENSAGEM_RESERVAS_PAINEL_SUBTITULO}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <FiltroLocadoraConsulta consulta={filtro} variante="frota" />
          {/* A equipe não abre retirada por código (a entrada não tem o campo para ela): o botão some. */}
          {!somenteConsulta && (
            <BotaoLink to={CAMINHOS.retiradas} variante="secundario" icone="search">
              {MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR}
            </BotaoLink>
          )}
        </div>
      </header>

      {/* Região de aviso sempre montada: só o texto muda (leitores de tela leem mudança de conteúdo, não elemento novo). */}
      <output className="sr-only">{consulta.isFetching ? MENSAGEM_RESERVAS_PAINEL_CARREGANDO : ''}</output>

      {dados === undefined ? (
        // Sem dado ainda: esqueleto na primeira carga; erro só quando a primeira consulta falha. Uma falha depois de
        // ter dados na tela não apaga a tela (a consulta refaz ao voltar o foco).
        consulta.isError ? (
          <EstadoErro
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <EsqueletoPainel />
        )
      ) : (
        // Na equipe, o nome da sessão é o da operadora: a faixa mostra "Todas as locadoras" ou uma locadora, então sem nome.
        <ConteudoPainel
          resposta={dados}
          nomeLocadora={somenteConsulta ? undefined : usuario?.empresaNomeFantasia}
          cargo={cargo}
          atualizadoEm={consulta.dataUpdatedAt}
          aoAtualizar={() => void atualizarPeloClique()}
          atualizando={consulta.isFetching}
          somenteConsulta={somenteConsulta}
          opcoesLocadora={filtro.opcoes.data?.itens}
        />
      )}
    </div>
  );
}
