import type { FetchStatus } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Botao, BotaoLink, Campo, Icone } from '@/components/ui';
import { MENSAGENS_BUSCA } from '@/lib/mensagensBusca';
import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import type { PeriodoLocacaoVeiculo, VeiculoLocacao } from '@/types/veiculos';
import { avaliarPeriodo } from '../busca/parametrosBusca';
import { formatarTotalLocacao } from '../formatarTotalLocacao';
import { LIMITE_DIARIAS_RESERVA } from '../limitesReserva';

interface ResumoLocacaoVeiculoProps {
  datas: PeriodoLocacaoVeiculo;
  hoje: string;
  /** Ficha do veículo: a diária aparece sempre que ela estiver carregada, com ou sem datas válidas. */
  veiculo: VeiculoLocacao;
  /** Consulta do período corrente: disponibilidade e total dependem dela. */
  detalhe?: VeiculoLocacao;
  diarias: number;
  situacaoConsulta: FetchStatus;
  falhou: boolean;
  destinoCheckout: string;
  aoAplicar: (datas: PeriodoLocacaoVeiculo) => void;
  aoTentarNovamente: () => void;
}

interface EdicaoPeriodo {
  origem: PeriodoLocacaoVeiculo;
  datas: PeriodoLocacaoVeiculo;
  tentouAplicar: boolean;
}

function mesmasDatas(a: PeriodoLocacaoVeiculo, b: PeriodoLocacaoVeiculo): boolean {
  return a.dataRetirada === b.dataRetirada && a.dataDevolucao === b.dataDevolucao;
}

export function ResumoLocacaoVeiculo({
  datas, hoje, veiculo, detalhe, diarias, situacaoConsulta, falhou, destinoCheckout, aoAplicar, aoTentarNovamente,
}: ResumoLocacaoVeiculoProps) {
  const [edicao, definirEdicao] = useState<EdicaoPeriodo>({ origem: datas, datas, tentouAplicar: false });
  const mudouPeriodoAplicado = !mesmasDatas(edicao.origem, datas);
  const periodo = mudouPeriodoAplicado ? datas : edicao.datas;
  // Atualiza o rascunho ao navegar pelo histórico, preservando os campos montados e o foco ao aplicar.
  if (mudouPeriodoAplicado) definirEdicao({ origem: datas, datas, tentouAplicar: false });

  const alterado = !mesmasDatas(periodo, datas);
  const avaliacao = avaliarPeriodo(periodo, hoje);
  const urlComDatas = Boolean(datas.dataRetirada || datas.dataDevolucao);
  const mostrarErros = edicao.tentouAplicar || (urlComDatas && !alterado);
  const erros = mostrarErros ? avaliacao.erros : {};
  const consultando = situacaoConsulta !== 'idle';
  const tarifaAtual = alterado || consultando || falhou ? undefined : detalhe;
  const disponibilidade = diarias > 0 ? tarifaAtual?.disponivelNoPeriodo : null;
  const disponivel = disponibilidade === true;
  const indisponivel = disponibilidade === false;
  const valorTotal = disponivel && tarifaAtual
    ? formatarTotalLocacao(tarifaAtual.valorDiaria, diarias)
    : undefined;
  const cidadeUf = MENSAGENS_BUSCA.cidadeUf(veiculo.locadoraCidade, veiculo.locadoraUf);

  function editar(campo: keyof PeriodoLocacaoVeiculo, valor: string) {
    definirEdicao((atual) => ({ ...atual, datas: { ...atual.datas, [campo]: valor } }));
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (avaliacao.diarias === 0) {
      definirEdicao((atual) => ({ ...atual, tentouAplicar: true }));
      return;
    }
    definirEdicao((atual) => ({ ...atual, tentouAplicar: false }));
    aoAplicar(periodo);
  }

  let mensagem: string = texto.informarDatas;
  if (situacaoConsulta === 'paused') mensagem = texto.aguardandoConexao;
  else if (alterado) mensagem = texto.aplicarEdicao;
  else if (consultando) mensagem = texto.verificando;
  else if (falhou) mensagem = texto.erroPeriodo;
  else if (disponivel) mensagem = texto.disponivel;
  else if (indisponivel) mensagem = texto.indisponivel;

  return (
    <section
      aria-labelledby="titulo-resumo"
      className="min-w-0 rounded-cartao border border-borda bg-branco shadow-cartao lg:sticky lg:top-20"
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex min-w-0 flex-col">
          <span className="text-micro uppercase tracking-wider text-texto-apoio">{texto.passoResumo}</span>
          <h2 id="titulo-resumo" className="text-marca text-navy">{texto.resumo}</h2>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-acao/20 text-frota-oficina">
          <Icone nome="calendar_today" tamanho={20} />
        </span>
      </div>
      <div className="space-y-5 p-4 sm:p-6">
        <form noValidate onSubmit={enviar} className="space-y-4">
          <div className="flex flex-col gap-2 rounded-cartao bg-steel-fundo p-4">
            <div className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-profundo text-legenda font-bold text-branco"
              >
                {texto.letraRetirada}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-micro font-medium text-texto-apoio">{texto.captionRetirada}</span>
                <span className="truncate text-corpo-denso font-semibold text-navy-profundo">{veiculo.locadoraNomeFantasia}</span>
                <span className="truncate text-micro text-texto-apoio">{cidadeUf}</span>
                <Campo
                  rotulo={texto.retirada}
                  ocultarRotulo
                  name="dataRetirada"
                  type="date"
                  required
                  obrigatorio
                  min={hoje}
                  max="9999-12-30"
                  erro={erros.dataRetirada}
                  value={periodo.dataRetirada}
                  onChange={(evento) => editar('dataRetirada', evento.target.value)}
                  className="min-w-0"
                />
              </div>
            </div>
            <div aria-hidden="true" className="ml-3 h-4 border-l-2 border-dashed border-contorno-suave pl-3" />
            <div className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-frota-oficina text-legenda font-bold text-branco"
              >
                {texto.letraDevolucao}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-micro font-medium text-texto-apoio">
                  {diarias > 0 ? texto.devolucaoNoPeriodo(diarias) : texto.captionDevolucao}
                </span>
                <span className="truncate text-corpo-denso font-semibold text-navy-profundo">{veiculo.locadoraNomeFantasia}</span>
                <span className="truncate text-micro text-texto-apoio">{cidadeUf}</span>
                <Campo
                  rotulo={texto.devolucao}
                  ocultarRotulo
                  name="dataDevolucao"
                  type="date"
                  required
                  obrigatorio
                  min={avaliacao.minimoDevolucao}
                  max="9999-12-31"
                  erro={erros.dataDevolucao}
                  value={periodo.dataDevolucao}
                  onChange={(evento) => editar('dataDevolucao', evento.target.value)}
                  className="min-w-0"
                />
              </div>
            </div>
          </div>
          <Botao type="submit" variante="contorno" icone="event" larguraTotal carregando={consultando && !alterado}>
            {texto.aplicar}
          </Botao>
        </form>
        <output
          className={`block rounded-cartao px-3 py-2 text-corpo-denso ${
            disponivel ? 'bg-status-sucesso-fundo text-status-sucesso' : indisponivel
              ? 'bg-status-pendente-fundo text-status-pendente'
              : 'bg-steel-fundo text-navy'
          }`}
        >
          {mensagem}
        </output>
        {falhou && !alterado && !consultando && (
          <Botao variante="fantasma" icone="refresh" onClick={aoTentarNovamente}>{texto.tentarNovamente}</Botao>
        )}
        <dl className="space-y-2 text-corpo-denso">
          <div className="flex justify-between gap-3">
            <dt className="text-texto-apoio">{valorTotal ? texto.diariaPeriodo(diarias, veiculo.valorDiariaStr) : texto.diariaLinha}</dt>
            <dd className="shrink-0 font-semibold text-navy">{valorTotal ?? veiculo.valorDiariaStr}</dd>
          </div>
          {valorTotal && (
            <div className="flex items-baseline justify-between gap-3 border-t border-borda pt-3">
              <dt className="font-semibold text-navy">{texto.total}</dt>
              <dd className="min-w-0 break-words text-right text-titulo-acesso font-bold tracking-tight text-navy-profundo">
                {valorTotal}
              </dd>
            </div>
          )}
        </dl>
        {disponivel && (diarias > LIMITE_DIARIAS_RESERVA ? (
          <p className="rounded-cartao bg-status-pendente-fundo px-3 py-2 text-corpo-denso text-status-pendente">
            {texto.limiteDiarias(LIMITE_DIARIAS_RESERVA)}
          </p>
        ) : (
          <BotaoLink to={destinoCheckout} larguraTotal iconeDireita="arrow_forward" className="!text-navy">
            {texto.continuar}
          </BotaoLink>
        ))}
      </div>
    </section>
  );
}
