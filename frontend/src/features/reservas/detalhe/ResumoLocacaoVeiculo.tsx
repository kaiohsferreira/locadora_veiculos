import type { FetchStatus } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Botao, BotaoLink, Campo, Icone } from '@/components/ui';
import { formatarData } from '@/lib/formatters';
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

/** Caixa de situação da consulta: cor e ícone seguem o estado, para não depender só da cor. */
const CLASSES_SITUACAO = {
  neutra: 'bg-cinza-claro text-preto',
  disponivel: 'bg-situacao-disponivel-fundo text-situacao-disponivel-texto',
  indisponivel: 'bg-situacao-pendente-fundo text-situacao-pendente-texto',
} as const;

const CLASSE_LINHA = 'flex items-baseline justify-between gap-3 border-b border-linha py-3 text-corpo-denso';

function mesmasDatas(a: PeriodoLocacaoVeiculo, b: PeriodoLocacaoVeiculo): boolean {
  return a.dataRetirada === b.dataRetirada && a.dataDevolucao === b.dataDevolucao;
}

/**
 * Resumo da locação (Veiculo.html): datas de retirada e devolução com rótulo visível, consulta de disponibilidade, período,
 * diária, total estimado e o botão para seguir ao checkout. Fica ao lado da ficha em telas largas e acompanha a rolagem.
 */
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
  let situacao: keyof typeof CLASSES_SITUACAO = 'neutra';
  if (situacaoConsulta === 'paused') mensagem = texto.aguardandoConexao;
  else if (alterado) mensagem = texto.aplicarEdicao;
  else if (consultando) mensagem = texto.verificando;
  else if (falhou) mensagem = texto.erroPeriodo;
  else if (disponivel) {
    mensagem = texto.disponivel;
    situacao = 'disponivel';
  } else if (indisponivel) {
    mensagem = texto.indisponivel;
    situacao = 'indisponivel';
  }

  return (
    <section
      aria-labelledby="titulo-resumo"
      className="min-w-0 rounded-painel border border-linha bg-branco p-6 shadow-resumo-fixo lg:sticky lg:top-24"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-linha pb-4">
        <h2 id="titulo-resumo" className="text-titulo-secao text-preto">{texto.resumo}</h2>
        <span className="shrink-0 text-corpo-denso text-texto-secundario">{texto.passoResumo}</span>
      </div>
      <div className="space-y-5 pt-5">
        <form noValidate onSubmit={enviar} className="space-y-4">
          <Campo
            rotulo={texto.retirada}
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
          <Campo
            rotulo={texto.devolucao}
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
          <Botao type="submit" variante="secundario" larguraTotal carregando={consultando && !alterado}>
            {texto.aplicar}
          </Botao>
        </form>

        <output className={`flex items-start gap-2 rounded-controle px-4 py-3 text-corpo-denso ${CLASSES_SITUACAO[situacao]}`}>
          {disponivel && <Icone nome="check_circle" tamanho={18} className="mt-0.5 shrink-0" />}
          <span>{mensagem}</span>
        </output>
        {falhou && !alterado && !consultando && (
          <Botao variante="fantasma" icone="refresh" onClick={aoTentarNovamente}>{texto.tentarNovamente}</Botao>
        )}

        <dl>
          {diarias > 0 && (
            <div className={CLASSE_LINHA}>
              <dt className="text-texto-secundario">{texto.periodo}</dt>
              <dd className="text-right font-semibold text-preto">
                {`${formatarData(datas.dataRetirada)} a ${formatarData(datas.dataDevolucao)} (${MENSAGENS_BUSCA.numeroDiarias(diarias)})`}
              </dd>
            </div>
          )}
          <div className={CLASSE_LINHA}>
            <dt className="text-texto-secundario">
              {valorTotal ? texto.diariaPeriodo(diarias, veiculo.valorDiariaStr) : texto.diariaLinha}
            </dt>
            <dd className="shrink-0 font-semibold text-preto">{valorTotal ?? veiculo.valorDiariaStr}</dd>
          </div>
          {valorTotal && (
            <div className="flex items-baseline justify-between gap-3 pt-4">
              <dt className="font-semibold text-preto">{texto.total}</dt>
              <dd className="min-w-0 break-words text-right text-preco-detalhe largura-125 text-preto">{valorTotal}</dd>
            </div>
          )}
        </dl>

        {disponivel && (diarias > LIMITE_DIARIAS_RESERVA ? (
          <p className="rounded-controle bg-situacao-pendente-fundo px-4 py-3 text-corpo-denso text-situacao-pendente-texto">
            {texto.limiteDiarias(LIMITE_DIARIAS_RESERVA)}
          </p>
        ) : (
          <BotaoLink to={destinoCheckout} variante="primario" larguraTotal className="min-h-[52px]">
            {texto.continuar}
          </BotaoLink>
        ))}
      </div>
    </section>
  );
}
