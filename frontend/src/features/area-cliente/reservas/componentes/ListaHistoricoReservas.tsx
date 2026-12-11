import type { ReactNode } from 'react';
import { Esqueleto, Icone, ImagemVeiculo } from '@/components/ui';
import { ChipSituacaoReserva } from '@/features/area-cliente/reservas/componentes/ChipSituacaoReserva';
import { calcularDiarias } from '@/features/area-cliente/reservas/calculosReserva';
import { montarCidadeUf } from '@/features/area-cliente/reservas/enderecoLocadora';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { formatarPlaca, VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemReservasDiarias,
  mensagemReservasLocalOuDiarias,
  mensagemReservasPeriodoDatas,
  MENSAGEM_RESERVAS_COLUNA_LOCADORA,
  MENSAGEM_RESERVAS_COLUNA_PERIODO,
  MENSAGEM_RESERVAS_COLUNA_RESERVA,
  MENSAGEM_RESERVAS_COLUNA_STATUS,
  MENSAGEM_RESERVAS_COLUNA_VALOR,
  MENSAGEM_RESERVAS_COLUNA_VEICULO,
  MENSAGEM_RESERVAS_TABELA_LEGENDA,
} from '@/lib/mensagens';
import type { ReservaCliente } from '@/types/reservas';

export interface ListaHistoricoReservasProps {
  itens: readonly ReservaCliente[];
  carregando: boolean;
  aoFalharFotoCapa?: () => void;
}

type CampoHistorico = 'reserva' | 'veiculo' | 'locadora' | 'periodo' | 'valor' | 'status';

interface ColunaHistorico {
  campo: CampoHistorico;
  titulo: string;
  alinhamento: string;
}

const COLUNAS: readonly ColunaHistorico[] = [
  { campo: 'reserva', titulo: MENSAGEM_RESERVAS_COLUNA_RESERVA, alinhamento: 'text-left' },
  { campo: 'veiculo', titulo: MENSAGEM_RESERVAS_COLUNA_VEICULO, alinhamento: 'text-left' },
  { campo: 'locadora', titulo: MENSAGEM_RESERVAS_COLUNA_LOCADORA, alinhamento: 'text-left' },
  { campo: 'periodo', titulo: MENSAGEM_RESERVAS_COLUNA_PERIODO, alinhamento: 'text-left' },
  { campo: 'valor', titulo: MENSAGEM_RESERVAS_COLUNA_VALOR, alinhamento: 'text-right' },
  { campo: 'status', titulo: MENSAGEM_RESERVAS_COLUNA_STATUS, alinhamento: 'text-left' },
];

const LINHAS_ESQUELETO = 5;

/**
 * Histórico das reservas (Minhas reservas, aba Histórico de locações). Abaixo de md, uma lista de cartões compactos; a
 * partir de md, uma tabela com seis colunas que rola dentro da própria caixa quando não cabe. As duas são renderizadas e
 * o CSS escolhe qual aparece.
 */
export function ListaHistoricoReservas({ itens, carregando, aoFalharFotoCapa }: ListaHistoricoReservasProps) {
  return (
    <>
      <ul
        aria-label={MENSAGEM_RESERVAS_TABELA_LEGENDA}
        aria-hidden={carregando || undefined}
        className="divide-y divide-linha-clara [overflow-wrap:anywhere] md:hidden"
      >
        {carregando
          ? Array.from({ length: LINHAS_ESQUELETO }, (_, indice) => (
              <li key={indice} className="space-y-3 p-4">
                <Esqueleto className="h-4 w-24" />
                <Esqueleto className="h-4 w-3/4" />
                <Esqueleto className="h-4 w-1/2" />
              </li>
            ))
          : itens.map((reserva) => (
              <li key={reserva.idReserva} className="p-4">
                <CartaoHistoricoReserva reserva={reserva} aoFalharFotoCapa={aoFalharFotoCapa} />
              </li>
            ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-left [overflow-wrap:anywhere]">
          <caption className="sr-only">{MENSAGEM_RESERVAS_TABELA_LEGENDA}</caption>
          <thead>
            <tr className="border-b border-preto">
              {COLUNAS.map(({ campo, titulo, alinhamento }) => (
                <th key={campo} scope="col" className={`px-3 pb-3 text-corpo-denso font-semibold text-texto-secundario ${alinhamento}`}>
                  {titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {carregando
              ? Array.from({ length: LINHAS_ESQUELETO }, (_, indice) => (
                  <tr key={indice} aria-hidden="true" className="border-b border-linha-clara">
                    {COLUNAS.map(({ campo }) => (
                      <td key={campo} className="px-3 py-4">
                        <Esqueleto className="h-4 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              : itens.map((reserva) => {
                  const campos = apresentarCamposHistorico(reserva);
                  return (
                    <tr key={reserva.idReserva} className="border-b border-linha-clara last:border-b-0">
                      {COLUNAS.map(({ campo, alinhamento }) => (
                        <td key={campo} className={`px-3 py-4 align-middle text-corpo-denso ${alinhamento}`}>
                          {campos[campo]}
                        </td>
                      ))}
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * Cartão do histórico no celular: situação, código e valor na primeira linha; foto miniatura com o nome, o período e a
 * última linha "cidade - UF • Placa XXX" (sem cidade: "Placa XXX"; sem placa: "N diárias"). Reserva cancelada: valor
 * riscado e em cinza.
 */
function CartaoHistoricoReserva({
  reserva,
  aoFalharFotoCapa,
}: {
  reserva: ReservaCliente;
  aoFalharFotoCapa?: () => void;
}) {
  const cidadeUf = montarCidadeUf(reserva);
  const placa = reserva.placa?.trim() ?? '';
  const diarias = calcularDiarias(reserva.dataRetirada, reserva.dataDevolucao);
  const localOuDiarias = mensagemReservasLocalOuDiarias(cidadeUf, placa ? formatarPlaca(placa) : '', diarias);
  const cancelada = reserva.status === 'CANCELADA';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <ChipSituacaoReserva status={reserva.status} />
        <span className="text-corpo-denso text-texto-secundario">{reserva.codigo}</span>
        <span
          className={
            cancelada
              ? 'ml-auto text-corpo-denso tabular-nums text-texto-secundario line-through'
              : 'ml-auto text-corpo-denso font-semibold tabular-nums text-preto'
          }
        >
          {reserva.valorEstimadoStr || VALOR_AUSENTE}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <ImagemVeiculo
          url={reserva.fotoCapa ? urlDaImagem(reserva.fotoCapa) : null}
          alt=""
          ajuste="cover"
          className="h-12 w-16 shrink-0 rounded-miudo"
          tamanhoIcone={24}
          aoFalhar={aoFalharFotoCapa}
        />
        <div className="min-w-0">
          <p className="text-corpo-denso font-semibold text-preto">
            {reserva.marca} {reserva.modelo}
          </p>
          <p className="text-corpo-denso text-texto-secundario">
            {mensagemReservasPeriodoDatas(reserva.dataRetiradaStr, reserva.dataDevolucaoStr)}
          </p>
          <p className="text-corpo-denso text-texto-secundario">{localOuDiarias}</p>
        </div>
      </div>
    </div>
  );
}

function apresentarCamposHistorico(reserva: ReservaCliente): Record<CampoHistorico, ReactNode> {
  const diarias = calcularDiarias(reserva.dataRetirada, reserva.dataDevolucao);
  const cidadeUf = montarCidadeUf(reserva);
  return {
    reserva: (
      <>
        <span className="block font-semibold tabular-nums text-preto">{reserva.codigo}</span>
        <span className="block text-corpo-denso text-texto-secundario">
          {mensagemReservasPeriodoDatas(reserva.dataRetiradaStr, reserva.dataDevolucaoStr)}
        </span>
      </>
    ),
    veiculo: (
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-11 shrink-0 items-center justify-center rounded-miudo bg-cinza-medio">
          <Icone nome="directions_car" tamanho={20} className="text-texto-secundario" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-preto">
            {reserva.marca} {reserva.modelo}
          </p>
          <p className="text-corpo-denso text-texto-secundario">{reserva.categoriaNome}</p>
        </div>
      </div>
    ),
    locadora: (
      <>
        <p className="text-preto">{reserva.locadoraNomeFantasia}</p>
        {cidadeUf && <p className="text-corpo-denso text-texto-secundario">{cidadeUf}</p>}
      </>
    ),
    periodo: <span className="font-medium tabular-nums text-preto">{mensagemReservasDiarias(diarias)}</span>,
    valor: <span className="font-semibold tabular-nums text-preto">{reserva.valorEstimadoStr || VALOR_AUSENTE}</span>,
    status: <ChipSituacaoReserva status={reserva.status} />,
  };
}
