import type { ReactNode } from 'react';
import { Icone } from '@/components/ui';
import { iniciaisAutor, type EtapaProgresso } from '@/features/seguros/regras/regrasSinistro';
import {
  SINISTRO_DADOS_DATA,
  SINISTRO_DADOS_DESCRICAO,
  SINISTRO_DADOS_PREJUIZO,
  SINISTRO_DADOS_TIPO,
  SINISTRO_ETAPA_ATUAL,
  SINISTRO_FAIXA_LOCACAO,
  SINISTRO_FAIXA_PROTOCOLO,
  SINISTRO_FAIXA_SEGURADORA,
  SINISTRO_FAIXA_VEICULO,
  SINISTRO_HISTORICO_VAZIO,
  SINISTRO_ORIGEM_FUNCIONARIO,
  SINISTRO_ORIGEM_SEGURADORA,
  SINISTRO_SEM_APOLICE,
  SINISTRO_SEM_DESCRICAO,
  SINISTRO_SEM_LOCACAO,
  SINISTRO_SEM_PREJUIZO,
  SINISTRO_SEM_PROTOCOLO,
  SINISTRO_TITULO_DADOS,
  SINISTRO_TITULO_HISTORICO,
  SINISTRO_TITULO_PROGRESSO,
  textoEtapaDe,
  textoMudanca,
} from '@/lib/mensagensSinistro';
import { ROTULO_STATUS_SINISTRO, ROTULO_TIPO_SINISTRO } from '@/types/enums';
import type { RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';

/** Cartão branco de seção, com título e ícone. */
function Secao({ titulo, icone, extra, children }: { titulo: string; icone: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-cartao bg-branco p-5 shadow-cartao">
      <header className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-corpo font-bold text-navy">
          <Icone nome={icone} tamanho={20} className="text-orange-escuro" />
          {titulo}
        </h2>
        {extra}
      </header>
      {children}
    </section>
  );
}

function ItemFaixa({ icone, rotulo, principal, apoio }: { icone: string; rotulo: string; principal: string; apoio: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-steel-suave text-navy">
        <Icone nome={icone} tamanho={20} />
      </span>
      <div className="min-w-0">
        <p className="text-micro uppercase text-texto-suave">{rotulo}</p>
        <p className="truncate text-corpo-denso font-semibold text-navy" title={principal}>
          {principal}
        </p>
        <p className="truncate text-legenda text-texto-suave">{apoio}</p>
      </div>
    </div>
  );
}

/** Faixa do topo (desenho 07): veículo, seguradora e apólice, protocolo e abertura, e a locação de origem com o cliente. */
export function FaixaSinistro({ sinistro }: { sinistro: Sinistro }) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-cartao bg-branco p-4 shadow-cartao sm:grid-cols-2 xl:grid-cols-4" data-testid="faixa-sinistro">
      <ItemFaixa icone="directions_car" rotulo={SINISTRO_FAIXA_VEICULO} principal={`${sinistro.marcaVeiculo} ${sinistro.modeloVeiculo}`} apoio={`Placa: ${sinistro.placaVeiculo}`} />
      <ItemFaixa
        icone="verified_user"
        rotulo={SINISTRO_FAIXA_SEGURADORA}
        principal={sinistro.seguradora ?? SINISTRO_SEM_APOLICE}
        apoio={sinistro.numeroApolice ? `Apólice ${sinistro.numeroApolice}` : ''}
      />
      <ItemFaixa
        icone="receipt_long"
        rotulo={SINISTRO_FAIXA_PROTOCOLO}
        principal={sinistro.protocoloSeguradora ?? (sinistro.idSeguro ? SINISTRO_SEM_PROTOCOLO : '—')}
        apoio={`Abertura: ${sinistro.dataAberturaStr}`}
      />
      <ItemFaixa
        icone="key"
        rotulo={SINISTRO_FAIXA_LOCACAO}
        principal={sinistro.idLocacao ? `Locação #${sinistro.idLocacao}` : SINISTRO_SEM_LOCACAO}
        apoio={sinistro.nomeClienteLocacao ? `Cliente: ${sinistro.nomeClienteLocacao}` : ''}
      />
    </section>
  );
}

const ICONE_ETAPA = { concluida: 'check_circle', atual: 'pending', pendente: 'radio_button_unchecked' } as const;

/** "Progresso da Regulação": as quatro etapas com a data em que o sinistro entrou em cada uma. */
export function ProgressoRegulacao({ etapas }: { etapas: readonly EtapaProgresso[] }) {
  const atual = etapas.find((etapa) => etapa.situacao === 'atual') ?? etapas.filter((e) => e.situacao === 'concluida').pop() ?? etapas[0];
  return (
    <Secao
      titulo={SINISTRO_TITULO_PROGRESSO}
      icone="timeline"
      extra={<span className="rounded bg-steel-fundo px-2 py-0.5 text-legenda text-navy">{textoEtapaDe(atual.numero, etapas.length)}</span>}
    >
      <ol className="flex flex-col gap-3">
        {etapas.map((etapa) => {
          const cor =
            etapa.situacao === 'atual'
              ? 'text-orange-escuro'
              : etapa.situacao === 'concluida'
                ? etapa.negado
                  ? 'text-status-perigo'
                  : 'text-status-sucesso'
                : 'text-contorno';
          return (
            <li
              key={etapa.numero}
              aria-current={etapa.situacao === 'atual' ? 'step' : undefined}
              className={`flex items-start gap-3 rounded-lg p-2 ${etapa.situacao === 'atual' ? 'bg-orange-claro' : ''}`}
            >
              <Icone nome={etapa.negado ? 'cancel' : ICONE_ETAPA[etapa.situacao]} tamanho={20} className={`mt-0.5 ${cor}`} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={`flex items-center gap-2 text-corpo-denso font-semibold ${etapa.situacao === 'pendente' ? 'text-texto-suave' : 'text-navy'}`}>
                  {etapa.numero}. {etapa.titulo}
                  {etapa.situacao === 'atual' && (
                    <span className="rounded bg-branco px-1.5 py-0.5 text-micro text-orange-escuro">{SINISTRO_ETAPA_ATUAL}</span>
                  )}
                </span>
                {etapa.dataStr && <span className="text-legenda text-texto-suave">{etapa.dataStr}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </Secao>
  );
}

/** "Dados Detalhados da Ocorrência": data, tipo, prejuízo e a narrativa. */
export function DadosOcorrencia({ sinistro }: { sinistro: Sinistro }) {
  return (
    <Secao titulo={SINISTRO_TITULO_DADOS} icone="report">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          [SINISTRO_DADOS_DATA, sinistro.dataOcorrenciaStr],
          [SINISTRO_DADOS_TIPO, ROTULO_TIPO_SINISTRO[sinistro.tipo]],
          [SINISTRO_DADOS_PREJUIZO, sinistro.valorPrejuizoStr || SINISTRO_SEM_PREJUIZO],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-lg bg-steel-fundo p-3">
            <dt className="text-micro uppercase text-texto-suave">{rotulo}</dt>
            <dd className="text-corpo-denso font-semibold text-navy tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-lg bg-steel-fundo p-3">
        <p className="text-micro uppercase text-texto-suave">{SINISTRO_DADOS_DESCRICAO}</p>
        <p className="whitespace-pre-line text-corpo-denso text-texto">{sinistro.descricao ?? SINISTRO_SEM_DESCRICAO}</p>
      </div>
    </Secao>
  );
}

/** "Histórico de Atualizações": cada mudança com o autor (e a origem), a data, o status anterior e o novo e a observação. */
export function HistoricoAtualizacoes({ registros }: { registros: readonly RegistroHistoricoSinistro[] }) {
  return (
    <Secao titulo={SINISTRO_TITULO_HISTORICO} icone="forum">
      {registros.length === 0 ? (
        <p className="text-corpo-denso text-texto-suave">{SINISTRO_HISTORICO_VAZIO}</p>
      ) : (
        <ol className="flex flex-col gap-3" aria-label={SINISTRO_TITULO_HISTORICO}>
          {registros.map((registro) => {
            const daSeguradora = registro.origem === 'SEGURADORA';
            return (
              <li key={registro.idSinistroHistorico} className="flex gap-3 rounded-lg bg-steel-fundo p-3">
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-legenda font-bold ${daSeguradora ? 'bg-orange-claro text-orange-escuro' : 'bg-navy text-branco'}`}
                >
                  {iniciaisAutor(registro.autor)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-corpo-denso font-semibold text-navy">{registro.autor}</span>
                      <span className="rounded bg-branco px-1.5 py-0.5 text-micro text-texto-suave">
                        {daSeguradora ? SINISTRO_ORIGEM_SEGURADORA : SINISTRO_ORIGEM_FUNCIONARIO}
                      </span>
                    </span>
                    <span className="text-legenda text-texto-suave">{registro.dataAlteracaoStr}</span>
                  </div>
                  <p className="text-corpo-denso font-medium text-texto">
                    {textoMudanca(
                      registro.statusAnterior ? ROTULO_STATUS_SINISTRO[registro.statusAnterior] : null,
                      ROTULO_STATUS_SINISTRO[registro.statusNovo],
                    )}
                  </p>
                  {registro.observacao && <p className="text-corpo-denso text-texto-suave">“{registro.observacao}”</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Secao>
  );
}
