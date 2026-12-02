import { Campo } from '@/components/ui';
import { MENSAGEM_LOCADORAS_BUSCA, MENSAGEM_LOCADORAS_FILTRO_GRUPO } from '@/lib/mensagens';
import type { SituacaoFiltroLocadora } from '@/types/plataformaLocadoras';
import { OPCOES_SITUACAO_LOCADORAS, TAMANHO_MAXIMO_BUSCA_LOCADORAS } from '../listagem/parametros';

export interface FiltrosLocadorasProps {
  busca: string;
  aoMudarBusca: (busca: string) => void;
  situacao: SituacaoFiltroLocadora;
  aoMudarSituacao: (situacao: SituacaoFiltroLocadora) => void;
}

/**
 * Barra de busca (nome ou CNPJ) e o grupo Todas, Ativas e Desativadas, acima da tabela. A busca chega atrasada ao pai, que
 * espera a pausa antes de consultar.
 */
export function FiltrosLocadoras({ busca, aoMudarBusca, situacao, aoMudarSituacao }: FiltrosLocadorasProps) {
  return (
    <section className="flex flex-col gap-4 rounded-cartao bg-branco p-4 shadow-cartao lg:flex-row lg:items-end lg:justify-between">
      <div className="w-full sm:w-80">
        <Campo
          rotulo={MENSAGEM_LOCADORAS_BUSCA}
          ocultarRotulo
          type="search"
          iconeInicial="search"
          placeholder={MENSAGEM_LOCADORAS_BUSCA}
          maxLength={TAMANHO_MAXIMO_BUSCA_LOCADORAS}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>

      <fieldset className="flex min-w-0 shrink-0 items-center gap-1 self-start rounded-md bg-offwhite p-1 lg:self-auto">
        <legend className="sr-only">{MENSAGEM_LOCADORAS_FILTRO_GRUPO}</legend>
        {OPCOES_SITUACAO_LOCADORAS.map((opcao) => {
          const selecionada = situacao === opcao.valor;
          return (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={selecionada}
              onClick={() => aoMudarSituacao(opcao.valor)}
              className={`rounded px-4 py-1.5 text-corpo-denso transition-colors ${
                selecionada ? 'bg-branco font-semibold text-navy shadow-cartao' : 'text-texto-suave hover:text-navy'
              }`}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </fieldset>
    </section>
  );
}
