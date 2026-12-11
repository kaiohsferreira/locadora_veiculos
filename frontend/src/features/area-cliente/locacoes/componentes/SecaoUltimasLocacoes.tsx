import { EstadoErro, Icone } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { ListaHistoricoLocacoes } from '@/features/area-cliente/locacoes/componentes/ListaHistoricoLocacoes';
import { mensagemErroLista, TAMANHO_ULTIMAS_LOCACOES } from '@/features/area-cliente/locacoes/regrasLocacoes';
import { useLocacoesCliente } from '@/features/area-cliente/locacoes/hooks/useMinhasLocacoes';
import {
  mensagemLocacoesVerTodas,
  MENSAGEM_LOCACOES_ERRO_TITULO,
  MENSAGEM_LOCACOES_ULTIMAS_DESCRICAO,
  MENSAGEM_LOCACOES_ULTIMAS_TITULO,
} from '@/lib/mensagensLocacoesCliente';

export interface SecaoUltimasLocacoesProps {
  /** Leva para a aba Histórico. O botão aparece sempre que a seção aparece. */
  aoVerTodas: () => void;
}

/**
 * "Últimas locações do histórico" (Locacoes.html, dentro da aba Em andamento): as três últimas encerradas ou canceladas,
 * em tabela, com o link para a aba Histórico. Sem histórico, a seção não aparece.
 */
export function SecaoUltimasLocacoes({ aoVerTodas }: SecaoUltimasLocacoesProps) {
  const consulta = useLocacoesCliente({
    pagina: 1,
    tamanhoPagina: TAMANHO_ULTIMAS_LOCACOES,
    situacao: 'HISTORICO',
  });
  const aoFalharFotoCapa = useAoFalharFotoCapa(() => void consulta.refetch());
  const dados = consulta.data;

  if (consulta.isPending) {
    return (
      <section aria-busy="true" className="flex flex-col gap-4">
        <ListaHistoricoLocacoes itens={[]} carregando />
      </section>
    );
  }

  if (consulta.isError && !dados) {
    return (
      <section className="overflow-hidden rounded-painel border border-linha bg-branco">
        <EstadoErro
          titulo={MENSAGEM_LOCACOES_ERRO_TITULO}
          mensagem={mensagemErroLista(consulta.error)}
          aoTentarNovamente={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      </section>
    );
  }

  if (!dados || dados.total === 0) return null;

  return (
    <section aria-labelledby="titulo-ultimas-locacoes" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="titulo-ultimas-locacoes" className="text-titulo-secao text-preto">
            {MENSAGEM_LOCACOES_ULTIMAS_TITULO}
          </h2>
          <p className="text-texto-secundario">{MENSAGEM_LOCACOES_ULTIMAS_DESCRICAO}</p>
        </div>
        <button
          type="button"
          onClick={aoVerTodas}
          className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-preto underline underline-offset-4 transition-colors hover:text-texto-secundario"
        >
          <span>{mensagemLocacoesVerTodas(dados.total)}</span>
          <Icone nome="arrow_forward" tamanho={18} />
        </button>
      </div>
      <div className="overflow-hidden rounded-painel border border-linha bg-branco">
        <ListaHistoricoLocacoes itens={dados.itens} carregando={false} aoFalharFotoCapa={aoFalharFotoCapa} />
      </div>
    </section>
  );
}
