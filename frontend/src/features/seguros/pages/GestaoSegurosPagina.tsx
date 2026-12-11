import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { Botao, EstadoErro, EstadoVazio, Paginacao } from '@/components/ui';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { FiltroPlaca, FiltroSituacao } from '@/features/seguros/componentes/FiltrosSeguros';
import { ListaSinistros } from '@/features/seguros/componentes/ListaSinistros';
import { useSinistrosEmAberto } from '@/features/seguros/hooks/useSinistros';
import { PainelApolice, type ModoPainelApolice } from '@/features/seguros/componentes/PainelApolice';
import { ResumoSeguros } from '@/features/seguros/componentes/ResumoSeguros';
import { TabelaApolices } from '@/features/seguros/componentes/TabelaApolices';
import { useApolices, useTotalApolices } from '@/features/seguros/hooks/useApolices';
import {
  escreverFiltrosSeguros,
  lerFiltrosSeguros,
  montarFiltroApolices,
  OPCOES_ITENS_POR_PAGINA,
  type EstadoFiltrosSeguros,
} from '@/features/seguros/regras/enderecoSeguros';
import { podeGerirApolices } from '@/features/seguros/permissoes';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  SEGUROS_BOTAO_NOVA,
  SEGUROS_ERRO_LISTA,
  SEGUROS_ITENS_POR_PAGINA,
  SEGUROS_RODAPE_ITENS,
  SEGUROS_SUBTITULO,
  SEGUROS_TITULO_DOCUMENTO,
  SEGUROS_TITULO_LISTA,
  SEGUROS_TITULO_PAGINA,
  SEGUROS_VAZIO_A_VENCER_TITULO,
  SEGUROS_VAZIO_FILTRO_TEXTO,
  SEGUROS_VAZIO_TEXTO,
  SEGUROS_VAZIO_TITULO,
  SEGUROS_VAZIO_VEICULO_TITULO,
  SEGUROS_VER_TODAS,
  textoQuantidadeApolices,
} from '@/lib/mensagensSeguros';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { Apolice, VeiculoPlaca } from '@/types/seguros';

/** Seletor "Itens por página" do rodapé da tabela de apólices. */
function ItensPorPagina({ valor, aoMudar }: { valor: number; aoMudar: (tamanho: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-corpo-denso text-texto-secundario">
      {SEGUROS_ITENS_POR_PAGINA}
      <select
        value={valor}
        onChange={(evento) => aoMudar(Number(evento.target.value))}
        className="h-11 rounded-controle border-1.5 border-borda-campo bg-branco px-2 text-corpo-denso text-preto"
      >
        {OPCOES_ITENS_POR_PAGINA.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * P9-FE-01 · Gestão de seguros (RF-41), no back office, protótipo BoSeguros. Cabeçalho com o título, o subtítulo e
 * "Cadastrar apólice"; um resumo em frase com as quantidades (e o trecho "vencem em até 60 dias", que liga o filtro);
 * a seção "Apólices da frota em vigência" com a busca por placa e o filtro "Todas (N)" / "Vencendo em breve (N)"; a
 * tabela paginada no servidor e, abaixo, a lista de sinistros. A gaveta lateral cadastra e edita. Filtros, página e itens
 * por página ficam no endereço. O status sempre aparece com texto, a partir do que o servidor calculou.
 *
 * Fora do desenho por não existirem no sistema: busca rápida do topo e seletor de pátio, "Exportar Relatório Geral", a
 * busca única com os filtros de seguradora, vigência, status e categoria, "Renovar" e ações em lote, e os cartões de
 * integração EDI, renovações em lote e abertura de sinistro. Trilha de navegação: o protótipo não tem; fica de fora.
 */
export default function GestaoSegurosPagina() {
  useTituloDocumento(SEGUROS_TITULO_DOCUMENTO);
  const { cargo, somenteConsulta } = usePermissoes();
  /**
   * Criar e alterar apólice: só GESTOR_FROTA e ADMINISTRADOR (Z7). Quem só lê não vê os botões. Para a equipe da plataforma
   * (somente consulta), nenhum botão de gravação aparece. O servidor confere de novo.
   */
  const podeGerir = podeGerirApolices(cargo, somenteConsulta);
  const [parametros, setParametros] = useSearchParams();
  const chaveEndereco = parametros.toString();
  /**
   * Locadora da equipe da plataforma (`?locadora=`). Fora da equipe, fica `undefined`: a chave e a URL são as de sempre.
   * Dentro da equipe, `null` é "Todas" e o número é a locadora escolhida.
   */
  const consultaLocadora = useConsultaPlataforma();
  const idLocadora = consultaLocadora.ativo ? consultaLocadora.idLocadora : undefined;
  const estado = useMemo(
    () => ({ ...lerFiltrosSeguros(new URLSearchParams(chaveEndereco)), idLocadora }),
    [chaveEndereco, idLocadora],
  );

  const consulta = useApolices(montarFiltroApolices(estado));
  const totalCadastradas = useTotalApolices(false, idLocadora);
  const totalAVencer = useTotalApolices(true, idLocadora);
  // Mesma locadora da lista de sinistros abaixo, para o número da frase bater com a lista.
  const sinistrosAbertos = useSinistrosEmAberto(idLocadora);

  const [painel, setPainel] = useState<ModoPainelApolice | null>(null);
  const refGatilho = useRef<HTMLElement | null>(null);

  function irPara(novo: EstadoFiltrosSeguros) {
    setParametros(escreverFiltrosSeguros(novo));
  }

  function escolherVeiculo(veiculo: VeiculoPlaca | null) {
    irPara({ ...estado, pagina: 1, veiculo: veiculo ? { idVeiculo: veiculo.idVeiculo, placa: veiculo.placa } : null });
  }

  function filtrarVeiculoDaApolice(apolice: Apolice) {
    irPara({ ...estado, pagina: 1, veiculo: { idVeiculo: apolice.idVeiculo, placa: apolice.placaVeiculo } });
  }

  function mudarSituacao(apenasAVencer: boolean) {
    irPara({ ...estado, pagina: 1, apenasAVencer });
  }

  function mudarItensPorPagina(tamanhoPagina: number) {
    irPara({ ...estado, pagina: 1, tamanhoPagina });
  }

  function verTodas() {
    irPara({ ...estado, pagina: 1, apenasAVencer: false, veiculo: null });
  }

  function abrirCadastro(gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    setPainel({ tipo: 'cadastro' });
  }

  function abrirEdicao(apolice: Apolice, gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    setPainel({ tipo: 'edicao', idSeguro: apolice.idSeguro });
  }

  const dados = consulta.data;
  const filtrado = estado.apenasAVencer || estado.veiculo !== null;
  let vazio;
  if (!filtrado) {
    // Sem o botão, a frase "Cadastre a primeira apólice" não se aplica: ela some (nenhum texto novo entra no lugar).
    vazio = (
      <EstadoVazio
        icone="shield"
        titulo={SEGUROS_VAZIO_TITULO}
        descricao={podeGerir ? SEGUROS_VAZIO_TEXTO : undefined}
        acao={
          podeGerir ? (
            <Botao icone="add" onClick={(evento) => abrirCadastro(evento.currentTarget)}>
              {SEGUROS_BOTAO_NOVA}
            </Botao>
          ) : undefined
        }
      />
    );
  } else {
    vazio = (
      <EstadoVazio
        icone="search_off"
        titulo={estado.veiculo !== null ? SEGUROS_VAZIO_VEICULO_TITULO : SEGUROS_VAZIO_A_VENCER_TITULO}
        descricao={SEGUROS_VAZIO_FILTRO_TEXTO}
        acao={
          <Botao variante="contorno" onClick={verTodas}>
            {SEGUROS_VER_TODAS}
          </Botao>
        }
      />
    );
  }

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={SEGUROS_TITULO_PAGINA}
        descricao={SEGUROS_SUBTITULO}
        acoes={
          podeGerir ? (
            <Botao icone="add" tamanho="medio" larguraTotal className="md:w-auto" onClick={(evento) => abrirCadastro(evento.currentTarget)}>
              {SEGUROS_BOTAO_NOVA}
            </Botao>
          ) : undefined
        }
      />

      <ResumoSeguros
        totalCadastradas={totalCadastradas.data?.total}
        totalAVencer={totalAVencer.data?.total}
        sinistrosEmAberto={sinistrosAbertos.data ?? undefined}
        carregando={totalCadastradas.isPending || totalAVencer.isPending}
        aoVerAVencer={() => mudarSituacao(true)}
      />

      <section className="overflow-hidden rounded-painel border border-linha bg-branco" aria-labelledby="titulo-lista-apolices">
        <div className="flex flex-col gap-4 border-b border-linha p-4 sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id="titulo-lista-apolices" className="text-titulo-secao text-preto">
                {SEGUROS_TITULO_LISTA}
              </h2>
              {dados && (
                <span className="text-corpo-denso text-texto-secundario" data-testid="selo-quantidade">
                  {textoQuantidadeApolices(dados.total)}
                </span>
              )}
            </div>
            <FiltroSituacao
              apenasAVencer={estado.apenasAVencer}
              totalTodas={totalCadastradas.data?.total}
              totalVencendo={totalAVencer.data?.total}
              aoMudarSituacao={mudarSituacao}
            />
          </div>
          <div className={consultaLocadora.ativo ? 'flex flex-col gap-4 md:flex-row md:items-start' : undefined}>
            <FiltroPlaca veiculo={estado.veiculo} aoEscolherVeiculo={escolherVeiculo} />
            {consultaLocadora.ativo && (
              <div className="w-full md:max-w-sm">
                <FiltroLocadoraConsulta consulta={consultaLocadora} ocultarRotulo={false} />
              </div>
            )}
          </div>
        </div>

        {consulta.isError && !dados ? (
          <div className="p-4 sm:p-6">
            <EstadoErro
              titulo={SEGUROS_ERRO_LISTA}
              mensagem={obterMensagemErro(consulta.error)}
              aoTentarNovamente={() => void consulta.refetch()}
              tentando={consulta.isFetching}
            />
          </div>
        ) : (
          <>
            <div className={consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <TabelaApolices
                itens={dados?.itens ?? []}
                carregando={consulta.isPending}
                vazio={vazio}
                aoEditar={podeGerir ? abrirEdicao : undefined}
                aoFiltrarVeiculo={filtrarVeiculoDaApolice}
                mostrarLocadora={consultaLocadora.ativo}
                opcoesLocadoras={consultaLocadora.opcoes.data?.itens}
              />
            </div>
            {dados && dados.total > 0 && (
              <div className="flex flex-col border-t border-linha">
                {/* Seletor numa linha própria acima da Paginacao, sem passar pelo complemento dela. */}
                <div className="flex justify-end px-4 pt-3 sm:px-6">
                  <ItensPorPagina valor={estado.tamanhoPagina} aoMudar={mudarItensPorPagina} />
                </div>
                <Paginacao
                  pagina={dados.pagina}
                  tamanhoPagina={dados.tamanhoPagina}
                  total={dados.total}
                  aoMudarPagina={(pagina) => irPara({ ...estado, pagina })}
                  desabilitada={consulta.isFetching}
                  rotuloItens={SEGUROS_RODAPE_ITENS}
                />
              </div>
            )}
          </>
        )}
      </section>

      <ListaSinistros
        idLocadora={idLocadora}
        mostrarLocadora={consultaLocadora.ativo}
        opcoesLocadoras={consultaLocadora.opcoes.data?.itens}
      />

      {painel !== null && <PainelApolice modo={painel} refGatilho={refGatilho} aoFechar={() => setPainel(null)} />}
    </ConteudoBackOffice>
  );
}
