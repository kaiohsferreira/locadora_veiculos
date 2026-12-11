import { Icone } from '@/components/ui';
import {
  montarCidadeUf,
  montarEnderecoLocadora,
  montarLinkMapa,
} from '@/features/area-cliente/reservas/enderecoLocadora';
import { MENSAGEM_RESERVAS_COMO_CHEGAR, MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA } from '@/lib/mensagens';
import { MENSAGENS_CONFIRMACAO_RESERVA as texto } from '@/lib/mensagensConfirmacaoReserva';
import type { DetalheReservaCliente } from '@/types/reservas';

export interface RoteiroVoucherProps {
  reserva: DetalheReservaCliente;
  /** Reserva ativa ou confirmada: rótulos "agendada" e "estimada". Nas outras, rótulos neutros. */
  ativa: boolean;
}

interface EtapaRoteiroProps {
  rotulo: string;
  dataIso: string;
  dataTexto: string;
  locadora: string;
  endereco?: string;
  /** Link para o mapa, quando há endereço. Só a retirada tem link (como no protótipo). */
  linkMapa?: string;
  ultima?: boolean;
}

/**
 * Roteiro do voucher (`.rt` do protótipo): retirada e devolução com a data, a locadora e o endereço. Os marcadores em
 * círculo ligam as duas etapas; o último tem o marcador preto. Em lista de definição, para o rótulo ficar ligado à data.
 */
export function RoteiroVoucher({ reserva, ativa }: RoteiroVoucherProps) {
  const endereco = [montarEnderecoLocadora(reserva), montarCidadeUf(reserva)].filter(Boolean).join(', ');
  const rotuloRetirada = ativa ? texto.retirada : texto.retiradaNeutra;
  const rotuloDevolucao = ativa ? texto.devolucao : texto.devolucaoNeutra;

  return (
    <dl className="flex flex-col">
      <EtapaRoteiro
        rotulo={rotuloRetirada}
        dataIso={reserva.dataRetirada}
        dataTexto={reserva.dataRetiradaStr}
        locadora={reserva.locadoraNomeFantasia}
        endereco={endereco}
        linkMapa={endereco ? montarLinkMapa(reserva) : undefined}
      />
      <EtapaRoteiro
        rotulo={rotuloDevolucao}
        dataIso={reserva.dataDevolucao}
        dataTexto={reserva.dataDevolucaoStr}
        locadora={reserva.locadoraNomeFantasia}
        ultima
      />
    </dl>
  );
}

function EtapaRoteiro({ rotulo, dataIso, dataTexto, locadora, endereco, linkMapa, ultima = false }: EtapaRoteiroProps) {
  return (
    <div className={`relative pl-8 ${ultima ? '' : 'pb-6'}`}>
      <span
        aria-hidden="true"
        className={`absolute left-[5px] top-[7px] h-3 w-3 rounded-full border-[3px] border-preto ${ultima ? 'bg-preto' : 'bg-branco'}`}
      />
      {!ultima && <span aria-hidden="true" className="absolute bottom-[-5px] left-[10px] top-[21px] w-0.5 bg-linha-cinza" />}
      <dt className="text-corpo-denso text-texto-secundario">{rotulo}</dt>
      <dd className="min-w-0">
        <p className="text-titulo-evento font-bold text-preto">
          <time dateTime={dataIso}>{dataTexto}</time>
        </p>
        <p className="break-words text-apoio-leitura font-semibold text-preto">{locadora}</p>
        {endereco && <p className="break-words text-corpo-denso text-texto-secundario">{endereco}</p>}
        {linkMapa && (
          <a
            href={linkMapa}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-semibold text-preto underline underline-offset-[3px] transition-colors hover:text-texto-secundario motion-reduce:transition-none"
          >
            <Icone nome="location_on" tamanho={16} />
            <span>{MENSAGEM_RESERVAS_COMO_CHEGAR}</span>
            <span className="sr-only">{MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA}</span>
          </a>
        )}
      </dd>
    </div>
  );
}
