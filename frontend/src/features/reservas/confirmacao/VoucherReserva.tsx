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
import {
  baixarArquivoCalendario,
  datasDaAgendaValidas,
  montarCalendarioReserva,
  montarLocalAgenda,
} from './calendarioReserva';
import { ehReservaAtiva, iniciaisDoNome } from './regrasConfirmacao';

/**
 * Impressão do voucher: o cabeçalho e o rodapé do layout público ficam invisíveis e o papel do voucher vai para o topo.
 * Só visibilidade, sem cor nem medida; o resto da impressão usa as variantes print: das classes. Mesmo padrão do papel
 * do contrato (CSS_IMPRESSAO_CONTRATO): o layout não tem classe de impressão para esconder esses blocos.
 */
export const CSS_IMPRESSAO_VOUCHER = `@media print {
  body * { visibility: hidden !important; }
  #voucher-reserva, #voucher-reserva * { visibility: visible !important; }
}`;

const CARTAO = 'min-w-0 break-inside-avoid rounded-cartao border border-borda bg-branco p-4 shadow-cartao sm:p-6';
const COLUNAS_IMPRESSAO = 'print:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]';
/** Reserva ativa: o papel vai para o topo da página, sem cor de tela e sem sombra. */
const PAPEL_IMPRESSO = 'print:absolute print:left-0 print:top-0 print:w-full print:text-navy print:[&_*]:!bg-transparent print:[&_*]:!shadow-none print:[&_*]:!text-navy';

interface VoucherReservaProps {
  reserva: DetalheReservaCliente;
  /** Nome do cliente logado (sessão), mostrado como condutor principal. Nulo quando a sessão não traz nome. */
  nomeCondutor: string | null;
  aoFalharFoto: () => void;
}

export function VoucherReserva({ reserva, nomeCondutor, aoFalharFoto }: VoucherReservaProps) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const ativa = ehReservaAtiva(reserva.status);
  const veiculo = [reserva.marca, reserva.modelo].join(' ');
  const placa = formatarPlaca(reserva.placa);
  const endereco = montarEnderecoLocadora(reserva);
  const cidadeUf = montarCidadeUf(reserva);
  const estimativa = reserva.valorEstimado == null
    ? texto.semEstimativa
    : reserva.valorEstimadoStr || formatarMoeda(reserva.valorEstimado);
  const rotuloRetirada = ativa ? texto.retirada : texto.retiradaNeutra;
  const rotuloDevolucao = ativa ? texto.devolucao : texto.devolucaoNeutra;

  useEffect(() => {
    titulo.current?.focus();
  }, []);

  // O botão só aparece quando as datas formam um calendário válido (a mesma regra que monta o arquivo no clique).
  const agendaDisponivel = ativa && datasDaAgendaValidas(reserva.dataRetirada, reserva.dataDevolucao);

  function adicionarAgenda() {
    const conteudo = montarCalendarioReserva({
      codigo: reserva.codigo,
      titulo: texto.agendaTitulo(veiculo, reserva.codigo),
      local: montarLocalAgenda(reserva.locadoraNomeFantasia, cidadeUf),
      dataRetirada: reserva.dataRetirada,
      dataDevolucao: reserva.dataDevolucao,
      agora: new Date(),
    });
    if (conteudo) baixarArquivoCalendario(conteudo, `reserva-${reserva.codigo}.ics`);
  }

  return (
    <article
      id={ativa ? 'voucher-reserva' : undefined}
      className={['space-y-5 break-words', ativa ? PAPEL_IMPRESSO : ''].join(' ')}
      aria-labelledby="titulo-confirmacao-reserva"
    >
      {ativa && <style>{CSS_IMPRESSAO_VOUCHER}</style>}
      {ativa && <p className="hidden font-bold print:block">{texto.voucher}</p>}
      <header className={CARTAO}>
        <div className={`grid gap-5 ${COLUNAS_IMPRESSAO}`}>
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:flex-nowrap">
            <span className="print:hidden">
              <Icone
                nome={ativa ? 'check_circle' : 'description'}
                tamanho={32}
                className={ativa ? 'text-status-sucesso' : 'text-navy'}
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
              <span className="print:hidden"><BotaoCopiarCodigo codigo={reserva.codigo} /></span>
            </div>
          </div>
        </div>
      </header>

      <div className={`grid items-start gap-5 ${COLUNAS_IMPRESSAO}`}>
        <section aria-labelledby="titulo-detalhes-voucher" className={CARTAO}>
          <h2 id="titulo-detalhes-voucher" className="flex items-center gap-2 text-marca text-navy">
            <Icone nome="directions_car" className="text-orange-escuro" />
            {texto.detalhes}
          </h2>
          <div className="print:hidden">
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
              <dt className="text-texto-apoio">{rotuloRetirada}</dt>
              <dd className="font-semibold text-navy"><time dateTime={reserva.dataRetirada}>{reserva.dataRetiradaStr}</time></dd>
            </div>
            <div className="rounded-md bg-steel-fundo p-3">
              <dt className="text-texto-apoio">{rotuloDevolucao}</dt>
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
          {nomeCondutor && (
            <div className="mt-4 flex items-center gap-3 rounded-md bg-steel-fundo p-3 text-corpo-denso">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-branco font-bold text-navy">
                {iniciaisDoNome(nomeCondutor)}
              </span>
              <div className="min-w-0">
                <p className="text-texto-apoio">{texto.condutor}</p>
                <p className="break-words font-semibold text-navy">{nomeCondutor}</p>
              </div>
            </div>
          )}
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

      <div className="print:hidden">
        <div className={CARTAO + ' flex flex-wrap items-center justify-between gap-3'}>
          <div className="flex flex-wrap items-center gap-3">
            <BotaoLink to={CAMINHOS.minhasReservas} variante="secundario" icone="list_alt">
              {texto.minhasReservas}
            </BotaoLink>
            {agendaDisponivel && (
              <Botao variante="contorno" icone="event" onClick={adicionarAgenda}>
                {texto.adicionarAgenda}
              </Botao>
            )}
          </div>
          {ativa && (
            <Botao variante="primario" icone="print" className="!text-navy" onClick={() => window.print()}>
              {texto.imprimir}
            </Botao>
          )}
        </div>
      </div>
    </article>
  );
}
