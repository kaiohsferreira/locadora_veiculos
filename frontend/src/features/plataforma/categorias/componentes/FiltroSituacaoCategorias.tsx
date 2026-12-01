import { MENSAGEM_PLATAFORMA_FILTRO_GRUPO } from '@/lib/mensagens';
import type { SituacaoFiltroCategoria } from '@/types/plataforma';
import { OPCOES_SITUACAO_CATEGORIAS } from '../listagem/parametros';

export interface FiltroSituacaoCategoriasProps {
  valor: SituacaoFiltroCategoria;
  aoMudar: (situacao: SituacaoFiltroCategoria) => void;
}

/** Grupo de botões Todas, Ativas e Desativadas (o botão escolhido tem aria-pressed). */
export function FiltroSituacaoCategorias({ valor, aoMudar }: FiltroSituacaoCategoriasProps) {
  return (
    <fieldset className="flex min-w-0 shrink-0 items-center gap-1 self-start rounded-md bg-offwhite p-1">
      <legend className="sr-only">{MENSAGEM_PLATAFORMA_FILTRO_GRUPO}</legend>
      {OPCOES_SITUACAO_CATEGORIAS.map((opcao) => {
        const selecionada = valor === opcao.valor;
        return (
          <button
            key={opcao.valor}
            type="button"
            aria-pressed={selecionada}
            onClick={() => aoMudar(opcao.valor)}
            className={`rounded px-4 py-1.5 text-corpo-denso transition-colors ${
              selecionada ? 'bg-branco font-semibold text-navy shadow-cartao' : 'text-texto-suave hover:text-navy'
            }`}
          >
            {opcao.rotulo}
          </button>
        );
      })}
    </fieldset>
  );
}
