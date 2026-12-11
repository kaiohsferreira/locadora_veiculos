import { Botao, ListaChaveValor, type ItemChaveValor } from '@/components/ui';
import { BotaoCopiarCodigo } from '@/features/area-cliente/reservas/componentes/BotaoCopiarCodigo';
import { ChipSituacaoReserva } from '@/features/area-cliente/reservas/componentes/ChipSituacaoReserva';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import { RoteiroReserva } from '@/features/area-cliente/reservas/componentes/RoteiroReserva';
import { calcularDiarias, podeCancelarReserva, valorPorDiaria } from '@/features/area-cliente/reservas/calculosReserva';
import { formatarMoeda, VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemReservasCriadaEm,
  mensagemReservasDiariaVezes,
  mensagemReservasVeiculoLegenda,
  MENSAGEM_RESERVAS_BOTAO_CANCELAR,
  MENSAGEM_RESERVAS_CODIGO_ROTULO,
  MENSAGEM_RESERVAS_CONDUTOR,
  MENSAGEM_RESERVAS_TITULAR,
  MENSAGEM_RESERVAS_VALOR_ESTIMADO,
} from '@/lib/mensagens';
import type { ReservaCliente } from '@/types/reservas';

export interface CartaoReservaAtivaProps {
  reserva: ReservaCliente;
  /** Nome do cliente titular (da sessão). */
  nomeCondutor: string;
  /** Pede a confirmação do cancelamento desta reserva. */
  aoCancelar: (reserva: ReservaCliente) => void;
  /** Chamado quando a foto de capa falha ao abrir. A tela decide se refaz a consulta. */
  aoFalharFoto?: () => void;
}

/**
 * Cartão da reserva ativa (Reservas.html): foto à esquerda; código com "Copiar código", veículo e roteiro no meio; e
 * condutor, valores, "Criada em" e o cancelamento na coluna da direita. Quando a largura útil não comporta as três colunas
 * (por volta de 1056 px), a da direita desce para baixo do roteiro, com linha separadora. O cancelamento abre a
 * confirmação (modal da tela).
 */
export function CartaoReservaAtiva({ reserva, nomeCondutor, aoCancelar, aoFalharFoto }: CartaoReservaAtivaProps) {
  const diarias = calcularDiarias(reserva.dataRetirada, reserva.dataDevolucao);
  const valorDiaria = valorPorDiaria(reserva.valorEstimado, diarias);
  const podeCancelar = podeCancelarReserva(reserva.status);
  const tituloId = `reserva-${reserva.idReserva}-titulo`;
  const valorTotal = reserva.valorEstimadoStr || VALOR_AUSENTE;

  const resumo: readonly ItemChaveValor[] = [
    {
      chave: 'condutor',
      rotulo: MENSAGEM_RESERVAS_CONDUTOR,
      valor: (
        <>
          {nomeCondutor}
          <span className="block text-corpo-denso font-normal text-texto-secundario">{MENSAGEM_RESERVAS_TITULAR}</span>
        </>
      ),
    },
    ...(valorDiaria !== null
      ? [{ chave: 'diarias', rotulo: mensagemReservasDiariaVezes(diarias, formatarMoeda(valorDiaria)), valor: valorTotal }]
      : []),
    { chave: 'total', rotulo: MENSAGEM_RESERVAS_VALOR_ESTIMADO, valor: valorTotal, total: true },
  ];

  return (
    <article
      aria-labelledby={tituloId}
      className="flex flex-wrap overflow-hidden rounded-painel border border-linha bg-branco [overflow-wrap:anywhere]"
    >
      <div className="flex min-h-60 min-w-0 max-w-[420px] flex-[1_1_300px]">
        <FotoVeiculo
          fotoCapa={reserva.fotoCapa}
          descricao={`${reserva.marca} ${reserva.modelo}`}
          aoFalhar={aoFalharFoto}
        />
      </div>

      <div className="flex min-w-0 flex-[999_1_380px] flex-col gap-5 p-6 lg:p-7">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 id={tituloId} className="largura-125 break-words text-nome-modelo text-preto">
              {reserva.marca} {reserva.modelo}
            </h2>
            <p className="text-texto-secundario">
              {mensagemReservasVeiculoLegenda(reserva.categoriaNome, reserva.anoModelo, reserva.cor)}
            </p>
          </div>
          <ChipSituacaoReserva status={reserva.status} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-cinza-medio px-4 py-3">
          <span className="text-corpo-denso text-texto-secundario">{MENSAGEM_RESERVAS_CODIGO_ROTULO}</span>
          <span className="largura-125 text-contagem-filtro tabular-nums text-preto">{reserva.codigo}</span>
          <BotaoCopiarCodigo codigo={reserva.codigo} />
        </div>

        <RoteiroReserva reserva={reserva} diarias={diarias} />
      </div>

      <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 border-t border-linha p-6 sm:border-l sm:border-t-0 lg:p-7">
        <ListaChaveValor itens={resumo} />
        <p className="text-corpo-denso text-texto-secundario">{mensagemReservasCriadaEm(reserva.dataReservaStr)}</p>
        {podeCancelar && (
          <Botao variante="perigo" larguraTotal className="mt-auto" onClick={() => aoCancelar(reserva)}>
            {MENSAGEM_RESERVAS_BOTAO_CANCELAR}
          </Botao>
        )}
      </div>
    </article>
  );
}
