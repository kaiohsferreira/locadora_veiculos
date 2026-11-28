import { useEffect, useRef } from 'react';
import { Botao, BotaoLink, Icone } from '@/components/ui';
import { AvisoFotosReservas } from '@/features/area-cliente/reservas/componentes/AvisoFotosReservas';
import { BotaoCopiarCodigo } from '@/features/area-cliente/reservas/componentes/BotaoCopiarCodigo';
import { ChipSituacaoReserva } from '@/features/area-cliente/reservas/componentes/ChipSituacaoReserva';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import { montarCidadeUf, montarEnderecoLocadora } from '@/features/area-cliente/reservas/enderecoLocadora';
import { formatarMoeda, formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_CONFIRMACAO_RESERVA as texto } from '@/lib/mensagensConfirmacaoReserva';
import { CAMINHOS } from '@/routes/caminhos';
import type { DetalheReservaCliente } from '@/types/reservas';
import estilos from './VoucherReserva.module.css';

const CARTAO = 'min-w-0 rounded-cartao border border-borda bg-branco p-4 shadow-cartao sm:p-6';

interface VoucherReservaProps {
  reserva: DetalheReservaCliente;
  aoFalharFoto: () => void;
}

export function VoucherReserva({ reserva, aoFalharFoto }: VoucherReservaProps) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const podeImprimir = reserva.status === 'ATIVA' || reserva.status === 'CONFIRMADA';
  const veiculo = [reserva.marca, reserva.modelo].join(' ');
  const placa = formatarPlaca(reserva.placa);
  const endereco = montarEnderecoLocadora(reserva);
  const cidadeUf = montarCidadeUf(reserva);
  const estimativa = reserva.valorEstimado == null
    ? texto.semEstimativa
    : reserva.valorEstimadoStr || formatarMoeda(reserva.valorEstimado);

  useEffect(() => {
    titulo.current?.focus();
  }, []);

  return (
    <article
      className={['space-y-5 break-words', podeImprimir ? estilos.voucher : ''].join(' ')}
      aria-labelledby="titulo-confirmacao-reserva"
    >
      {podeImprimir && <p className={estilos.somenteImpressao}>{texto.voucher}</p>}
      <header className={CARTAO}>
        <div className={estilos.cabecalho}>
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:flex-nowrap">
            <span className={estilos.somenteTela}>
              <Icone
                nome={podeImprimir ? 'check_circle' : 'description'}
                tamanho={32}
                className={podeImprimir ? 'text-status-sucesso' : 'text-navy'}
              />
            </span>
            <h1 ref={titulo} id="titulo-confirmacao-reserva" tabIndex={-1} className="text-titulo text-navy">
              {texto.tituloPorStatus[reserva.status]}
            </h1>
          </div>
          <div className="min-w-0 space-y-2 rounded-md bg-steel-fundo p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-corpo-denso font-semibold text-navy">{texto.codigo}</span>
              <ChipSituacaoReserva status={reserva.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <code className="break-all font-bold text-navy">{reserva.codigo}</code>
              <span className={estilos.somenteTela}><BotaoCopiarCodigo codigo={reserva.codigo} /></span>
            </div>
          </div>
        </div>
      </header>

      <div className={estilos.colunas}>
        <section aria-labelledby="titulo-detalhes-voucher" className={CARTAO}>
          <h2 id="titulo-detalhes-voucher" className="flex items-center gap-2 text-marca text-navy">
            <Icone nome="directions_car" className="text-orange-escuro" />
            {texto.detalhes}
          </h2>
          <div className={estilos.somenteTela}>
            <div className="mt-4 space-y-2">
              <FotoVeiculo fotoCapa={reserva.fotoCapa} descricao={veiculo} aoFalhar={aoFalharFoto} />
              {reserva.erroFotoCapa && <AvisoFotosReservas mensagem={reserva.erroFotoCapa} />}
            </div>
          </div>
          <h3 className="mt-4 text-marca text-navy">{veiculo}</h3>
          <p className="mt-1 text-corpo-denso text-texto-apoio">
            {[reserva.categoriaNome, reserva.anoModelo, reserva.cor, placa && texto.placa(placa)].filter(Boolean).join(' · ')}
          </p>
          <dl className="mt-4 grid gap-3 text-corpo-denso min-[420px]:grid-cols-2">
            <div className="rounded-md bg-steel-fundo p-3">
              <dt className="text-texto-apoio">{texto.retirada}</dt>
              <dd className="font-semibold text-navy"><time dateTime={reserva.dataRetirada}>{reserva.dataRetiradaStr}</time></dd>
            </div>
            <div className="rounded-md bg-steel-fundo p-3">
              <dt className="text-texto-apoio">{texto.devolucao}</dt>
              <dd className="font-semibold text-navy"><time dateTime={reserva.dataDevolucao}>{reserva.dataDevolucaoStr}</time></dd>
            </div>
            <div className="rounded-md bg-steel-fundo p-3 min-[420px]:col-span-2">
              <dt className="text-texto-apoio">{texto.locadora}</dt>
              <dd>
                <strong className="block text-navy">{reserva.locadoraNomeFantasia}</strong>
                <span className="text-texto-apoio">{[endereco, cidadeUf].filter(Boolean).join(' · ')}</span>
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="titulo-resumo-voucher" className={CARTAO}>
          <h2 id="titulo-resumo-voucher" className="text-marca text-navy">{texto.resumo}</h2>
          <dl className="mt-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-1 text-corpo-denso">
              <dt className="text-texto-apoio">{texto.periodo}</dt>
              <dd className="font-semibold text-navy">{texto.diarias(reserva.diarias)}</dd>
            </div>
            <div className="space-y-1 rounded-md bg-navy p-4 text-branco">
              <dt className="text-corpo-denso">{texto.estimativa}</dt>
              <dd className="text-marca">{estimativa}</dd>
            </div>
          </dl>
          <p className="mt-3 text-corpo-denso text-texto-apoio">{texto.semCobranca}</p>
        </section>
      </div>

      <div className={estilos.somenteTela}>
        <div className={CARTAO + ' flex flex-wrap items-center justify-between gap-3'}>
          <BotaoLink to={CAMINHOS.minhasReservas} variante="secundario" icone="list_alt">
            {texto.minhasReservas}
          </BotaoLink>
          {podeImprimir && (
            <Botao variante="primario" icone="print" className="!text-navy" onClick={() => window.print()}>
              {texto.imprimir}
            </Botao>
          )}
        </div>
      </div>
    </article>
  );
}
