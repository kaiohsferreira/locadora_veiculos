import { Icone, LinhaDoTempo, type EventoLinhaDoTempo } from '@/components/ui';
import { montarEnderecoLocadora, montarLinkMapa } from '@/features/area-cliente/reservas/enderecoLocadora';
import { mensagemReservasDiarias, MENSAGEM_RESERVAS_COMO_CHEGAR, MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA, MENSAGEM_RESERVAS_DEVOLUCAO, MENSAGEM_RESERVAS_RETIRADA, MENSAGEM_RESERVAS_ROTEIRO } from '@/lib/mensagens';
import type { ReservaCliente } from '@/types/reservas';

export interface RoteiroReservaProps {
  reserva: ReservaCliente;
  diarias: number;
}

/**
 * Roteiro da reserva (Reservas.html): retirada e devolução numa linha do tempo. Na retirada, a locadora, o endereço e
 * "Como chegar" (abre o mapa em outra aba). Na devolução, só a locadora. A reserva guarda só o dia, sem hora.
 */
export function RoteiroReserva({ reserva, diarias }: RoteiroReservaProps) {
  const endereco = montarEnderecoLocadora(reserva);
  const eventos: readonly EventoLinhaDoTempo[] = [
    {
      chave: 'retirada',
      quando: MENSAGEM_RESERVAS_RETIRADA,
      titulo: reserva.dataRetiradaStr,
      detalhe: (
        <div className="flex flex-col gap-1">
          <p className="break-words text-corpo-denso text-preto">{reserva.locadoraNomeFantasia}</p>
          {endereco && <p className="break-words text-corpo-denso text-texto-secundario">{endereco}</p>}
          {endereco && <LinkMapaReserva reserva={reserva} className="self-start" />}
        </div>
      ),
    },
    {
      chave: 'devolucao',
      quando: MENSAGEM_RESERVAS_DEVOLUCAO,
      titulo: reserva.dataDevolucaoStr,
      detalhe: <p className="break-words text-corpo-denso text-preto">{reserva.locadoraNomeFantasia}</p>,
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-subtitulo text-preto">{MENSAGEM_RESERVAS_ROTEIRO}</h3>
        <span className="text-corpo-denso text-texto-secundario">{mensagemReservasDiarias(diarias)}</span>
      </div>
      <LinhaDoTempo rotuloLista={MENSAGEM_RESERVAS_ROTEIRO} eventos={eventos} />
    </div>
  );
}

/** Link "Como chegar": abre o mapa com o endereço da locadora, em outra aba. */
export function LinkMapaReserva({ reserva, className = '' }: { reserva: ReservaCliente; className?: string }) {
  return (
    <a
      href={montarLinkMapa(reserva)}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex min-h-11 items-center gap-1.5 font-semibold text-preto underline underline-offset-4 transition-colors hover:text-texto-secundario ${className}`}
    >
      <Icone nome="location_on" tamanho={16} />
      <span>{MENSAGEM_RESERVAS_COMO_CHEGAR}</span>
      <span className="sr-only">{MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA}</span>
    </a>
  );
}
