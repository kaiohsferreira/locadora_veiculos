import { useRef, useState } from 'react';
import { ConteudoBackOffice } from '@/components/backoffice';
import { BarraProporcional, EstadoErro } from '@/components/ui';
import type { ParteBarra } from '@/components/ui/BarraProporcional';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { formatarNumero } from '@/lib/formatters';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa } from '@/lib/fotosVeiculo';
import {
  MENSAGEM_FROTA_ERRO_LISTA,
  MENSAGEM_FROTA_ETIQUETA_DISPONIVEL,
  MENSAGEM_FROTA_GRAFICO_ROTULO,
  MENSAGEM_FROTA_NOVOS_NO_MES,
  MENSAGEM_FROTA_PILULA_LOCADOS,
  MENSAGEM_FROTA_PILULA_MANUTENCAO,
  MENSAGEM_FROTA_PILULA_RESERVADOS,
  MENSAGEM_FROTA_TITULO_PAGINA,
} from '@/lib/mensagens';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { podeTrocarStatusVeiculo } from '@/features/frota/status/menuOperacional';
import { podeCadastrarEditarVeiculo } from '@/features/frota/permissoes';
import { useTrocaStatusFrota } from '@/features/frota/hooks/useTrocaStatusFrota';
import { PERIODO_PADRAO_VISAO_GERAL } from '@/types/painel';
import { usePainelVisaoGeral } from '@/features/visao-geral/hooks/usePainelVisaoGeral';
import { contarPilulasFrota } from '@/features/frota/cartoes/cartoesFrota';
import { AvisoFotoCapaFrota } from '@/features/frota/componentes/AvisoFotoCapaFrota';
import { AvisoResumoFrota } from '@/features/frota/componentes/AvisoResumoFrota';
import { CabecalhoFrota } from '@/features/frota/componentes/CabecalhoFrota';
import { ConfirmacaoBaixaFrota } from '@/features/frota/componentes/ConfirmacaoBaixaFrota';
import { DetalheVeiculoFrota } from '@/features/frota/componentes/DetalheVeiculoFrota';
import { EstadoVazioFrota } from '@/features/frota/componentes/EstadoVazioFrota';
import { FiltrosListagemFrota } from '@/features/frota/componentes/FiltrosListagemFrota';
import { PilulasStatusFrota } from '@/features/frota/componentes/PilulasStatusFrota';
import { RodapeListagemFrota } from '@/features/frota/componentes/RodapeListagemFrota';
import { TabelaVeiculos } from '@/features/frota/componentes/TabelaVeiculos';
import { useCategorias } from '@/features/frota/hooks/useCategorias';
import { useFiltrosFrota } from '@/features/frota/listagem/useFiltrosFrota';
import { montarOpcoesCategoriaFrota } from '@/features/frota/listagem/opcoesListagemFrota';

/**
 * Partes da barra de distribuição (protótipo Frota): a frota por situação, em proporção. Quem não tem contagem (resumo
 * carregando ou com erro) não recebe a barra.
 */
function montarPartesDistribuicao(contagens: Record<string, number>): ParteBarra[] {
  return [
    { chave: 'LOCADO', rotulo: MENSAGEM_FROTA_PILULA_LOCADOS, valor: contagens.LOCADO ?? 0, situacao: 'neutra', textoValor: formatarNumero(contagens.LOCADO ?? 0) },
    { chave: 'DISPONIVEL', rotulo: MENSAGEM_FROTA_ETIQUETA_DISPONIVEL, valor: contagens.DISPONIVEL ?? 0, situacao: 'disponivel', textoValor: formatarNumero(contagens.DISPONIVEL ?? 0) },
    { chave: 'RESERVADO', rotulo: MENSAGEM_FROTA_PILULA_RESERVADOS, valor: contagens.RESERVADO ?? 0, situacao: 'reservada', textoValor: formatarNumero(contagens.RESERVADO ?? 0) },
    { chave: 'MANUTENCAO', rotulo: MENSAGEM_FROTA_PILULA_MANUTENCAO, valor: contagens.MANUTENCAO ?? 0, situacao: 'pendente', textoValor: formatarNumero(contagens.MANUTENCAO ?? 0) },
  ];
}

/**
 * P1-FE-01 · Gestão de frota, Painel (protótipo Frota). Cabeçalho, barra da distribuição por situação, pílulas com a
 * contagem, busca e categoria, e a tabela da frota à esquerda com o painel de detalhe do veículo selecionado à direita.
 * A troca de status (e a baixa, com confirmação) vem de useTrocaStatusFrota, como na Lista.
 */
export default function PainelFrotaPagina() {
  useTituloDocumento(MENSAGEM_FROTA_TITULO_PAGINA);
  const { cargo, somenteConsulta } = usePermissoes();
  /** Área da tabela (seção): destino do foco depois da troca de status. */
  const refAreaTabela = useRef<HTMLElement>(null);
  const troca = useTrocaStatusFrota(refAreaTabela);
  const filtros = useFiltrosFrota();
  const { estado, consulta, rodape, temFiltroNaLista, consultaLocadora } = filtros;
  const dados = consulta.data;
  /** Locadora do filtro da equipe: a distribuição segue a mesma escolha da lista (undefined fora da equipe). */
  const idLocadoraConsulta = consultaLocadora.ativo ? consultaLocadora.idLocadora : undefined;
  const painel = usePainelVisaoGeral(PERIODO_PADRAO_VISAO_GERAL, idLocadoraConsulta);
  const categorias = useCategorias();
  /** Uma nova consulta por visita quando uma capa falha (ver `aoFalharFotoCapa`). */
  const [controleFoto] = useState(criarControleNovaConsultaFoto);
  /** Veículo marcado na tabela; sem marcação, o painel de detalhe mostra o primeiro da página. */
  const [idSelecionado, setIdSelecionado] = useState<number | null>(null);

  /** Só GESTOR_FROTA e ADMINISTRADOR veem o menu de ações (o servidor confere de novo). A equipe não troca status. */
  const podeTrocar = podeTrocarStatusVeiculo(cargo, somenteConsulta);
  /** Cadastrar e editar veículo: só GESTOR_FROTA e ADMINISTRADOR (Z8). A equipe da plataforma só consulta. */
  const podeCadastrar = podeCadastrarEditarVeiculo(cargo, somenteConsulta);
  /** Filtro "Locadora" só para a equipe da plataforma; fora dela, a barra fica como antes. */
  const filtroLocadora = consultaLocadora.ativo ? (
    <div className="min-w-[180px]">
      <FiltroLocadoraConsulta consulta={consultaLocadora} altura="padrao" />
    </div>
  ) : undefined;
  const contagens = contarPilulasFrota(painel.data?.frotaPorSituacao);
  const partes = contagens === null ? null : montarPartesDistribuicao(contagens);
  const totalDistribuicao = partes === null ? 0 : partes.reduce((soma, parte) => soma + parte.valor, 0);
  const opcoesCategoria = montarOpcoesCategoriaFrota(categorias.data?.itens);

  function aoFalharFoto() {
    aoFalharFotoCapa(controleFoto, () => void consulta.refetch());
  }

  const erroCapa = primeiraMensagemErroFotoCapa(dados?.itens ?? []);
  const itens = dados?.itens ?? [];
  const veiculoSelecionado = itens.find((veiculo) => veiculo.idVeiculo === idSelecionado) ?? itens[0] ?? null;

  /** Veículos novos no mês (protótipo Frota, "+14 novos neste mês"). Some quando o servidor não manda o campo. */
  const novosNoMes = painel.data?.veiculosNovosNoMes;

  return (
    <ConteudoBackOffice>
      <CabecalhoFrota podeCadastrar={podeCadastrar} />

      {painel.isError && (
        <AvisoResumoFrota carregando={painel.isFetching} aoTentarNovamente={() => void painel.refetch()} />
      )}

      {partes !== null && totalDistribuicao > 0 && (
        <BarraProporcional partes={partes} rotuloGrafico={MENSAGEM_FROTA_GRAFICO_ROTULO} />
      )}

      <div className="flex flex-col gap-2">
        <PilulasStatusFrota
          valorSelecionado={estado.filtros.status}
          contagens={contagens}
          aoEscolher={(status) => filtros.mudarFiltro({ status })}
        />
        {typeof novosNoMes === 'number' && (
          <p className="text-apoio-leitura text-texto-secundario">
            +{formatarNumero(novosNoMes)} {MENSAGEM_FROTA_NOVOS_NO_MES}
          </p>
        )}
      </div>

      <FiltrosListagemFrota
        busca={estado.filtros.busca}
        aoMudarBusca={filtros.digitarBusca}
        opcoesCategoria={opcoesCategoria}
        idCategoria={estado.filtros.idCategoria}
        aoMudarCategoria={(idCategoria) => filtros.mudarFiltro({ idCategoria })}
        erroCategorias={categorias.isError}
        aoTentarCategorias={() => void categorias.refetch()}
        filtroLocadora={filtroLocadora}
      />

      <div className="flex flex-wrap items-start gap-6">
        <section
          ref={refAreaTabela}
          tabIndex={-1}
          className="flex min-w-0 flex-[1_1_520px] flex-col focus:outline-none"
        >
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
              <TabelaVeiculos
                itens={itens}
                carregando={consulta.isPending}
                aoFalharFotoCapa={aoFalharFoto}
                categorias={categorias.data?.itens}
                idSelecionado={veiculoSelecionado?.idVeiculo ?? null}
                aoSelecionar={setIdSelecionado}
                mostrarLocadora={consultaLocadora.ativo}
                opcoesLocadora={consultaLocadora.opcoes.data?.itens}
                vazio={<EstadoVazioFrota comFiltro={temFiltroNaLista} aoLimpar={filtros.limparFiltros} podeCadastrar={podeCadastrar} />}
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

        <DetalheVeiculoFrota
          veiculo={veiculoSelecionado}
          podeEditar={podeCadastrar}
          acoesStatus={podeTrocar ? { idEmAndamento: troca.idEmAndamento, aoEscolher: troca.aoEscolherItem } : undefined}
        />
      </div>

      <ConfirmacaoBaixaFrota
        paraBaixa={troca.paraBaixa}
        pendente={troca.pendente}
        aoCancelar={troca.cancelarBaixa}
        aoConfirmar={troca.confirmarBaixa}
      />
    </ConteudoBackOffice>
  );
}
