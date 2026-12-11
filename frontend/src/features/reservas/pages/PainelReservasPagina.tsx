import { useId } from 'react';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { Botao, BotaoLink, Esqueleto, EstadoErro, EstadoVazio, useAviso } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { formatarDiaEMes, formatarHora } from '@/lib/formatters';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR,
  MENSAGEM_RESERVAS_PAINEL_CARREGANDO,
  MENSAGEM_RESERVAS_PAINEL_FILA_TITULO,
  MENSAGEM_RESERVAS_PAINEL_TITULO,
  MENSAGEM_RESERVAS_PAINEL_TITULO_DOCUMENTO,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS,
  mensagemReservasPainelQuadroDeHoje,
  mensagemReservasPainelSubtituloDevolucoes,
  mensagemReservasPainelSubtituloRetiradas,
} from '@/lib/mensagensPainelReservas';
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
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { CargoFuncionario } from '@/types/enums';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';

interface ConteudoPainelProps {
  resposta: RespostaPainelOperacionalHoje;
  cargo: CargoFuncionario | null;
  /** Visão da equipe da plataforma (só consulta): botões viram "Ver detalhe" e aparece a linha "Locadora". */
  somenteConsulta: boolean;
  /** Opções do filtro, para o nome e a cidade da locadora nas linhas (só na visão da equipe). */
  opcoesLocadora: readonly OpcaoLocadoraConsulta[] | undefined;
}

/** Os blocos da tela com os dados da consulta: resumo do dia, fila de retiradas e coluna de devoluções. */
function ConteudoPainel({ resposta, cargo, somenteConsulta, opcoesLocadora }: ConteudoPainelProps) {
  const idFila = useId();
  const retiradas = retiradasOrdenadas(resposta.retiradas);
  const devolucoes = devolucoesDeLocacao(resposta.devolucoes);
  const resumo = resumirPainelReservas(resposta);
  const cortada = resposta.listasCortadas === true;
  return (
    <>
      <ResumoDoDia resumo={resumo} dataStr={resposta.dataStr} listasCortadas={cortada} />

      <AvisoListaCortada cortada={cortada} />

      <div className="flex flex-wrap items-start gap-x-14 gap-y-9">
        <section aria-labelledby={idFila} className="flex min-w-0 flex-[1.15_1_480px] flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1 border-b border-preto pb-3">
            <h2 id={idFila} className="text-titulo-secao text-preto">{MENSAGEM_RESERVAS_PAINEL_FILA_TITULO}</h2>
            {!cortada && (
              <p className="text-corpo-denso text-texto-secundario">
                {mensagemReservasPainelSubtituloRetiradas(resumo.retiradasTotal, resumo.entregues)}
              </p>
            )}
          </div>
          {retiradas.length === 0 ? (
            <EstadoVazio titulo={MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS} icone="key" />
          ) : (
            <ul className="flex flex-col">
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

        <div className="flex min-w-0 flex-[1_1_400px] flex-col">
          <ColunaDevolucoesHoje
            devolucoes={devolucoes}
            cargo={cargo}
            subtitulo={cortada ? null : mensagemReservasPainelSubtituloDevolucoes(resumo.devolucoesTotal, resumo.devolucoesComAtraso, resumo.devolucoesConcluidas)}
            somenteConsulta={somenteConsulta}
            opcoesLocadora={opcoesLocadora}
          />
        </div>
      </div>
    </>
  );
}

/** Carregamento da primeira consulta: blocos de esqueleto no lugar do resumo e das duas colunas. */
function EsqueletoPainel() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Esqueleto className="h-16 w-full" />
      <div className="grid gap-8 md:grid-cols-2">
        <Esqueleto className="h-64 w-full" />
        <Esqueleto className="h-64 w-full" />
      </div>
    </div>
  );
}

/**
 * P3-FE-06 · Painel de reservas e locações (protótipo BoReservas): o resumo do dia em frase, as retiradas de hoje à esquerda
 * e as devoluções previstas à direita. O cabeçalho traz o botão de busca por código e o de atualizar.
 */
export default function PainelReservasPagina() {
  useTituloDocumento(MENSAGEM_RESERVAS_PAINEL_TITULO_DOCUMENTO);
  // Filtro "Locadora" (só a equipe da plataforma). Fora da equipe, a lista é a de sempre: sem id e com a mesma chave.
  const filtro = useConsultaPlataforma();
  const consulta = useRetiradasDeHoje(filtro.ativo ? filtro.idLocadora : undefined);
  const { cargo, somenteConsulta } = usePermissoes();
  const aviso = useAviso();
  const dados = consulta.data;

  /** Atualização pedida pelo clique: a falha aparece no aviso. Os dados que já estão na tela continuam. */
  async function atualizarPeloClique(): Promise<void> {
    const resultado = await consulta.refetch();
    if (resultado.error) aviso.erro(obterMensagemErro(resultado.error));
  }

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={MENSAGEM_RESERVAS_PAINEL_TITULO}
        descricao={dados !== undefined && consulta.dataUpdatedAt > 0
          ? mensagemReservasPainelQuadroDeHoje(formatarDiaEMes(dados.dataStr), formatarHora(consulta.dataUpdatedAt))
          : undefined}
        acoes={(
          <>
            <FiltroLocadoraConsulta consulta={filtro} variante="padrao" />
            {/* A equipe não abre retirada por código (a entrada não tem o campo para ela): o botão some. */}
            {!somenteConsulta && (
              <BotaoLink to={CAMINHOS.retiradas} variante="primario" icone="search">
                {MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR}
              </BotaoLink>
            )}
            {/* aria-disabled (e não disabled): o foco de quem usa teclado não se perde durante a leitura. */}
            <Botao
              variante="secundario"
              icone="refresh"
              aria-disabled={consulta.isFetching}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
              onClick={() => {
                if (!consulta.isFetching) void atualizarPeloClique();
              }}
            >
              {MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR}
            </Botao>
          </>
        )}
      />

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
        <ConteudoPainel
          resposta={dados}
          cargo={cargo}
          somenteConsulta={somenteConsulta}
          opcoesLocadora={filtro.opcoes.data?.itens}
        />
      )}
    </ConteudoBackOffice>
  );
}
