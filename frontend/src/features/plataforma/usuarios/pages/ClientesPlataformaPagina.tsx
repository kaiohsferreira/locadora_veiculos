import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ContextoUsuariosPlataforma } from './LayoutUsuariosPlataforma';
import { Botao, EstadoErro, EstadoVazio, Modal, Nota, useAviso } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  mensagemClienteConfirmarBloqueio,
  MENSAGEM_CLIENTES_BUSCA,
  MENSAGEM_CLIENTES_CONFIRMAR_TITULO,
  MENSAGEM_CLIENTES_DICA_BUSCA,
  MENSAGEM_CLIENTES_ERRO_BUSCA,
  MENSAGEM_CLIENTES_ACAO_BLOQUEAR,
  MENSAGEM_CLIENTES_NOTA_BLOQUEIO,
  MENSAGEM_CLIENTES_ORIENTACAO,
  MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO,
  MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO,
  MENSAGEM_CLIENTES_TITULO,
  MENSAGEM_CLIENTES_VAZIO,
  MENSAGEM_PLATAFORMA_BOTAO_CANCELAR,
  mensagemClientesTotal,
} from '@/lib/mensagens';
import { useFocoAposAcaoDeLinha } from '@/features/plataforma/compartilhado/useFocoAposAcaoDeLinha';
import type { ClientePlataforma } from '@/types/plataformaUsuarios';
import { classificarTermoCliente } from '../busca/classificarTermo';
import { CampoBuscaPessoa } from '../componentes/CampoBuscaPessoa';
import { TabelaClientes } from '../componentes/TabelaClientes';
import { useAlterarSituacaoCliente, useClientesPlataforma } from '../hooks/useUsuariosPlataforma';

/** Busca em tela: o contador muda a cada envio. O termo fica só aqui, no estado da tela. */
interface BuscaClientesEmTela {
  buscaId: number;
  termo: string | undefined;
}

/**
 * Clientes (etapa 2c). Sem busca, a tela mostra só a orientação: nenhuma chamada e nenhuma tabela. A busca sai só no Enter
 * ou no botão, com nome (3 letras ou mais), CPF completo ou e-mail completo. Até 20 resultados, sem paginação. Bloquear pede
 * confirmação; desbloquear é direto.
 */
export default function ClientesPlataformaPagina() {
  useTituloDocumento(MENSAGEM_CLIENTES_TITULO);
  const aviso = useAviso();

  const [termoDigitado, setTermoDigitado] = useState('');
  const [termoRecusado, setTermoRecusado] = useState(false);
  const [busca, setBusca] = useState<BuscaClientesEmTela>({ buscaId: 0, termo: undefined });

  const consulta = useClientesPlataforma(busca);
  const dados = consulta.data;
  const alterarSituacao = useAlterarSituacaoCliente();

  const { refTitulo } = useOutletContext<ContextoUsuariosPlataforma>();
  const { registrarGatilho, concluirAcao } = useFocoAposAcaoDeLinha(refTitulo, dados, consulta.isFetching);
  const [paraBloquear, setParaBloquear] = useState<ClientePlataforma | null>(null);
  const concluirAoFecharConfirmacao = useRef(false);

  useEffect(() => {
    if (!concluirAoFecharConfirmacao.current || paraBloquear !== null) return;
    concluirAoFecharConfirmacao.current = false;
    concluirAcao();
  }, [paraBloquear, concluirAcao]);

  /** Envio da busca. Sem CPF completo nem e-mail completo (nome incluso) mostra a dica e não chama o servidor. */
  function enviarBusca(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const termo = termoDigitado.trim();
    const tipo = classificarTermoCliente(termo);
    if (tipo === 'INVALIDO' || tipo === 'VAZIO') {
      setTermoRecusado(true);
      return;
    }
    setTermoRecusado(false);
    setBusca((anterior) => ({ buscaId: anterior.buscaId + 1, termo }));
  }

  function pedirBloqueio(cliente: ClientePlataforma, gatilho: HTMLElement) {
    registrarGatilho(gatilho);
    setParaBloquear(cliente);
  }

  function confirmarBloqueio() {
    const alvo = paraBloquear;
    if (alvo === null) return;
    alterarSituacao.mutate(
      { idCliente: alvo.idCliente, ativo: false },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO);
          concluirAoFecharConfirmacao.current = true;
          setParaBloquear(null);
        },
        onError: (erro) => {
          setParaBloquear(null);
          aviso.erro(obterMensagemErro(erro));
        },
      },
    );
  }

  function desbloquear(cliente: ClientePlataforma, gatilho: HTMLElement) {
    registrarGatilho(gatilho);
    alterarSituacao.mutate(
      { idCliente: cliente.idCliente, ativo: true },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO);
          concluirAcao();
        },
        onError: (erro) => aviso.erro(obterMensagemErro(erro)),
      },
    );
  }

  const idEmAndamento = alterarSituacao.isPending ? (alterarSituacao.variables?.idCliente ?? null) : null;
  const buscaFeita = busca.termo !== undefined;
  // O total existe só com uma lista para mostrar (não vazia). Durante uma nova busca com a mesma chave, o react-query mantém a
  // lista; ao bloquear ou desbloquear, o cache é trocado sem nova chamada. Antes da busca, na primeira carga, com erro ou com
  // zero resultados, não há lista e a linha fica vazia.
  const totalDaBusca = dados !== undefined && dados.itens.length > 0 ? dados.itens.length : undefined;

  return (
    <div className="flex flex-col gap-6">
      <CampoBuscaPessoa
        rotuloBusca={MENSAGEM_CLIENTES_BUSCA}
        dicaAjuda={MENSAGEM_CLIENTES_DICA_BUSCA}
        dicaRecusa={termoRecusado ? MENSAGEM_CLIENTES_DICA_BUSCA : undefined}
        valor={termoDigitado}
        aoMudar={(valor) => {
          setTermoDigitado(valor);
          setTermoRecusado(false);
        }}
        aoEnviar={enviarBusca}
      />

      <section className="flex flex-col gap-4">
        {!buscaFeita ? (
          <p className="py-10 text-center text-corpo text-texto-secundario">{MENSAGEM_CLIENTES_ORIENTACAO}</p>
        ) : consulta.isError && !dados ? (
          <EstadoErro
            titulo={MENSAGEM_CLIENTES_ERRO_BUSCA}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <>
            <TabelaClientes
              itens={dados?.itens ?? []}
              carregando={consulta.isPending}
              idEmAndamento={idEmAndamento}
              aoBloquear={pedirBloqueio}
              aoDesbloquear={desbloquear}
              vazio={<EstadoVazio titulo={MENSAGEM_CLIENTES_VAZIO} />}
            />
          </>
        )}
        {/* Abaixo da tabela, à esquerda, como no desenho. Região viva sempre montada; vazia, some pelo `empty:hidden`. */}
        <p aria-live="polite" className="text-corpo-denso text-texto-secundario empty:hidden">
          {totalDaBusca === undefined ? undefined : mensagemClientesTotal(totalDaBusca)}
        </p>
        <Nota>{MENSAGEM_CLIENTES_NOTA_BLOQUEIO}</Nota>
      </section>

      <Modal
        aberto={paraBloquear !== null}
        aoFechar={() => {
          if (!alterarSituacao.isPending) setParaBloquear(null);
        }}
        titulo={MENSAGEM_CLIENTES_CONFIRMAR_TITULO}
        tamanho="pequeno"
        fecharAoClicarFora={!alterarSituacao.isPending}
        rodape={
          <>
            <Botao variante="contorno" onClick={() => setParaBloquear(null)} disabled={alterarSituacao.isPending}>
              {MENSAGEM_PLATAFORMA_BOTAO_CANCELAR}
            </Botao>
            <Botao variante="perigo" onClick={confirmarBloqueio} carregando={alterarSituacao.isPending}>
              {MENSAGEM_CLIENTES_ACAO_BLOQUEAR}
            </Botao>
          </>
        }
      >
        {paraBloquear !== null && <p className="text-corpo text-texto-secundario">{mensagemClienteConfirmarBloqueio(paraBloquear.nome)}</p>}
      </Modal>
    </div>
  );
}
