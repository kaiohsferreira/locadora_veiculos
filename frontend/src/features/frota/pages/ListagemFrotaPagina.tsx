import { useRef, useState } from 'react';
import { ConteudoBackOffice } from '@/components/backoffice';
import { EstadoErro } from '@/components/ui';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa } from '@/lib/fotosVeiculo';
import { MENSAGEM_FROTA_ERRO_LISTA, MENSAGEM_FROTA_TITULO_PAGINA } from '@/lib/mensagens';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { podeTrocarStatusVeiculo } from '@/features/frota/status/menuOperacional';
import { podeCadastrarEditarVeiculo } from '@/features/frota/permissoes';
import { useTrocaStatusFrota } from '@/features/frota/hooks/useTrocaStatusFrota';
import { PERIODO_PADRAO_VISAO_GERAL } from '@/types/painel';
import { usePainelVisaoGeral } from '@/features/visao-geral/hooks/usePainelVisaoGeral';
import { contarPilulasFrota } from '@/features/frota/cartoes/cartoesFrota';
import { AvisoFotoCapaFrota } from '@/features/frota/componentes/AvisoFotoCapaFrota';
import { AvisoResumoFrota } from '@/features/frota/componentes/AvisoResumoFrota';
import { BarraFiltrosListagemFrota } from '@/features/frota/componentes/BarraFiltrosListagemFrota';
import { CabecalhoFrota } from '@/features/frota/componentes/CabecalhoFrota';
import { ConfirmacaoBaixaFrota } from '@/features/frota/componentes/ConfirmacaoBaixaFrota';
import { EstadoVazioFrota } from '@/features/frota/componentes/EstadoVazioFrota';
import { PilulasStatusFrota } from '@/features/frota/componentes/PilulasStatusFrota';
import { RodapeListagemFrota } from '@/features/frota/componentes/RodapeListagemFrota';
import { TabelaListagemVeiculos } from '@/features/frota/componentes/TabelaListagemVeiculos';
import { useCategorias } from '@/features/frota/hooks/useCategorias';
import { useFiltrosFrota } from '@/features/frota/listagem/useFiltrosFrota';
import { montarOpcoesCategoriaFrota } from '@/features/frota/listagem/opcoesListagemFrota';
import { temFiltroFrotaAplicado } from '@/features/frota/listagem/parametrosListagemFrota';

/**
 * P1-FE-02 · Lista da frota (protótipo BoFrotaLista). Cabeçalho, pílulas de situação com a contagem, barra de busca e
 * categoria, a tabela paginada e o rodapé. Mesmas consultas, filtros e troca de status do Painel, que fica na mesma
 * rota-pai de filtros: trocar de tela mantém a busca, a categoria e a situação.
 */
export default function ListagemFrotaPagina() {
  useTituloDocumento(MENSAGEM_FROTA_TITULO_PAGINA);
  const { cargo, somenteConsulta } = usePermissoes();
  /** Área da tabela (seção): destino do foco depois da troca de status. */
  const refAreaTabela = useRef<HTMLElement>(null);
  const troca = useTrocaStatusFrota(refAreaTabela);
  const filtros = useFiltrosFrota();
  const { estado, consulta, rodape, temFiltroNaLista, consultaLocadora } = filtros;
  const dados = consulta.data;
  /** Locadora do filtro da equipe: as contagens seguem a mesma escolha da lista (undefined fora da equipe). */
  const idLocadoraConsulta = consultaLocadora.ativo ? consultaLocadora.idLocadora : undefined;
  const painel = usePainelVisaoGeral(PERIODO_PADRAO_VISAO_GERAL, idLocadoraConsulta);
  const categorias = useCategorias();
  /** Uma nova consulta por visita quando uma capa falha (ver `aoFalharFotoCapa`). */
  const [controleFoto] = useState(criarControleNovaConsultaFoto);

  /** Só GESTOR_FROTA e ADMINISTRADOR veem o menu de ações (o servidor confere de novo). A equipe não troca status. */
  const podeTrocar = podeTrocarStatusVeiculo(cargo, somenteConsulta);
  /**
   * Cadastrar e editar veículo: só GESTOR_FROTA e ADMINISTRADOR (Z8). Sem isso, quem não edita vê o olho (abre o veículo
   * em modo leitura). A equipe da plataforma só consulta.
   */
  const podeCadastrar = podeCadastrarEditarVeiculo(cargo, somenteConsulta);
  const contagens = contarPilulasFrota(painel.data?.frotaPorSituacao);
  const opcoesCategoria = montarOpcoesCategoriaFrota(categorias.data?.itens);
  /** Filtro "Locadora" só para a equipe da plataforma; "Limpar" também volta a locadora para "Todas". */
  const filtroLocadora = consultaLocadora.ativo ? (
    <div className="min-w-[180px]">
      <FiltroLocadoraConsulta consulta={consultaLocadora} altura="padrao" />
    </div>
  ) : undefined;
  const podeLimpar = temFiltroFrotaAplicado(estado.filtros) || consultaLocadora.idLocadora !== null;

  function aoFalharFoto() {
    aoFalharFotoCapa(controleFoto, () => void consulta.refetch());
  }

  const erroCapa = primeiraMensagemErroFotoCapa(dados?.itens ?? []);

  return (
    <ConteudoBackOffice>
      <CabecalhoFrota podeCadastrar={podeCadastrar} />

      {painel.isError && (
        <AvisoResumoFrota carregando={painel.isFetching} aoTentarNovamente={() => void painel.refetch()} />
      )}

      <PilulasStatusFrota
        valorSelecionado={estado.filtros.status}
        contagens={contagens}
        aoEscolher={(status) => filtros.mudarFiltro({ status })}
      />

      <BarraFiltrosListagemFrota
        busca={estado.filtros.busca}
        aoMudarBusca={filtros.digitarBusca}
        opcoesCategoria={opcoesCategoria}
        idCategoria={estado.filtros.idCategoria}
        aoMudarCategoria={(idCategoria) => filtros.mudarFiltro({ idCategoria })}
        erroCategorias={categorias.isError}
        aoTentarCategorias={() => void categorias.refetch()}
        podeLimpar={podeLimpar}
        aoLimpar={filtros.limparFiltros}
        filtroLocadora={filtroLocadora}
      />

      <section ref={refAreaTabela} tabIndex={-1} className="flex min-w-0 flex-col focus:outline-none">
        {consulta.isError && !dados ? (
          <EstadoErro
            titulo={MENSAGEM_FROTA_ERRO_LISTA}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <>
            {erroCapa !== null && <AvisoFotoCapaFrota mensagem={erroCapa} />}
            <TabelaListagemVeiculos
              itens={dados?.itens ?? []}
              carregando={consulta.isPending}
              aoFalharFotoCapa={aoFalharFoto}
              podeEditar={podeCadastrar}
              mostrarLocadora={consultaLocadora.ativo}
              opcoesLocadora={consultaLocadora.opcoes.data?.itens}
              vazio={<EstadoVazioFrota comFiltro={temFiltroNaLista} aoLimpar={filtros.limparFiltros} podeCadastrar={podeCadastrar} />}
              acoesStatus={
                podeTrocar ? { idEmAndamento: troca.idEmAndamento, aoEscolher: troca.aoEscolherItem } : undefined
              }
            />
            {rodape && (
              <RodapeListagemFrota
                pagina={rodape.pagina}
                tamanhoPagina={rodape.tamanhoPagina}
                total={rodape.total}
                desabilitada={consulta.isFetching}
                aoMudarPagina={filtros.mudarPagina}
                aoMudarLinhas={filtros.mudarLinhas}
              />
            )}
          </>
        )}
      </section>

      <ConfirmacaoBaixaFrota
        paraBaixa={troca.paraBaixa}
        pendente={troca.pendente}
        aoCancelar={troca.cancelarBaixa}
        aoConfirmar={troca.confirmarBaixa}
      />
    </ConteudoBackOffice>
  );
}
