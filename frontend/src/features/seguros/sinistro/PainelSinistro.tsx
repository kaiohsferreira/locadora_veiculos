import type { ReactNode } from 'react';
import { Esqueleto, ListaChaveValor, type ItemChaveValor } from '@/components/ui';
import { useApolice } from '@/features/seguros/hooks/useApolices';
import type { EtapaProgresso } from '@/features/seguros/regras/regrasSinistro';
import { formatarDataHoraComAs, formatarPlaca, VALOR_AUSENTE } from '@/lib/formatters';
import {
  SINISTRO_COBERTURA_ERRO,
  SINISTRO_COBERTURA_FIM,
  SINISTRO_COBERTURA_INICIO,
  SINISTRO_COBERTURA_SEM_TEXTO,
  SINISTRO_COBERTURA_TIPO,
  SINISTRO_DADOS_DESCRICAO,
  SINISTRO_DADOS_TIPO,
  SINISTRO_DADOS_DATA,
  SINISTRO_FAIXA_LOCACAO,
  SINISTRO_FAIXA_PROTOCOLO,
  SINISTRO_FAIXA_SEGURADORA,
  SINISTRO_FAIXA_VEICULO,
  SINISTRO_HISTORICO_VAZIO,
  SINISTRO_ORIGEM_FUNCIONARIO,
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

/** Classes do cartão branco de seção (protótipo `.cd`): borda fina, cantos de 12 px, sem sombra. */
const CLASSE_CARTAO = 'flex flex-col rounded-painel border border-linha bg-branco px-6 py-[22px]';

/** Um item da faixa escura (protótipo `.fx`): rótulo, valor em negrito e apoio menor. */
function ItemFaixa({ rotulo, principal, apoio }: { rotulo: string; principal: string; apoio: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-corpo-denso text-sobre-preto-apagado">{rotulo}</dt>
      <dd className="mt-1 break-words text-corpo font-semibold text-sobre-preto">{principal}</dd>
      {apoio !== '' && <dd className="mt-1 text-corpo-denso text-sobre-preto-secundario">{apoio}</dd>}
    </div>
  );
}

/**
 * Faixa de dados do sinistro, dentro da faixa preta (protótipo `.fx`): veículo, seguradora e apólice, protocolo e abertura, e a
 * locação de origem com o cliente.
 */
export function FaixaSinistro({ sinistro }: { sinistro: Sinistro }) {
  return (
    <dl
      className="grid grid-cols-[repeat(auto-fit,minmax(min(230px,100%),1fr))] gap-x-8 gap-y-5"
      data-testid="faixa-sinistro"
    >
      <ItemFaixa
        rotulo={SINISTRO_FAIXA_VEICULO}
        principal={`${sinistro.marcaVeiculo} ${sinistro.modeloVeiculo}`.trim()}
        apoio={`${SINISTRO_ROTULO_PLACA} ${formatarPlaca(sinistro.placaVeiculo)}`}
      />
      <ItemFaixa
        rotulo={SINISTRO_FAIXA_SEGURADORA}
        principal={sinistro.seguradora ?? SINISTRO_SEM_APOLICE}
        apoio={sinistro.numeroApolice ? textoApolice(sinistro.numeroApolice) : ''}
      />
      <ItemFaixa
        rotulo={SINISTRO_FAIXA_PROTOCOLO}
        principal={sinistro.protocoloSeguradora ?? (sinistro.idSeguro ? SINISTRO_SEM_PROTOCOLO : VALOR_AUSENTE)}
        apoio={textoAbertura(formatarDataHoraComAs(sinistro.dataAbertura))}
      />
      <ItemFaixa
        rotulo={SINISTRO_FAIXA_LOCACAO}
        principal={sinistro.idLocacao ? textoLocacao(sinistro.idLocacao) : SINISTRO_SEM_LOCACAO}
        apoio={sinistro.nomeClienteLocacao ? textoCliente(sinistro.nomeClienteLocacao) : ''}
      />
    </dl>
  );
}

/** Classe da barra de uma etapa, pela situação: a atual é mais forte, a concluída é branca, a pendente é apagada. */
function classeBarra(etapa: EtapaProgresso): string {
  if (etapa.negado) return 'border-erro';
  if (etapa.situacao === 'atual') return 'border-acento';
  if (etapa.situacao === 'pendente') return 'border-preto-borda';
  return 'border-sobre-preto';
}

/** Uma etapa da barra de progresso (protótipo `.hs`): nome, data e, nas pendentes, a frase do que falta. */
function EtapaBarra({ etapa }: { etapa: EtapaProgresso }) {
  const atual = etapa.situacao === 'atual';
  const pendente = etapa.situacao === 'pendente';
  let classeTexto = 'text-sobre-preto';
  if (atual) classeTexto = 'font-bold text-sobre-preto';
  else if (pendente) classeTexto = 'text-sobre-preto-apagado';
  return (
    <li
      aria-current={atual ? 'step' : undefined}
      className={`flex min-w-0 flex-[1_1_150px] flex-col gap-1 border-t-4 pt-3 text-apoio-leitura ${classeBarra(etapa)} ${classeTexto}`}
    >
      <span>
        {etapa.numero}. {etapa.titulo}
      </span>
      {!pendente && etapa.dataStr && (
        <span className="text-corpo-denso text-sobre-preto-secundario">
          {atual ? textoEmAndamentoDesde(etapa.dataStr) : etapa.dataStr}
        </span>
      )}
      {!pendente && etapa.autor && <span className="text-corpo-denso text-sobre-preto-secundario">{textoEtapaPor(etapa.autor)}</span>}
      {!pendente && etapa.observacao && <span className="text-corpo-denso text-sobre-preto-secundario">{etapa.observacao}</span>}
      {pendente && etapa.fraseAguardando && <span className="text-corpo-denso text-sobre-preto-apagado">{etapa.fraseAguardando}</span>}
    </li>
  );
}

/**
 * Progresso da regulação (protótipo `.hs`): as quatro etapas em barras com a etapa atual em destaque. Quem ainda não chegou
 * traz a frase dela (N6, aprovada em 30/11/2026).
 */
export function ProgressoRegulacao({ etapas }: { etapas: readonly EtapaProgresso[] }) {
  const atual = etapas.find((etapa) => etapa.situacao === 'atual') ?? etapas.filter((e) => e.situacao === 'concluida').pop() ?? etapas[0];
  return (
    <ol aria-label={`${SINISTRO_TITULO_PROGRESSO}, ${textoEtapaDe(atual.numero, etapas.length)}`} className="flex flex-wrap gap-1.5">
      {etapas.map((etapa) => (
        <EtapaBarra key={etapa.numero} etapa={etapa} />
      ))}
    </ol>
  );
}

/** Cartão "Dados da cobertura contratada": só a cobertura e a vigência, lidas da apólice (franquia e terceiros ficam fora). */
export function CoberturaContratada({ idSeguro }: { idSeguro: number | null }) {
  const consulta = useApolice(idSeguro);
  let conteudo: ReactNode;
  if (idSeguro === null) {
    conteudo = <p className="mt-2 text-corpo-denso text-texto-secundario">{SINISTRO_SEM_APOLICE}</p>;
  } else if (consulta.isError) {
    conteudo = (
      <p role="alert" className="mt-2 rounded-bloco bg-erro-fundo p-3 text-corpo-denso text-erro-texto">
        {SINISTRO_COBERTURA_ERRO}
      </p>
    );
  } else if (consulta.data === undefined) {
    conteudo = (
      <div className="mt-2 flex flex-col gap-3" aria-busy="true">
        <Esqueleto className="h-5 w-full" />
        <Esqueleto className="h-5 w-full" />
      </div>
    );
  } else {
    const apolice = consulta.data;
    const itens: readonly ItemChaveValor[] = [
      { chave: 'tipo', rotulo: SINISTRO_COBERTURA_TIPO, valor: apolice.cobertura ?? SINISTRO_COBERTURA_SEM_TEXTO },
      { chave: 'inicio', rotulo: SINISTRO_COBERTURA_INICIO, valor: apolice.dataInicioStr },
      { chave: 'fim', rotulo: SINISTRO_COBERTURA_FIM, valor: apolice.dataFimStr },
    ];
    conteudo = <ListaChaveValor itens={itens} className="mt-1.5" />;
  }
  return (
    <section aria-labelledby="titulo-cobertura" className={CLASSE_CARTAO}>
      <h2 id="titulo-cobertura" className="text-subtitulo text-preto">
        {SINISTRO_TITULO_COBERTURA}
      </h2>
      {conteudo}
    </section>
  );
}

/**
 * "Dados detalhados da ocorrência": data e tipo em lista, a pílula "Sinistro: {tipo}" ao lado do título (N7, aprovada em
 * 30/11/2026) e a narrativa. A classificação "parcial com remoção" do desenho fica fora: pede dado novo no servidor.
 */
export function DadosOcorrencia({ sinistro }: { sinistro: Sinistro }) {
  const itens: readonly ItemChaveValor[] = [
    { chave: 'data', rotulo: SINISTRO_DADOS_DATA, valor: sinistro.dataOcorrenciaStr },
    { chave: 'tipo', rotulo: SINISTRO_DADOS_TIPO, valor: ROTULO_TIPO_SINISTRO[sinistro.tipo] },
  ];
  return (
    <section aria-labelledby="titulo-dados-ocorrencia" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-dados-ocorrencia" className="text-titulo-secao text-preto">
          {SINISTRO_TITULO_DADOS}
        </h2>
        <span className="rounded-pilula bg-cinza-medio px-3 py-1 text-corpo-denso font-semibold text-texto-apoio-escuro">
          {textoPilulaTipo(ROTULO_TIPO_SINISTRO[sinistro.tipo])}
        </span>
      </div>
      <ListaChaveValor itens={itens} />
      <div className="flex flex-col gap-1.5">
        <h3 className="text-corpo-denso font-semibold text-preto">{SINISTRO_DADOS_DESCRICAO}</h3>
        <p className="max-w-[68ch] whitespace-pre-line text-corpo text-texto-apoio-escuro">{sinistro.descricao ?? SINISTRO_SEM_DESCRICAO}</p>
      </div>
    </section>
  );
}

/**
 * "Demonstrativo financeiro do prejuízo": só o total estimado, com a nota de que é o valor da abertura quando há valor (N8,
 * aprovada em 30/11/2026). Franquia, indenização e composição ficam fora.
 */
export function ValorPrejuizo({ sinistro }: { sinistro: Sinistro }) {
  return (
    <section aria-labelledby="titulo-prejuizo" className={CLASSE_CARTAO}>
      <h2 id="titulo-prejuizo" className="text-subtitulo text-preto">
        {SINISTRO_TITULO_PREJUIZO}
      </h2>
      <p className="mt-2.5 text-corpo-denso text-texto-secundario">{SINISTRO_PREJUIZO_TOTAL}</p>
      {sinistro.valorPrejuizo === null ? (
        <p className="mt-1 text-corpo text-texto-secundario">{SINISTRO_SEM_PREJUIZO}</p>
      ) : (
        <>
          <p className="mt-1 text-numero-grande largura-125 text-preto tabular-nums">{sinistro.valorPrejuizoStr}</p>
          <p className="mt-1 text-corpo-denso text-texto-secundario">{SINISTRO_PREJUIZO_ESTIMADO}</p>
        </>
      )}
    </section>
  );
}

/** Uma mudança do histórico: quem fez (com "funcionário" quando não é a seguradora), quando, a observação e a mudança. */
function ItemHistorico({ registro }: { registro: RegistroHistoricoSinistro }) {
  const daSeguradora = registro.origem === 'SEGURADORA';
  const mudanca = textoMudanca(
    registro.statusAnterior ? ROTULO_STATUS_SINISTRO[registro.statusAnterior] : null,
    ROTULO_STATUS_SINISTRO[registro.statusNovo],
  );
  return (
    <li className="flex flex-col gap-1 border-t border-linha py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p>
          <span className="font-bold text-preto">{registro.autor}</span>
          {!daSeguradora && <span className="text-texto-secundario">{`, ${SINISTRO_ORIGEM_FUNCIONARIO.toLowerCase()}`}</span>}
        </p>
        <time className="text-corpo-denso text-texto-secundario">{registro.dataAlteracaoStr}</time>
      </div>
      {registro.observacao && <p className="text-texto-apoio-escuro">{`“${registro.observacao}”`}</p>}
      <p className="text-corpo-denso text-texto-secundario">{mudanca}</p>
    </li>
  );
}

/** "Histórico de atualizações do sinistro": da mudança mais recente para a mais antiga. */
export function HistoricoAtualizacoes({ registros }: { registros: readonly RegistroHistoricoSinistro[] }) {
  return (
    <section aria-labelledby="titulo-historico" className="flex flex-col gap-4 border-t border-linha pt-7">
      <h2 id="titulo-historico" className="text-titulo-secao text-preto">
        {SINISTRO_TITULO_HISTORICO}
      </h2>
      {registros.length === 0 ? (
        <p className="text-corpo-denso text-texto-secundario">{SINISTRO_HISTORICO_VAZIO}</p>
      ) : (
        <ol className="flex flex-col" aria-label={SINISTRO_TITULO_HISTORICO}>
          {registros.map((registro) => (
            <ItemHistorico key={registro.idSinistroHistorico} registro={registro} />
          ))}
        </ol>
      )}
    </section>
  );
}
