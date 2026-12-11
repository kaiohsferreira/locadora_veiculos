import { Campo } from '@/components/ui';
import { FiltroSegmentado } from '@/components/ui/FiltroSegmentado';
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
 * Busca (nome ou CNPJ) e o grupo Todas, Ativas e Desativadas, acima da tabela (protótipo PlLocadoras.html). A busca chega
 * atrasada ao pai, que espera a pausa antes de consultar.
 */
export function FiltrosLocadoras({ busca, aoMudarBusca, situacao, aoMudarSituacao }: FiltrosLocadorasProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="w-full min-w-0 sm:w-80 sm:flex-1">
        <Campo
          rotulo={MENSAGEM_LOCADORAS_BUSCA}
          ocultarRotulo
          type="search"
          placeholder={MENSAGEM_LOCADORAS_BUSCA}
          maxLength={TAMANHO_MAXIMO_BUSCA_LOCADORAS}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>
      <FiltroSegmentado
        rotuloGrupo={MENSAGEM_LOCADORAS_FILTRO_GRUPO}
        valor={situacao}
        aoMudar={(escolhido) => {
          const opcao = OPCOES_SITUACAO_LOCADORAS.find((item) => item.valor === escolhido);
          if (opcao !== undefined) aoMudarSituacao(opcao.valor);
        }}
        opcoes={OPCOES_SITUACAO_LOCADORAS.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
      />
    </div>
  );
}
