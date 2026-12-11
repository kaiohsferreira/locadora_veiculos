import { useState } from 'react';
import { ConteudoBackOffice } from '@/components/backoffice';
import { BotaoLink, EstadoErro, Paginacao } from '@/components/ui';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { CARGOS_OPERAR_MANUTENCAO } from '@/features/manutencao/permissoes';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_FINANCEIRO_LINK_CUSTOS,
  MENSAGEM_FINANCEIRO_RODAPE_ITENS,
  MENSAGEM_FINANCEIRO_TITULO_DOCUMENTO,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { AbaTitulosFinanceiros, TituloFinanceiro } from '@/types/painelFinanceiro';
import {
  useIndicadoresFinanceiros,
  useTitulosFinanceiros,
} from '@/features/financeiro/hooks/usePainelFinanceiro';
import { ajustarPaginaAoTotal, ehTituloExibivel } from '@/features/financeiro/painel/regrasPainelFinanceiro';
import { AbasTitulosFinanceiras } from '@/features/financeiro/painel/componentes/AbasTitulosFinanceiros';
import { CabecalhoPainelFinanceiro } from '@/features/financeiro/painel/componentes/CabecalhoPainelFinanceiro';
import { CartoesIndicadoresFinanceiros } from '@/features/financeiro/painel/componentes/CartoesIndicadoresFinanceiros';
import { ModalDarBaixa } from '@/features/financeiro/painel/componentes/ModalDarBaixa';
import { TabelaTitulosFinanceiras } from '@/features/financeiro/painel/componentes/TabelaTitulosFinanceiros';

/** Linhas por página da tabela (tamanho fixo na versão mínima: o desenho não tem seletor de linhas). */
const TAMANHO_PAGINA_TITULOS = 20;
const PRIMEIRA_PAGINA = 1;

/**
 * P7-FE-01 · Contas a receber (tela 09, versão mínima: decisão P12 do Kaio; redesign de 11/12/2026 com o protótipo
 * BoFinanceiro). Cabeçalho com período e link de custos, resumo do mês (faixa e quatro números), abas com contadores,
 * tabela paginada e o diálogo de baixa. Cada bloco tem o seu estado de carregando, vazio e erro; um erro num bloco não
 * derruba os outros. Acesso só FINANCEIRO e ADMINISTRADOR (o servidor confere de novo). O link de custos aparece só para
 * quem tem acesso à tela de custos (mesmos cargos da rota). Equipe da plataforma (contrato consulta-plataforma-telas-padrao):
 * filtro e coluna "Locadora", a mesma locadora nos indicadores e na tabela, e só consulta (sem o botão de baixa).
 */
export default function PainelFinanceiroPagina() {
  useTituloDocumento(MENSAGEM_FINANCEIRO_TITULO_DOCUMENTO);
  const [aba, setAba] = useState<AbaTitulosFinanceiros>('TODOS');
  const [pagina, setPagina] = useState(PRIMEIRA_PAGINA);
  const [baixando, setBaixando] = useState<TituloFinanceiro | null>(null);
  const { cargo, somenteConsulta } = usePermissoes();
  const consulta = useConsultaPlataforma(() => setPagina(PRIMEIRA_PAGINA));
  // O link de custos segue os cargos da própria rota da tela de custos; quem não os tem não vê o link.
  const podeVerCustos = cargo !== null && CARGOS_OPERAR_MANUTENCAO.includes(cargo);

  // Só a equipe manda a locadora (null = Todas). Para os demais, o parâmetro nem existe: a chamada é a de sempre.
  const escopoLocadora = consulta.ativo ? { idLocadora: consulta.idLocadora } : {};
  const indicadores = useIndicadoresFinanceiros(consulta.ativo ? consulta.idLocadora : undefined);
  const titulos = useTitulosFinanceiros({ aba, pagina, tamanhoPagina: TAMANHO_PAGINA_TITULOS, ...escopoLocadora });

  const dadosIndicadores = indicadores.data;
  const erroIndicadores = indicadores.isError && dadosIndicadores === undefined;
  const dadosTitulos = titulos.data;
  const erroTitulos = titulos.isError && dadosTitulos === undefined;
  const itensExibidos = (dadosTitulos?.pagina.itens ?? []).filter(ehTituloExibivel);

  // Página além da última (ex.: a última linha dela saiu da lista depois da baixa): volta para a última que existe. Feito
  // durante o render, como o React indica para estado derivado (mesmo padrão da tela de equipe); não há efeito nem laço.
  if (dadosTitulos !== undefined) {
    const paginaExistente = ajustarPaginaAoTotal(pagina, dadosTitulos.pagina.total, TAMANHO_PAGINA_TITULOS);
    if (paginaExistente !== pagina) setPagina(paginaExistente);
  }

  function mudarAba(novaAba: AbaTitulosFinanceiros) {
    setAba(novaAba);
    setPagina(PRIMEIRA_PAGINA);
  }

  return (
    <ConteudoBackOffice>
      <CabecalhoPainelFinanceiro
        periodo={
          dadosIndicadores === undefined
            ? undefined
            : { deStr: dadosIndicadores.deStr, ateStr: dadosIndicadores.ateStr }
        }
        carregandoPeriodo={indicadores.isPending}
        filtroLocadora={
          consulta.ativo ? <FiltroLocadoraConsulta consulta={consulta} variante="padrao" /> : undefined
        }
        linkCustos={
          podeVerCustos ? (
            <BotaoLink to={CAMINHOS.custoResultadoFrota} variante="contorno" tamanho="medio">
              {MENSAGEM_FINANCEIRO_LINK_CUSTOS}
            </BotaoLink>
          ) : undefined
        }
      />

      <CartoesIndicadoresFinanceiros
        indicadores={dadosIndicadores}
        carregando={indicadores.isPending}
        erro={erroIndicadores}
        mensagemErro={erroIndicadores ? obterMensagemErro(indicadores.error) : null}
        tentando={indicadores.isFetching}
        aoTentarNovamente={() => void indicadores.refetch()}
      />

      <section id="titulos" className="flex flex-col gap-5">
        <AbasTitulosFinanceiras
          abaAtual={aba}
          contadores={
            dadosTitulos === undefined
              ? undefined
              : {
                  quantidadeTodos: dadosTitulos.quantidadeTodos,
                  quantidadeEmAtraso: dadosTitulos.quantidadeEmAtraso,
                  quantidadeVenceHoje: dadosTitulos.quantidadeVenceHoje,
                }
          }
          aoMudarAba={mudarAba}
        />

        {erroTitulos ? (
          <EstadoErro
            mensagem={obterMensagemErro(titulos.error)}
            aoTentarNovamente={() => void titulos.refetch()}
            tentando={titulos.isFetching}
          />
        ) : (
          <>
            <TabelaTitulosFinanceiras
              itens={itensExibidos}
              carregando={titulos.isPending}
              aoDarBaixa={somenteConsulta ? undefined : setBaixando}
              locadoras={consulta.ativo ? { opcoes: consulta.opcoes.data?.itens } : undefined}
            />
            {/* Sem linhas, o rodapé não aparece: a tabela já mostra o vazio (um só texto, como no desenho). */}
            {dadosTitulos !== undefined && dadosTitulos.pagina.total > 0 && (
              <Paginacao
                variante="textual"
                pagina={dadosTitulos.pagina.pagina}
                tamanhoPagina={dadosTitulos.pagina.tamanhoPagina}
                total={dadosTitulos.pagina.total}
                aoMudarPagina={setPagina}
                desabilitada={titulos.isFetching}
                rotuloItens={MENSAGEM_FINANCEIRO_RODAPE_ITENS}
              />
            )}
          </>
        )}
      </section>

      {baixando !== null && <ModalDarBaixa titulo={baixando} aoFechar={() => setBaixando(null)} />}
    </ConteudoBackOffice>
  );
}
