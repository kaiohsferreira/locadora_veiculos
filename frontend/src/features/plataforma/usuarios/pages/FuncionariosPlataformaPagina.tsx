import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ContextoUsuariosPlataforma } from './LayoutUsuariosPlataforma';
import { Botao, EstadoErro, EstadoVazio, Modal, Paginacao, useAviso } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_FUNCIONARIOS_AVISO_TETO,
  MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO,
  MENSAGEM_FUNCIONARIOS_ERRO_LISTA,
  mensagemFuncionariosRodapeItens,
  MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO,
  MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO,
  MENSAGEM_FUNCIONARIOS_TITULO,
  MENSAGEM_FUNCIONARIOS_VAZIO,
  MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO,
  MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR,
  mensagemFuncionarioConfirmarDesativacao,
  MENSAGEM_PLATAFORMA_BOTAO_CANCELAR,
} from '@/lib/mensagens';
import { useFocoAposAcaoDeLinha } from '@/features/plataforma/compartilhado/useFocoAposAcaoDeLinha';
import { useLocadorasPlataforma } from '@/features/plataforma/locadoras/hooks/useLocadorasPlataforma';
import { classificarTermoPessoa } from '../busca/classificarTermo';
import { FiltrosFuncionarios } from '../componentes/FiltrosFuncionarios';
import { TabelaFuncionarios } from '../componentes/TabelaFuncionarios';
import {
  FILTROS_FUNCIONARIOS_INICIAIS,
  LINHAS_MAXIMAS_FUNCIONARIOS,
  limitarPaginaFuncionarios,
  temFiltroFuncionarios,
  type FiltrosFuncionarios as FiltrosFuncionariosEstado,
} from '../listagem/parametros';
import { useAlterarSituacaoFuncionario, useFuncionariosPlataforma } from '../hooks/useUsuariosPlataforma';
import type { FuncionarioPlataforma } from '@/types/plataformaUsuarios';

/** Busca em tela: o contador muda a cada envio (Enter ou Buscar). O termo é guardado só aqui, no estado da tela. */
interface BuscaEmTela {
  buscaId: number;
  termo: string | undefined;
}

/**
 * Funcionários de todas as locadoras (etapa 2b). A lista abre sem termo. A busca sai só no Enter ou no botão; os filtros
 * aplicam na hora. Até a página 5 (100 linhas). Desativar pede confirmação; reativar é direto. Depois de cada ação, a
 * consulta em tela é refeita e o foco segue a regra da lista.
 */
export default function FuncionariosPlataformaPagina() {
  useTituloDocumento(MENSAGEM_FUNCIONARIOS_TITULO);
  const aviso = useAviso();

  const [termoDigitado, setTermoDigitado] = useState('');
  const [termoRecusado, setTermoRecusado] = useState(false);
  const [busca, setBusca] = useState<BuscaEmTela>({ buscaId: 0, termo: undefined });
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState<FiltrosFuncionariosEstado>(FILTROS_FUNCIONARIOS_INICIAIS);

  const consulta = useFuncionariosPlataforma({ buscaId: busca.buscaId, termo: busca.termo, pagina, filtros });
  const dados = consulta.data;
  const locadoras = useLocadorasPlataforma({ pagina: 1, tamanhoPagina: 100, situacao: 'TODAS' });
  const opcoesLocadora = (locadoras.data?.itens ?? []).map((locadora) => ({
    valor: String(locadora.idEmpresa),
    rotulo: locadora.nomeFantasia,
  }));
  const alterarSituacao = useAlterarSituacaoFuncionario();

  const { refTitulo } = useOutletContext<ContextoUsuariosPlataforma>();
  const { registrarGatilho, concluirAcao } = useFocoAposAcaoDeLinha(refTitulo, dados, consulta.isFetching);
  const [paraDesativar, setParaDesativar] = useState<FuncionarioPlataforma | null>(null);
  /** Desativação concluída: o foco é decidido quando a confirmação fechar. */
  const concluirAoFecharConfirmacao = useRef(false);

  useEffect(() => {
    if (!concluirAoFecharConfirmacao.current || paraDesativar !== null) return;
    concluirAoFecharConfirmacao.current = false;
    concluirAcao();
  }, [paraDesativar, concluirAcao]);

  /** O servidor aceita até a página 5: a tela nunca pede além disso. */
  function mudarPagina(nova: number) {
    setPagina(limitarPaginaFuncionarios(nova));
  }

  /** Filtros aplicam na hora e voltam para a primeira página. */
  function alterarFiltros(parcial: Partial<FiltrosFuncionariosEstado>) {
    setFiltros((anterior) => ({ ...anterior, ...parcial }));
    setPagina(1);
  }

  /** Envio da busca (Enter ou Buscar). Termo inválido: mostra a dica e não chama o servidor. */
  function enviarBusca(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const termo = termoDigitado.trim();
    const tipo = classificarTermoPessoa(termo);
    if (tipo === 'INVALIDO') {
      setTermoRecusado(true);
      return;
    }
    setTermoRecusado(false);
    const novoTermo = tipo === 'VAZIO' ? undefined : termo;
    setBusca((anterior) => ({ buscaId: anterior.buscaId + 1, termo: novoTermo }));
    setPagina(1);
  }

  function pedirDesativacao(funcionario: FuncionarioPlataforma, gatilho: HTMLElement) {
    registrarGatilho(gatilho);
    setParaDesativar(funcionario);
  }

  function confirmarDesativacao() {
    const alvo = paraDesativar;
    if (alvo === null) return;
    alterarSituacao.mutate(
      { idFuncionario: alvo.idFuncionario, ativo: false },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO);
          concluirAoFecharConfirmacao.current = true;
          setParaDesativar(null);
        },
        onError: (erro) => {
          setParaDesativar(null);
          aviso.erro(obterMensagemErro(erro));
        },
      },
    );
  }

  function reativar(funcionario: FuncionarioPlataforma, gatilho: HTMLElement) {
    registrarGatilho(gatilho);
    alterarSituacao.mutate(
      { idFuncionario: funcionario.idFuncionario, ativo: true },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO);
          concluirAcao();
        },
        onError: (erro) => aviso.erro(obterMensagemErro(erro)),
      },
    );
  }

  const idEmAndamento = alterarSituacao.isPending ? (alterarSituacao.variables?.idFuncionario ?? null) : null;
  const comFiltro = temFiltroFuncionarios(filtros, busca.termo);
  /** Total mostrado: o servidor pode dizer mais, mas a tela só mostra o teto de 100 linhas (5 páginas). */
  const totalExibido = dados === undefined ? 0 : Math.min(dados.total, LINHAS_MAXIMAS_FUNCIONARIOS);

  return (
    <div className="flex flex-col gap-6">
      <FiltrosFuncionarios
        termo={termoDigitado}
        termoRecusado={termoRecusado}
        aoMudarTermo={(valor) => {
          setTermoDigitado(valor);
          setTermoRecusado(false);
        }}
        aoEnviarBusca={enviarBusca}
        filtros={filtros}
        aoMudarFiltros={alterarFiltros}
        opcoesLocadora={opcoesLocadora}
      />

      <section className="overflow-hidden rounded-cartao bg-branco shadow-cartao">
        {consulta.isError && !dados ? (
          <EstadoErro
            titulo={MENSAGEM_FUNCIONARIOS_ERRO_LISTA}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <>
            {dados?.limiteAtingido && (
              <output className="block border-b border-borda bg-steel-fundo px-4 py-3 text-corpo-denso text-texto">
                {MENSAGEM_FUNCIONARIOS_AVISO_TETO}
              </output>
            )}
            <TabelaFuncionarios
              itens={dados?.itens ?? []}
              carregando={consulta.isPending}
              idEmAndamento={idEmAndamento}
              aoDesativar={pedirDesativacao}
              aoReativar={reativar}
              vazio={
                <EstadoVazio titulo={comFiltro ? MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO : MENSAGEM_FUNCIONARIOS_VAZIO} />
              }
            />
            {dados && (
              <div className="border-t border-borda">
                <Paginacao
                  pagina={dados.pagina}
                  tamanhoPagina={dados.tamanhoPagina}
                  total={totalExibido}
                  aoMudarPagina={mudarPagina}
                  desabilitada={consulta.isFetching}
                  rotuloItens={mensagemFuncionariosRodapeItens(totalExibido)}
                />
              </div>
            )}
          </>
        )}
      </section>

      <Modal
        aberto={paraDesativar !== null}
        aoFechar={() => {
          if (!alterarSituacao.isPending) setParaDesativar(null);
        }}
        titulo={MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO}
        tamanho="pequeno"
        fecharAoClicarFora={!alterarSituacao.isPending}
        rodape={
          <>
            <Botao variante="contorno" onClick={() => setParaDesativar(null)} disabled={alterarSituacao.isPending}>
              {MENSAGEM_PLATAFORMA_BOTAO_CANCELAR}
            </Botao>
            <Botao variante="perigo" onClick={confirmarDesativacao} carregando={alterarSituacao.isPending}>
              {MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR}
            </Botao>
          </>
        }
      >
        {paraDesativar !== null && (
          <p className="text-texto-suave">{mensagemFuncionarioConfirmarDesativacao(paraDesativar.nome)}</p>
        )}
      </Modal>
    </div>
  );
}
