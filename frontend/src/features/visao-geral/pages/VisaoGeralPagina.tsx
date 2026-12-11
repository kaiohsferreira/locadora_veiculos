import { useState } from 'react';
import { EstadoErro } from '@/components/ui';
import { ConteudoBackOffice } from '@/components/backoffice';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { CARGOS_VER_PAINEL_FINANCEIRO } from '@/features/financeiro/permissoes';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_PAINEL_CARREGANDO_RESUMO,
  MENSAGEM_PAINEL_ERRO_CARREGAR,
  MENSAGEM_PAINEL_TITULO_PAGINA,
} from '@/lib/mensagens';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { cargoPermitido, usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { PERIODO_PADRAO_VISAO_GERAL, type PeriodoVisaoGeral } from '@/types/painel';
import { CabecalhoVisao } from '@/features/visao-geral/componentes/CabecalhoVisao';
import { FaixaBoasVindas, PrimeirosPassos } from '@/features/visao-geral/componentes/PrimeiroAcesso';
import { IndicadoresVisao } from '@/features/visao-geral/componentes/IndicadoresVisao';
import { ResumoVisao } from '@/features/visao-geral/componentes/ResumoVisao';
import { SituacaoFrota } from '@/features/visao-geral/componentes/SituacaoFrota';
import { usePainelVisaoGeral } from '@/features/visao-geral/hooks/usePainelVisaoGeral';
import { montarBlocosResumo, montarNotaValores } from '@/features/visao-geral/frases';
import { montarCartoesIndicadores } from '@/features/visao-geral/indicadores';
import { prepararPrimeiroAcesso } from '@/features/visao-geral/primeirosPassos';
import { montarSaudacao } from '@/features/visao-geral/saudacao';
import { escolherVariante } from '@/features/visao-geral/variante';

/**
 * P11-FE-01 · Visão geral da locadora (redesign O1). Tela 39 (completa: frases do resumo e situação da frota) ou tela 40
 * (primeiro acesso), pela flag `primeiroAcesso` da resposta. Trocar o período refaz só a consulta: o cabeçalho e o
 * seletor ficam na tela.
 */
export default function VisaoGeralPagina() {
  useTituloDocumento(MENSAGEM_PAINEL_TITULO_PAGINA);
  const { usuario } = useAutenticacao();
  const { cargo } = usePermissoes();
  const podeVerFinanceiro = cargoPermitido(cargo, CARGOS_VER_PAINEL_FINANCEIRO);
  const [periodo, setPeriodo] = useState<PeriodoVisaoGeral>(PERIODO_PADRAO_VISAO_GERAL);
  /** Data e hora da abertura da tela: a saudação e a data não mudam a cada renderização. */
  const [agora] = useState(() => new Date());
  /** Filtro "Locadora" só para a equipe da plataforma: o resumo respeita a locadora escolhida nesta tela. */
  const consultaLocadora = useConsultaPlataforma();
  const idLocadoraConsulta = consultaLocadora.ativo ? consultaLocadora.idLocadora : undefined;
  const filtroLocadora = consultaLocadora.ativo ? (
    <FiltroLocadoraConsulta consulta={consultaLocadora} variante="padrao" />
  ) : undefined;
  const consulta = usePainelVisaoGeral(periodo, idLocadoraConsulta);
  const dados = consulta.data;
  const nomeLocadora = usuario?.empresaNomeFantasia;
  const carregandoResumo = consulta.isPending ? (
    <output className="sr-only">{MENSAGEM_PAINEL_CARREGANDO_RESUMO}</output>
  ) : null;

  // Tela 40: a flag vem da própria resposta. Com erro, a tela 39 (com o aviso) é a que mostra o erro e o período.
  // A equipe da plataforma (consulta ativa) fica sempre na tela 39: a tela 40 cumprimenta com a operadora e tem ações da
  // locadora, e trocar de locadora não pode trocar o select de lugar.
  if (!consultaLocadora.ativo && dados !== undefined && !consulta.isError && escolherVariante(dados) === 'primeiro-acesso') {
    const { progresso, passos } = prepararPrimeiroAcesso(dados.primeiroAcesso);
    return (
      <ConteudoBackOffice>
        <div className="flex flex-col gap-6" aria-busy={consulta.isFetching || undefined}>
          <FaixaBoasVindas nomeLocadora={nomeLocadora} progresso={progresso} />
          <PrimeirosPassos passos={passos} />
          <IndicadoresVisao cartoes={montarCartoesIndicadores(dados, { primeiroAcesso: true })} />
        </div>
      </ConteudoBackOffice>
    );
  }

  return (
    <ConteudoBackOffice>
      <CabecalhoVisao
        saudacao={montarSaudacao(agora.getHours(), usuario?.nome)}
        dataHoje={agora}
        periodo={periodo}
        aoMudarPeriodo={setPeriodo}
        filtroLocadora={filtroLocadora}
      />
      {carregandoResumo}

      {consulta.isError ? (
        <section className="rounded-painel border border-linha">
          <EstadoErro
            titulo={MENSAGEM_PAINEL_ERRO_CARREGAR}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        </section>
      ) : (
        <div
          className="flex flex-wrap items-start gap-x-16 gap-y-12"
          aria-busy={consulta.isFetching || undefined}
        >
          <ResumoVisao
            blocos={dados ? montarBlocosResumo(dados, { periodo, podeVerFinanceiro }) : undefined}
            nota={dados ? montarNotaValores(dados) : null}
          />
          <SituacaoFrota dados={dados} />
        </div>
      )}
    </ConteudoBackOffice>
  );
}
