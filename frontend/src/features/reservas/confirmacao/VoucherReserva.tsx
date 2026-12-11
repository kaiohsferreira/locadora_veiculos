import { useEffect, useRef } from 'react';
import { Botao, BotaoLink, Icone, ListaChaveValor, type ItemChaveValor } from '@/components/ui';
import { AvisoFotosReservas } from '@/features/area-cliente/reservas/componentes/AvisoFotosReservas';
import { BotaoCopiarCodigo } from '@/features/area-cliente/reservas/componentes/BotaoCopiarCodigo';
import { ChipSituacaoReserva } from '@/features/area-cliente/reservas/componentes/ChipSituacaoReserva';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import { montarCidadeUf } from '@/features/area-cliente/reservas/enderecoLocadora';
import { formatarMoeda, formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_CONFIRMACAO_RESERVA as texto } from '@/lib/mensagensConfirmacaoReserva';
import { CAMINHOS } from '@/routes/caminhos';
import type { DetalheReservaCliente } from '@/types/reservas';
import { EtapasReserva } from '../fluxo/EtapasReserva';
import {
  baixarArquivoCalendario,
  datasDaAgendaValidas,
  montarCalendarioReserva,
  montarLocalAgenda,
} from './calendarioReserva';
import { RoteiroVoucher } from './RoteiroVoucher';
import { ehReservaAtiva } from './regrasConfirmacao';

/**
 * Impressão do voucher: o cabeçalho e o rodapé do layout público ficam invisíveis e o papel do voucher vai para o topo.
 * Só visibilidade, sem cor nem medida; o resto da impressão usa as variantes print: das classes. Mesmo padrão do papel
 * do contrato (CSS_IMPRESSAO_CONTRATO): o layout não tem classe de impressão para esconder esses blocos.
 */
export const CSS_IMPRESSAO_VOUCHER = `@media print {
  body * { visibility: hidden !important; }
  #voucher-reserva, #voucher-reserva * { visibility: visible !important; }
}`;

/** Cartão do voucher (`.cd` do protótipo): borda fina, canto de 12 px e sem sombra. Duas colunas no computador. */
const CARTAO_VOUCHER = 'grid overflow-hidden rounded-painel border border-linha bg-branco lg:grid-cols-[minmax(0,1fr)_340px] print:grid-cols-[minmax(0,1fr)_340px]';
/** Reserva ativa: o papel vai para o topo da página, sem cor de tela e sem sombra. */
const PAPEL_IMPRESSO = 'print:absolute print:left-0 print:top-0 print:w-full print:text-preto print:[&_*]:!bg-transparent print:[&_*]:!shadow-none print:[&_*]:!text-preto';

interface VoucherReservaProps {
  reserva: DetalheReservaCliente;
  /** Nome do cliente logado (sessão), mostrado como condutor principal. Nulo quando a sessão não traz nome. */
  nomeCondutor: string | null;
  aoFalharFoto: () => void;
}

/**
 * Voucher da reserva (`Confirmacao.html`): cabeçalho com a situação, etapas, código, selo, foto e roteiro à esquerda e o
 * resumo da locação com as ações à direita. Para reserva ativa ou confirmada, mostra as etapas e permite imprimir.
 */
export function VoucherReserva({ reserva, nomeCondutor, aoFalharFoto }: VoucherReservaProps) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const ativa = ehReservaAtiva(reserva.status);
  const veiculo = [reserva.marca, reserva.modelo].join(' ');
  const placa = formatarPlaca(reserva.placa);
  const cidadeUf = montarCidadeUf(reserva);
  const estimativa = reserva.valorEstimado == null
    ? texto.semEstimativa
    : reserva.valorEstimadoStr || formatarMoeda(reserva.valorEstimado);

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

  const detalhesVeiculo = [reserva.categoriaNome, reserva.anoModelo, reserva.cor, placa && texto.placa(placa)]
    .filter(Boolean)
    .join(', ');

  // Resumo: período, condutor (sessão) e valor estimado. O total usa a linha grande só quando há valor.
  const itensResumo: ItemChaveValor[] = [{ chave: 'periodo', rotulo: texto.periodo, valor: texto.diarias(reserva.diarias) }];
  if (nomeCondutor) itensResumo.push({ chave: 'condutor', rotulo: texto.condutor, valor: nomeCondutor });
  itensResumo.push({
    chave: 'estimativa',
    rotulo: texto.estimativa,
    valor: estimativa,
    total: reserva.valorEstimado != null,
  });

  return (
    <article
      id={ativa ? 'voucher-reserva' : undefined}
      className={['flex flex-col gap-6 break-words', ativa ? PAPEL_IMPRESSO : ''].join(' ')}
      aria-labelledby="titulo-confirmacao-reserva"
    >
      {ativa && <style>{CSS_IMPRESSAO_VOUCHER}</style>}
      {ativa && <p className="hidden font-bold print:block">{texto.voucher}</p>}

      <div className="flex min-w-0 flex-wrap items-center gap-4 sm:flex-nowrap">
        <span
          aria-hidden="true"
          className={`flex h-selo-voucher w-selo-voucher shrink-0 items-center justify-center rounded-pilula print:hidden ${ativa ? 'bg-situacao-disponivel-bolinha text-branco' : 'bg-cinza-medio text-preto'}`}
        >
          <Icone nome={ativa ? 'check' : 'description'} tamanho={28} />
        </span>
        <div className="min-w-0">
          <h1 ref={titulo} id="titulo-confirmacao-reserva" tabIndex={-1} className="largura-125 text-titulo-pagina text-preto">
            {texto.tituloPorStatus[reserva.status]}
          </h1>
          <p className="mt-1 text-apoio-leitura text-texto-secundario">{texto.semCobranca}</p>
        </div>
      </div>

      {ativa && <EtapasReserva atual={2} className="print:hidden" />}

      <div className={CARTAO_VOUCHER}>
        <div className="flex min-w-0 flex-col gap-6 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-corpo-denso text-texto-secundario">{texto.codigo}</p>
              <code className="block break-all font-sans largura-125 text-codigo-reserva text-preto">{reserva.codigo}</code>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ChipSituacaoReserva status={reserva.status} />
              <span className="print:hidden">
                <BotaoCopiarCodigo codigo={reserva.codigo} />
              </span>
            </div>
          </div>

          <div className="grid gap-6 border-t border-linha pt-6 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-2 print:hidden [&>output]:mb-0">
              <FotoVeiculo
                fotoCapa={reserva.fotoCapa}
                descricao={veiculo}
                aoFalhar={aoFalharFoto}
                className="aspect-[4/3] w-full rounded-zona"
                tamanhoIcone={48}
              />
              {reserva.erroFotoCapa && <AvisoFotosReservas mensagem={reserva.erroFotoCapa} />}
            </div>
            <div className="flex min-w-0 flex-col gap-5">
              <h2 id="titulo-detalhes-voucher" className="sr-only">{texto.detalhes}</h2>
              <div className="min-w-0">
                <h3 className="largura-125 break-words text-modelo-destaque text-preto">{veiculo}</h3>
                {detalhesVeiculo && <p className="mt-1 break-words text-apoio-leitura text-texto-secundario">{detalhesVeiculo}</p>}
              </div>
              <RoteiroVoucher reserva={reserva} ativa={ativa} />
            </div>
          </div>
        </div>

        <section
          aria-labelledby="titulo-resumo-voucher"
          className="flex min-w-0 flex-col gap-5 border-t-2 border-dashed border-linha-cinza bg-cinza-claro p-5 sm:p-7 lg:border-l-2 lg:border-t-0"
        >
          <h2 id="titulo-resumo-voucher" className="text-titulo-secao text-preto">{texto.resumo}</h2>
          <ListaChaveValor itens={itensResumo} />
          <div className="mt-auto flex flex-col gap-3 print:hidden">
            <BotaoLink to={CAMINHOS.minhasReservas} larguraTotal>
              {texto.minhasReservas}
            </BotaoLink>
            {agendaDisponivel && (
              <Botao variante="secundario" icone="calendar_month" larguraTotal onClick={adicionarAgenda}>
                {texto.adicionarAgenda}
              </Botao>
            )}
            {ativa && (
              <Botao variante="secundario" icone="print" larguraTotal onClick={() => window.print()}>
                {texto.imprimir}
              </Botao>
            )}
          </div>
        </section>
      </div>
    </article>
  );
}
