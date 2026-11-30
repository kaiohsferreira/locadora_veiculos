import type { ReactNode } from 'react';
import { Esqueleto, Icone } from '@/components/ui';
import { useApolice } from '@/features/seguros/hooks/useApolices';
import { iniciaisAutor, type EtapaProgresso } from '@/features/seguros/regras/regrasSinistro';
import { formatarDataHoraComAs, formatarPlaca, VALOR_AUSENTE } from '@/lib/formatters';
import {
  SINISTRO_COBERTURA_ERRO,
  SINISTRO_COBERTURA_FIM,
  SINISTRO_COBERTURA_INICIO,
  SINISTRO_COBERTURA_SEM_TEXTO,
  SINISTRO_COBERTURA_TIPO,
  SINISTRO_DADOS_DATA,
  SINISTRO_DADOS_DESCRICAO,
  SINISTRO_DADOS_TIPO,
  SINISTRO_ETAPA_ATUAL,
  SINISTRO_FAIXA_LOCACAO,
  SINISTRO_FAIXA_PROTOCOLO,
  SINISTRO_FAIXA_SEGURADORA,
  SINISTRO_FAIXA_VEICULO,
  SINISTRO_HISTORICO_VAZIO,
  SINISTRO_ORIGEM_FUNCIONARIO,
  SINISTRO_ORIGEM_SEGURADORA,
  SINISTRO_PREJUIZO_ESTIMADO,
  SINISTRO_PREJUIZO_TOTAL,
  SINISTRO_ROTULO_PLACA,
  SINISTRO_SEM_APOLICE,
  SINISTRO_SEM_DESCRICAO,
  SINISTRO_SEM_LOCACAO,
  SINISTRO_SEM_PREJUIZO,
  SINISTRO_SEM_PROTOCOLO,
  SINISTRO_TITULO_COBERTURA,
  SINISTRO_TITULO_DADOS,
  SINISTRO_TITULO_HISTORICO,
  SINISTRO_TITULO_PREJUIZO,
  SINISTRO_TITULO_PROGRESSO,
  textoAbertura,
  textoApolice,
  textoCliente,
  textoEmAndamentoDesde,
  textoEtapaDe,
  textoEtapaPor,
  textoLocacao,
  textoMudanca,
  textoPilulaTipo,
} from '@/lib/mensagensSinistro';
import { ROTULO_STATUS_SINISTRO, ROTULO_TIPO_SINISTRO } from '@/types/enums';
import type { RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';

/** Cartão branco de seção, com título e ícone (desenho 07). */
function Secao({
  titulo,
  icone,
  corIcone = 'text-frota-oficina',
  extra,
  children,
}: {
  titulo: string;
  icone: string;
  corIcone?: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-cartao bg-branco p-6 shadow-cartao">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-corpo font-bold text-navy">
          <Icone nome={icone} tamanho={20} className={corIcone} />
          {titulo}
        </h2>
        {extra}
      </header>
      {children}
    </section>
  );
}

function ItemFaixa({
  icone,
  corIcone,
  rotulo,
  principal,
  apoio,
}: {
  icone: string;
  corIcone: string;
  rotulo: string;
  principal: string;
  apoio: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-steel-fundo ${corIcone}`}>
        <Icone nome={icone} tamanho={22} />
      </span>
      <div className="min-w-0">
        <p className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{rotulo}</p>
        <p className="truncate text-corpo-denso font-bold text-texto-desenho" title={principal}>
          {principal}
        </p>
        <p className="truncate text-dado-tabular text-texto-apoio">{apoio}</p>
      </div>
    </div>
  );
}

/** Faixa do topo (desenho 07): veículo, seguradora e apólice, protocolo e abertura, e a locação de origem com o cliente. */
export function FaixaSinistro({ sinistro }: { sinistro: Sinistro }) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-cartao bg-branco p-4 shadow-cartao sm:grid-cols-2 xl:grid-cols-4" data-testid="faixa-sinistro">
      <ItemFaixa
        icone="directions_car"
        corIcone="text-navy"
        rotulo={SINISTRO_FAIXA_VEICULO}
        principal={`${sinistro.marcaVeiculo} ${sinistro.modeloVeiculo}`.trim()}
        apoio={
          <>
            {SINISTRO_ROTULO_PLACA} <strong className="font-bold text-texto-desenho">{formatarPlaca(sinistro.placaVeiculo)}</strong>
          </>
        }
      />
      <ItemFaixa
        icone="verified_user"
        corIcone="text-frota-oficina"
        rotulo={SINISTRO_FAIXA_SEGURADORA}
        principal={sinistro.seguradora ?? SINISTRO_SEM_APOLICE}
        apoio={sinistro.numeroApolice ? textoApolice(sinistro.numeroApolice) : ''}
      />
      <ItemFaixa
        icone="receipt_long"
        corIcone="text-navy"
        rotulo={SINISTRO_FAIXA_PROTOCOLO}
        principal={sinistro.protocoloSeguradora ?? (sinistro.idSeguro ? SINISTRO_SEM_PROTOCOLO : VALOR_AUSENTE)}
        apoio={textoAbertura(formatarDataHoraComAs(sinistro.dataAbertura))}
      />
      <ItemFaixa
        icone="car_rental"
        corIcone="text-orange-acao"
        rotulo={SINISTRO_FAIXA_LOCACAO}
        principal={sinistro.idLocacao ? textoLocacao(sinistro.idLocacao) : SINISTRO_SEM_LOCACAO}
        apoio={sinistro.nomeClienteLocacao ? textoCliente(sinistro.nomeClienteLocacao) : ''}
      />
    </section>
  );
}

/**
 * Círculo da etapa: a atual em laranja de ação (ou vermelha, quando a atual é a negativa), a cumprida em verde (ou vermelha,
 * na negativa) e a pendente em cinza.
 */
function classeCirculo(etapa: EtapaProgresso): string {
  if (etapa.situacao === 'atual') {
    return etapa.negado ? 'bg-status-perigo-fundo text-status-perigo ring-4 ring-status-perigo/20' : 'bg-orange-acao text-branco ring-4 ring-orange-acao/20';
  }
  if (etapa.situacao === 'pendente') return 'bg-steel-alto text-texto-apoio';
  if (etapa.negado) return 'bg-status-perigo-fundo text-status-perigo';
  return 'bg-steel-fundo text-frota-disponivel';
}

/** Ícone do círculo: andamento girando na etapa atual (exceto a negativa, que é um cancel parado), número, cancel ou check. */
function IconeEtapa({ etapa }: { etapa: EtapaProgresso }) {
  if (etapa.situacao === 'atual' && etapa.negado) return <Icone nome="cancel" tamanho={16} />;
  if (etapa.situacao === 'atual') return <Icone nome="sync" tamanho={14} className="animate-spin" />;
  if (etapa.situacao === 'pendente') return <span className="text-legenda font-bold">{etapa.numero}</span>;
  if (etapa.negado) return <Icone nome="cancel" tamanho={16} />;
  return <Icone nome="check_circle" tamanho={16} />;
}

/** Opacidade de cada etapa pendente, como no desenho 07 (a 3 a 70%, a 4 a 60%). */
function opacidadePendente(numero: number): string {
  return numero === 3 ? 'opacity-70' : 'opacity-60';
}

function EtapaItem({ etapa }: { etapa: EtapaProgresso }) {
  const atual = etapa.situacao === 'atual';
  const pendente = etapa.situacao === 'pendente';
  return (
    <li aria-current={atual ? 'step' : undefined} className={`relative ${pendente ? opacidadePendente(etapa.numero) : ''}`}>
      <span aria-hidden="true" className={`absolute -left-6 top-0 flex h-6 w-6 items-center justify-center rounded-full ${classeCirculo(etapa)}`}>
        <IconeEtapa etapa={etapa} />
      </span>
      <div className={`flex flex-col gap-1 ${atual ? 'rounded-lg bg-steel-fundo p-2' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <span className={`text-corpo-denso font-bold ${atual ? 'text-frota-oficina' : 'text-texto-desenho'}`}>
            {etapa.numero}. {etapa.titulo}
          </span>
          {atual ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-orange-acao/20 px-1.5 py-0.5 text-legenda font-semibold text-frota-oficina">
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-ping rounded-full bg-orange-acao" />
              {SINISTRO_ETAPA_ATUAL}
            </span>
          ) : (
            etapa.dataStr && <span className="shrink-0 text-legenda text-texto-suave">{etapa.dataStr}</span>
          )}
        </div>
        {atual && etapa.dataStr && <span className="text-legenda font-medium text-texto-suave">{textoEmAndamentoDesde(etapa.dataStr)}</span>}
        {pendente && etapa.fraseAguardando && <p className="text-apoio text-texto-apoio">{etapa.fraseAguardando}</p>}
        {!pendente && etapa.autor && <span className="text-legenda text-texto-suave">{textoEtapaPor(etapa.autor)}</span>}
        {!pendente && etapa.observacao && <p className="rounded-lg bg-steel-fundo/60 p-1 text-legenda text-texto-apoio">{etapa.observacao}</p>}
      </div>
    </li>
  );
}

/**
 * "Progresso da Regulação": as quatro etapas, com autor, observação e data das que já aconteceram; a etapa que ainda não
 * aconteceu traz a frase dela (N6, aprovada em 30/11/2026).
 */
export function ProgressoRegulacao({ etapas }: { etapas: readonly EtapaProgresso[] }) {
  const atual = etapas.find((etapa) => etapa.situacao === 'atual') ?? etapas.filter((e) => e.situacao === 'concluida').pop() ?? etapas[0];
  return (
    <Secao
      titulo={SINISTRO_TITULO_PROGRESSO}
      icone="timeline"
      extra={
        <span className="rounded bg-steel-fundo px-2 py-0.5 text-micro font-semibold uppercase tracking-wider text-texto-apoio">
          {textoEtapaDe(atual.numero, etapas.length)}
        </span>
      }
    >
      <ol className="relative flex flex-col gap-6 pl-6 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:-translate-x-px before:bg-steel-alto before:content-['']">
        {etapas.map((etapa) => (
          <EtapaItem key={etapa.numero} etapa={etapa} />
        ))}
      </ol>
    </Secao>
  );
}

/** Cartão "Dados da Cobertura Contratada": só a cobertura e a vigência, lidas da apólice (franquia e terceiros ficam fora). */
export function CoberturaContratada({ idSeguro }: { idSeguro: number | null }) {
  const consulta = useApolice(idSeguro);
  let conteudo: ReactNode;
  if (idSeguro === null) {
    conteudo = <p className="text-corpo-denso text-texto-suave">{SINISTRO_SEM_APOLICE}</p>;
  } else if (consulta.isError) {
    conteudo = (
      <p role="alert" className="flex items-start gap-2 rounded-lg bg-status-perigo-fundo p-3 text-corpo-denso text-status-perigo">
        <Icone nome="error" tamanho={18} className="mt-0.5" />
        {SINISTRO_COBERTURA_ERRO}
      </p>
    );
  } else if (consulta.data === undefined) {
    conteudo = (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Esqueleto className="h-14 w-full rounded-lg" />
        <Esqueleto className="h-14 w-full rounded-lg" />
      </div>
    );
  } else {
    const apolice = consulta.data;
    conteudo = (
      <>
        <div className="flex flex-col gap-1 rounded-lg bg-steel-fundo p-3">
          <span className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{SINISTRO_COBERTURA_TIPO}</span>
          <span className="text-corpo-denso font-bold text-texto-desenho">{apolice.cobertura ?? SINISTRO_COBERTURA_SEM_TEXTO}</span>
        </div>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-steel-fundo p-3">
            <dt className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{SINISTRO_COBERTURA_INICIO}</dt>
            <dd className="text-corpo-denso font-bold tabular-nums text-texto-desenho">{apolice.dataInicioStr}</dd>
          </div>
          <div className="rounded-lg bg-steel-fundo p-3">
            <dt className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{SINISTRO_COBERTURA_FIM}</dt>
            <dd className="text-corpo-denso font-bold tabular-nums text-texto-desenho">{apolice.dataFimStr}</dd>
          </div>
        </dl>
      </>
    );
  }
  return (
    <Secao titulo={SINISTRO_TITULO_COBERTURA} icone="policy" corIcone="text-navy">
      {conteudo}
    </Secao>
  );
}

/**
 * "Dados Detalhados da Ocorrência": a pílula "Sinistro: {tipo}" no cabeçalho (N7, aprovada em 30/11/2026), data e tipo lado a
 * lado, e a narrativa. A classificação "parcial com remoção" do desenho fica fora: pede dado novo no servidor.
 */
export function DadosOcorrencia({ sinistro }: { sinistro: Sinistro }) {
  return (
    <Secao
      titulo={SINISTRO_TITULO_DADOS}
      icone="report_problem"
      extra={<span className="rounded-full bg-steel-fundo px-2.5 py-1 text-micro font-semibold text-texto-apoio">{textoPilulaTipo(ROTULO_TIPO_SINISTRO[sinistro.tipo])}</span>}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg bg-steel-fundo p-3">
          <p className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{SINISTRO_DADOS_DATA}</p>
          <p className="mt-1 text-corpo-denso font-bold text-texto-desenho">{sinistro.dataOcorrenciaStr}</p>
        </div>
        <div className="rounded-lg bg-steel-fundo p-3">
          <p className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{SINISTRO_DADOS_TIPO}</p>
          <p className="mt-1 text-corpo-denso font-bold text-texto-desenho">{ROTULO_TIPO_SINISTRO[sinistro.tipo]}</p>
        </div>
      </div>
      <div className="rounded-lg bg-steel-fundo p-4">
        <p className="text-micro font-semibold uppercase tracking-wider text-texto-suave">{SINISTRO_DADOS_DESCRICAO}</p>
        <p className="mt-1 whitespace-pre-line text-corpo-denso leading-relaxed text-texto-desenho">{sinistro.descricao ?? SINISTRO_SEM_DESCRICAO}</p>
      </div>
    </Secao>
  );
}

/**
 * "Demonstrativo Financeiro do Prejuízo": só o total estimado, com a nota de que é o valor da abertura quando há valor (N8,
 * aprovada em 30/11/2026). Franquia, indenização e composição ficam fora.
 */
export function ValorPrejuizo({ sinistro }: { sinistro: Sinistro }) {
  return (
    <Secao titulo={SINISTRO_TITULO_PREJUIZO} icone="payments">
      <div className="flex flex-col rounded-cartao bg-steel-fundo p-4">
        <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{SINISTRO_PREJUIZO_TOTAL}</span>
        {sinistro.valorPrejuizo === null ? (
          <p className="mt-2 text-corpo text-texto-suave">{SINISTRO_SEM_PREJUIZO}</p>
        ) : (
          <>
            <p className="mt-2 text-titulo-hero tabular-nums tracking-tight text-texto-desenho">{sinistro.valorPrejuizoStr}</p>
            <p className="mt-1 text-apoio text-texto-apoio">{SINISTRO_PREJUIZO_ESTIMADO}</p>
          </>
        )}
      </div>
    </Secao>
  );
}

/** Uma mudança da linha do tempo: o autor, a origem, a data e, em destaque, a observação; a mudança de status fica embaixo. */
function ItemHistorico({ registro }: { registro: RegistroHistoricoSinistro }) {
  const daSeguradora = registro.origem === 'SEGURADORA';
  const mudanca = textoMudanca(
    registro.statusAnterior ? ROTULO_STATUS_SINISTRO[registro.statusAnterior] : null,
    ROTULO_STATUS_SINISTRO[registro.statusNovo],
  );
  return (
    <li className="flex items-start gap-4 rounded-lg bg-steel-fundo p-4">
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${daSeguradora ? 'bg-steel-alto text-texto-apoio' : 'bg-navy text-corpo-denso font-bold text-branco'}`}
      >
        {daSeguradora ? <Icone nome="smart_toy" tamanho={20} /> : iniciaisAutor(registro.autor)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-corpo-denso font-bold text-texto-desenho">{registro.autor}</span>
            <span className="rounded bg-steel-suave px-2 py-0.5 text-legenda font-semibold text-texto-apoio">
              {daSeguradora ? SINISTRO_ORIGEM_SEGURADORA : SINISTRO_ORIGEM_FUNCIONARIO}
            </span>
          </span>
          <span className="text-legenda text-texto-suave">{registro.dataAlteracaoStr}</span>
        </div>
        {registro.observacao ? (
          <>
            <p className="text-corpo-denso text-texto-desenho">“{registro.observacao}”</p>
            <p className="text-legenda text-texto-suave">{mudanca}</p>
          </>
        ) : (
          <p className="text-corpo-denso text-texto-desenho">{mudanca}</p>
        )}
      </div>
    </li>
  );
}

/** "Histórico de Atualizações": a linha do tempo, da mudança mais recente para a mais antiga. */
export function HistoricoAtualizacoes({ registros }: { registros: readonly RegistroHistoricoSinistro[] }) {
  return (
    <Secao titulo={SINISTRO_TITULO_HISTORICO} icone="forum">
      {registros.length === 0 ? (
        <p className="text-corpo-denso text-texto-suave">{SINISTRO_HISTORICO_VAZIO}</p>
      ) : (
        <ol className="flex flex-col gap-4" aria-label={SINISTRO_TITULO_HISTORICO}>
          {registros.map((registro) => (
            <ItemHistorico key={registro.idSinistroHistorico} registro={registro} />
          ))}
        </ol>
      )}
    </Secao>
  );
}
