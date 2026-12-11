import { Etiqueta, Icone, LinhaDoTempo, type EventoLinhaDoTempo } from '@/components/ui';
import { CronometroDevolucao } from '@/features/area-cliente/locacoes/componentes/CronometroDevolucao';
import {
  combustivelCheio,
  percentualCombustivel,
  percentualProgresso,
  locacaoEstaAtrasada,
  calcularContagemRegressiva,
} from '@/features/area-cliente/locacoes/regrasLocacoes';
import { useAgora } from '@/features/area-cliente/locacoes/hooks/useAgora';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import { montarEnderecoLocadora, montarLinkMapa } from '@/features/area-cliente/reservas/enderecoLocadora';
import { formatarPlaca, formatarQuilometragem } from '@/lib/formatters';
import {
  mensagemLocacoesCategoriaPlaca,
  mensagemLocacoesCodigoReserva,
  mensagemLocacoesCombustivel,
  mensagemLocacoesDiaria,
  MENSAGEM_LOCACOES_COMBUSTIVEL_NAO_INFORMADO,
  MENSAGEM_LOCACOES_COMBUSTIVEL_RETIRADA,
  MENSAGEM_LOCACOES_DEVOLUCAO_PREVISTA,
  MENSAGEM_LOCACOES_DIARIA,
  MENSAGEM_LOCACOES_KM_RETIRADA,
  MENSAGEM_LOCACOES_RETIRADA_EFETUADA,
  MENSAGEM_LOCACOES_ROTEIRO,
  MENSAGEM_LOCACOES_SITUACAO_ATIVA,
  MENSAGEM_LOCACOES_SITUACAO_ATRASADA,
} from '@/lib/mensagensLocacoesCliente';
import { mensagemLocacaoNumero } from '@/lib/mensagensPagamentosCliente';
import { MENSAGEM_RESERVAS_COMO_CHEGAR, MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA } from '@/lib/mensagensReservas';
import type { LocacaoCliente } from '@/types/locacoesCliente';

/** Intervalo do cronômetro: a contagem atualiza a cada segundo. */
const INTERVALO_CRONOMETRO_MS = 1000;

export interface CartaoLocacaoAtivaProps {
  locacao: LocacaoCliente;
  /** Chamado quando a foto de capa falha ao abrir. A tela decide se refaz a consulta. */
  aoFalharFotoCapa?: () => void;
}

/**
 * Cartão da locação em andamento (Locacoes.html): chips da situação, da reserva de origem e do número da locação; foto
 * e nome do veículo; km e combustível na retirada; roteiro com a retirada efetuada e a devolução prevista; e, na coluna
 * da direita, o cronômetro escuro. Quando a largura útil não comporta as duas colunas (abaixo de 800 px), a da direita
 * desce para baixo do roteiro. A data da devolução vem do
 * servidor e o cronômetro só a lê.
 */
export function CartaoLocacaoAtiva({ locacao, aoFalharFotoCapa }: CartaoLocacaoAtivaProps) {
  const agora = useAgora(INTERVALO_CRONOMETRO_MS);
  const contagem = calcularContagemRegressiva(locacao.devolucaoPrevistaEfetiva, agora);
  const atrasada = locacaoEstaAtrasada(locacao.atrasada, contagem);
  const progresso = percentualProgresso(locacao.dataRetirada, locacao.devolucaoPrevistaEfetiva, agora);
  const endereco = montarEnderecoLocadora(locacao);
  const titulo = `${locacao.marca} ${locacao.modelo}`;
  const tituloId = `locacao-${locacao.idLocacao}-titulo`;
  const nivel = locacao.combustivelRetirada;
  const linhaVeiculo = mensagemLocacoesCategoriaPlaca(locacao.categoriaNome, formatarPlaca(locacao.placa));

  const eventos: readonly EventoLinhaDoTempo[] = [
    {
      chave: 'retirada',
      quando: MENSAGEM_LOCACOES_RETIRADA_EFETUADA,
      titulo: locacao.dataRetiradaStr,
      detalhe: (
        <div className="flex min-w-0 flex-col gap-1">
          <p className="break-words text-corpo-denso text-preto">{locacao.locadoraNomeFantasia}</p>
          {endereco && <p className="break-words text-corpo-denso text-texto-secundario">{endereco}</p>}
        </div>
      ),
    },
    {
      chave: 'devolucao',
      quando: MENSAGEM_LOCACOES_DEVOLUCAO_PREVISTA,
      titulo: locacao.devolucaoPrevistaEfetivaStr,
      detalhe: <p className="break-words text-corpo-denso text-preto">{locacao.locadoraNomeFantasia}</p>,
    },
  ];

  return (
    <article
      aria-labelledby={tituloId}
      className="flex flex-wrap overflow-hidden rounded-painel border border-linha bg-branco [overflow-wrap:anywhere]"
    >
      <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-6 p-6 lg:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta
            rotulo={atrasada ? MENSAGEM_LOCACOES_SITUACAO_ATRASADA : MENSAGEM_LOCACOES_SITUACAO_ATIVA}
            tom={atrasada ? 'perigo' : 'sucesso'}
          />
          {locacao.codigoReserva && (
            <Etiqueta rotulo={mensagemLocacoesCodigoReserva(locacao.codigoReserva)} tom="neutro" />
          )}
          <Etiqueta rotulo={mensagemLocacaoNumero(locacao.idLocacao)} tom="neutro" />
        </div>

        <div className="flex flex-wrap gap-6">
          <div className="aspect-[4/3] w-full max-w-[280px] flex-[0_1_280px] overflow-hidden rounded-miudo">
            <FotoVeiculo
              fotoCapa={locacao.fotoCapa}
              descricao={titulo}
              aoFalhar={aoFalharFotoCapa}
              className="h-full w-full"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id={tituloId} className="largura-125 break-words text-nome-modelo text-preto">
              {titulo}
            </h2>
            <p className="text-texto-secundario">{linhaVeiculo}</p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-4 border-y border-linha py-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <dt className="text-corpo-denso text-texto-secundario">{MENSAGEM_LOCACOES_KM_RETIRADA}</dt>
            <dd className="font-semibold tabular-nums text-preto">{formatarQuilometragem(locacao.kmSaida)}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-corpo-denso text-texto-secundario">{MENSAGEM_LOCACOES_COMBUSTIVEL_RETIRADA}</dt>
            <dd className="font-semibold tabular-nums text-preto">
              {nivel == null
                ? MENSAGEM_LOCACOES_COMBUSTIVEL_NAO_INFORMADO
                : mensagemLocacoesCombustivel(percentualCombustivel(nivel), combustivelCheio(nivel))}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-corpo-denso text-texto-secundario">{MENSAGEM_LOCACOES_DIARIA}</dt>
            <dd className="font-semibold tabular-nums text-preto">
              {mensagemLocacoesDiaria(locacao.valorDiariaStr, locacao.diarias)}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-4">
          <LinhaDoTempo rotuloLista={MENSAGEM_LOCACOES_ROTEIRO} eventos={eventos} />
          {endereco && (
            <a
              href={montarLinkMapa(locacao)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-preto underline underline-offset-4 transition-colors hover:text-texto-secundario"
            >
              <Icone nome="location_on" tamanho={16} />
              <span>{MENSAGEM_RESERVAS_COMO_CHEGAR}</span>
              <span className="sr-only">{MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA}</span>
            </a>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-[1_1_380px] flex-col border-t border-linha lg:border-l lg:border-t-0">
        <CronometroDevolucao
          devolucaoPrevistaEfetiva={locacao.devolucaoPrevistaEfetiva}
          toleranciaAtrasoMinutos={locacao.toleranciaAtrasoMinutos}
          atrasadaServidor={locacao.atrasada}
          progresso={progresso}
          agora={agora}
        />
      </div>
    </article>
  );
}
